import { Link, Outlet } from 'react-router-dom';
import { Button } from '@/components/Button';
import { useAuth } from '@/contexts/AuthContext';

/** Keeps the admin console out of reach for everyone else. */
export function AdminRoute() {
  const { user } = useAuth();

  if (user?.role !== 'ADMIN') {
    return <ForbiddenPage />;
  }

  return <Outlet />;
}

/** In-layout 403: a plain answer, not a redirect that hides the mistake. */
export function ForbiddenPage() {
  return (
    <div className="mx-auto max-w-md py-16 text-center animate-rise">
      <p className="font-display text-7xl text-brand-700">403</p>
      <h1 className="mt-4 font-display text-3xl">Admins only</h1>
      <p className="mt-3 text-sm leading-relaxed text-ink-soft">
        This area manages the catalogue. Your account can browse events and manage its own
        bookings.
      </p>
      <Link to="/" className="mt-8 inline-block">
        <Button size="lg">Back to events</Button>
      </Link>
    </div>
  );
}
