import type { Request, RequestHandler } from 'express';

export interface RateLimitOptions {
  /** Length of the window in milliseconds. */
  windowMs: number;
  /** Requests allowed per window; the next one is rejected. */
  max: number;
  /** Injected clock, so window rollover is testable without waiting. */
  now?: () => number;
  /** Caller identity. Defaults to the request IP. */
  key?: (req: Request) => string;
  /** Message returned with the 429. */
  message?: string;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const DEFAULT_MESSAGE = 'Too many requests. Please try again later.';

/** Keeps the map from growing without bound when many IPs walk past. */
const SWEEP_THRESHOLD = 10_000;

/**
 * Fixed-window rate limiter, in memory.
 *
 * Deliberately small: one process, one Map, no Redis dependency. It is not a
 * distributed limiter, and that is fine for this API — it exists so a single
 * client cannot brute-force credentials, not to police global traffic. When the
 * API runs on more than one instance the effective budget multiplies by the
 * instance count, which is still far below "unlimited".
 *
 * Behaviour is all in one place: the budget is consumed by the request, not by
 * its outcome, so failed logins count exactly like successful ones.
 */
export function rateLimit(options: RateLimitOptions): RequestHandler {
  const { windowMs, max, now = Date.now, key = callerKey, message = DEFAULT_MESSAGE } = options;
  const buckets = new Map<string, Bucket>();

  return (req, res, next) => {
    const at = now();
    const id = key(req);

    if (buckets.size >= SWEEP_THRESHOLD) {
      for (const [id_, bucket] of buckets) {
        if (bucket.resetAt <= at) buckets.delete(id_);
      }
    }

    let bucket = buckets.get(id);
    if (!bucket || bucket.resetAt <= at) {
      bucket = { count: 0, resetAt: at + windowMs };
      buckets.set(id, bucket);
    }

    bucket.count += 1;
    const secondsLeft = Math.max(1, Math.ceil((bucket.resetAt - at) / 1000));

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, max - bucket.count)));
    res.setHeader('RateLimit-Reset', String(secondsLeft));

    if (bucket.count > max) {
      res.setHeader('Retry-After', String(secondsLeft));
      res.status(429).json({ error: { code: 'RATE_LIMITED', message } });
      return;
    }

    next();
  };
}

/** `req.ip` is only trustworthy when Express is told about the proxy in front. */
function callerKey(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? 'unknown';
}
