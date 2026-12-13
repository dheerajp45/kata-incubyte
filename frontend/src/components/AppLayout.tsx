import { Link, NavLink, Outlet } from 'react-router-dom';
import { BrandMark } from '@/components/BrandMark';
import { Button } from '@/components/Button';
import { useAuth } from '@/contexts/AuthContext';

/** App chrome for signed-in pages. */
export function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="paper-grain min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <BrandMark compact />

          <nav aria-label="Main" className="flex items-center gap-1">
            <NavItem to="/" end>
              Events
            </NavItem>
            <NavItem to="/bookings">Bookings</NavItem>
            {user?.role === 'ADMIN' && <NavItem to="/admin">Admin</NavItem>}
          </nav>

          <div className="flex items-center gap-3">
            {user && (
              <div className="hidden items-center gap-2.5 sm:flex">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700"
                >
                  {initials(user.name)}
                </span>
                <span className="leading-tight">
                  <span className="block text-sm font-semibold">{user.name}</span>
                  <span className="block text-[11px] uppercase tracking-wide text-ink-mute">
                    {user.role === 'ADMIN' ? 'Admin' : 'Member'}
                  </span>
                </span>
              </div>
            )}
            <Button variant="ghost" size="sm" onClick={logout}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-20 pt-10 sm:px-6">
        <Outlet />
      </main>

      <footer className="border-t border-line/70 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-ink-mute sm:flex-row sm:px-6">
          <span>Tessera · Event ticket booking</span>
          <Link to="/" className="hover:text-ink">
            Back to events
          </Link>
        </div>
      </footer>
    </div>
  );
}

function NavItem({ to, end, children }: { to: string; end?: boolean; children: string }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `rounded-full px-3 py-2 text-sm font-semibold transition-colors sm:px-4 ${
          isActive ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-ink/5 hover:text-ink'
        }`
      }
    >
      {children}
    </NavLink>
  );
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}
