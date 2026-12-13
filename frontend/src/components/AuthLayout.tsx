import type { ReactNode } from 'react';
import { BrandMark } from '@/components/BrandMark';

/**
 * Split-screen shell for sign-in and sign-up.
 *
 * The left panel is editorial: it sells the product without repeating the
 * form. On small screens it collapses to a slim branded header so the form is
 * reachable without scrolling past decoration.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-ink text-paper lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div
          aria-hidden="true"
          className="absolute -left-24 top-[-10%] h-80 w-80 rounded-full bg-brand-500/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-24 right-[-10%] h-96 w-96 rounded-full bg-coral-500/20 blur-3xl"
        />

        <BrandMark />

        <div className="relative max-w-lg animate-rise">
          <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.28em] text-paper/50">
            Live events, one place
          </p>
          <h1 className="text-balance font-display text-5xl leading-[1.05] xl:text-6xl">
            Every great night starts with a ticket.
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-paper/70">
            Concerts, conferences, theatre and match days. Find what is on, pick your seats, and
            keep everything in one tidy list.
          </p>

          <TicketStub />
        </div>

        <p className="relative text-sm text-paper/50">
          Book in seconds. Cancel any time before the doors open.
        </p>
      </aside>

      <main className="paper-grain flex min-h-screen flex-col">
        <div className="flex items-center justify-between px-6 py-6 lg:hidden">
          <BrandMark compact />
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-mute">
            Event tickets
          </span>
        </div>

        <div className="flex flex-1 items-center justify-center px-6 pb-14 pt-4 sm:px-10 lg:py-16">
          <div className="w-full max-w-md animate-rise">{children}</div>
        </div>
      </main>
    </div>
  );
}

/**
 * Purely decorative ticket. `aria-hidden` on the wrapper keeps the fake
 * "admit one" details out of the accessibility tree.
 */
function TicketStub() {
  return (
    <div aria-hidden="true" className="mt-12 inline-flex rotate-[-3deg] animate-rise">
      <div className="relative overflow-hidden rounded-2xl border border-paper/20 bg-paper/10 backdrop-blur-sm">
        <div className="flex items-stretch">
          <div className="flex flex-col justify-between px-6 py-5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-paper/50">
              Admit one
            </span>
            <span className="mt-6 font-display text-3xl">Row A · Seat 12</span>
            <span className="mt-2 text-xs text-paper/60">Doors 7:00 PM · Show 8:00 PM</span>
          </div>
          <div className="relative w-px bg-paper/20">
            <span className="absolute -left-2 -top-2 h-4 w-4 rounded-full bg-ink" />
            <span className="absolute -bottom-2 -left-2 h-4 w-4 rounded-full bg-ink" />
          </div>
          <div className="flex w-28 items-center justify-center bg-coral-500/90 p-4 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-ink">
            Tessera / 2026
          </div>
        </div>
      </div>
    </div>
  );
}
