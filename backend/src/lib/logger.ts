/**
 * Tiny structured logger. Deliberately dependency-free: the point of this
 * project is the domain, not a logging framework.
 */
type Level = 'info' | 'warn' | 'error';

const isTest = process.env.NODE_ENV === 'test';

function write(level: Level, message: string, meta?: Record<string, unknown>): void {
  // Keep test output readable; failures are still surfaced by the runner.
  if (isTest && level !== 'error') return;

  const line = `[${new Date().toISOString()}] ${level.toUpperCase()} ${message}`;
  if (meta) {
    console[level](line, meta);
    return;
  }
  console[level](line);
}

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => write('info', message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => write('warn', message, meta),
  error: (message: string, meta?: Record<string, unknown>) => write('error', message, meta),
};
