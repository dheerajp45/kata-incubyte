import { Link } from 'react-router-dom';
import { BrandMark } from '@/components/BrandMark';
import { Button } from '@/components/Button';

export function NotFoundPage() {
  return (
    <div className="paper-grain flex min-h-screen flex-col">
      <div className="px-6 py-6">
        <BrandMark compact />
      </div>
      <main className="flex flex-1 items-center justify-center px-6 py-16">
        <div className="max-w-md text-center">
          <p className="font-display text-7xl text-brand-700">404</p>
          <h1 className="mt-4 font-display text-3xl">This page is not on the guest list.</h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">
            The link may be outdated, or the page moved. The events are still where you left them.
          </p>
          <Link to="/" className="mt-8 inline-block">
            <Button size="lg">Back to events</Button>
          </Link>
        </div>
      </main>
    </div>
  );
}
