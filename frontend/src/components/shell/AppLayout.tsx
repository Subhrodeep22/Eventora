import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/auth.context';
import { ThemeToggle } from '@/components/ThemeToggle';

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

export function AppLayout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  if (!user) {
    return null;
  }

  const initials = getInitials(user.name);

  function closeMobileMenu() {
    setMobileMenuOpen(false);
  }

  function handleLogout() {
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-card">
        <div className="mx-auto flex h-[72px] w-full max-w-[1280px] items-center gap-6 px-5 sm:px-8">
          <NavLink
            aria-label="Eventora home"
            className="shrink-0 font-display text-xl font-bold text-foreground"
            to="/"
            onClick={closeMobileMenu}
          >
            eventora<span className="text-primary">.</span>
          </NavLink>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            <NavLink
              aria-label="Explore"
              className={({ isActive }) =>
                `relative flex h-[72px] items-center text-sm font-semibold text-muted-foreground after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:bg-primary after:scale-x-0 after:transition-transform ${isActive ? 'text-foreground after:scale-x-100' : 'hover:text-foreground'}`
              }
              to="/"
            >
              Explore
            </NavLink>
            <NavLink
              aria-label="My Bookings"
              className={({ isActive }) =>
                `relative flex h-[72px] items-center text-sm font-semibold text-muted-foreground after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:bg-primary after:scale-x-0 after:transition-transform ${isActive ? 'text-foreground after:scale-x-100' : 'hover:text-foreground'}`
              }
              to="/my-bookings"
            >
              My Bookings
            </NavLink>
            {isAdmin && (
              <NavLink
                aria-label="Manage Events"
                className={({ isActive }) =>
                  `relative flex h-[72px] items-center text-sm font-semibold text-muted-foreground after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:bg-primary after:scale-x-0 after:transition-transform ${isActive ? 'text-foreground after:scale-x-100' : 'hover:text-foreground'}`
                }
                to="/admin/events"
              >
                Manage Events
              </NavLink>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <button
              aria-expanded={accountMenuOpen}
              aria-label="Open account menu"
              className="hidden size-10 items-center justify-center rounded-full border border-border bg-card text-sm font-bold text-foreground md:grid"
              onClick={() => setAccountMenuOpen((open) => !open)}
              type="button"
            >
              {initials}
            </button>
            <button
              aria-expanded={mobileMenuOpen}
              aria-label={
                mobileMenuOpen
                  ? 'Close navigation menu'
                  : 'Open navigation menu'
              }
              className="grid size-11 place-items-center text-foreground md:hidden"
              onClick={() => setMobileMenuOpen((open) => !open)}
              type="button"
            >
              {mobileMenuOpen ? (
                <X aria-hidden="true" />
              ) : (
                <Menu aria-hidden="true" />
              )}
            </button>
          </div>

          {accountMenuOpen && (
            <div className="absolute right-[max(2rem,calc((100vw-1280px)/2))] top-[64px] w-72 border border-border bg-popover p-4 text-popover-foreground shadow-md">
              <p className="font-display text-base font-semibold text-foreground">
                {user.name}
              </p>
              <p className="mt-1 truncate text-sm text-muted-foreground">
                {user.email}
              </p>
              <div className="my-3 h-px bg-border" />
              <button
                className="h-10 w-full text-left text-sm font-semibold text-foreground hover:text-primary"
                onClick={handleLogout}
                type="button"
              >
                Log out
              </button>
            </div>
          )}
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-border bg-card px-5 py-3 md:hidden"
          >
            <div className="mx-auto flex max-w-[1280px] flex-col">
              <NavLink
                aria-label="Explore mobile"
                className={({ isActive }) =>
                  `border-l-2 px-3 py-3 text-sm font-semibold ${isActive ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground'}`
                }
                onClick={closeMobileMenu}
                to="/"
              >
                Explore
              </NavLink>
              <NavLink
                aria-label="My Bookings mobile"
                className={({ isActive }) =>
                  `border-l-2 px-3 py-3 text-sm font-semibold ${isActive ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground'}`
                }
                onClick={closeMobileMenu}
                to="/my-bookings"
              >
                My Bookings
              </NavLink>
              {isAdmin && (
                <NavLink
                  aria-label="Manage Events mobile"
                  className={({ isActive }) =>
                    `border-l-2 px-3 py-3 text-sm font-semibold ${isActive ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground'}`
                  }
                  onClick={closeMobileMenu}
                  to="/admin/events"
                >
                  Manage Events
                </NavLink>
              )}
              <button
                className="h-11 border-t border-border text-left text-sm font-semibold text-foreground"
                onClick={handleLogout}
                type="button"
              >
                Log out
              </button>
            </div>
          </nav>
        )}
      </header>

      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-[1280px] px-5 py-8 sm:px-8 sm:py-10">
          <Outlet />
        </div>
      </main>

      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex min-h-14 w-full max-w-[1280px] items-center px-5 sm:px-8">
          <span className="font-display text-sm font-bold text-foreground">
            eventora<span className="text-primary">.</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
