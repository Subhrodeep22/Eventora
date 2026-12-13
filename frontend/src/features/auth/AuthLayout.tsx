import type { PropsWithChildren } from 'react';
import { Link } from 'react-router-dom';
import { ThemeToggle } from '@/components/ThemeToggle';

export function AuthLayout({ children }: PropsWithChildren) {
  return (
    <div className="auth-page-shell min-h-dvh bg-background lg:grid lg:h-dvh lg:grid-cols-[minmax(420px,42%)_minmax(0,58%)] lg:overflow-y-auto">
      <section className="flex min-h-dvh flex-col px-5 py-5 sm:px-8 sm:py-7 lg:min-h-0 lg:px-[clamp(2.5rem,5vw,5.5rem)] lg:py-4">
        <div className="flex items-center justify-between">
          <Link
            aria-label="Eventora home"
            className="font-display text-2xl font-bold text-foreground"
            to="/"
          >
            eventora<span className="text-primary">.</span>
          </Link>
          <ThemeToggle />
        </div>

        <div className="flex flex-1 items-center lg:min-h-0">
          <div className="w-full max-w-[440px] py-8 lg:py-3">{children}</div>
        </div>
      </section>

      <aside className="relative hidden h-dvh overflow-hidden bg-[#171717] lg:block">
        <img
          alt="An energetic live concert crowd"
          className="absolute inset-0 size-full object-cover"
          src="/eventora-live.jpg"
        />
        <div className="absolute inset-0 bg-black/45" />
        <div className="absolute inset-x-0 bottom-0 p-[clamp(2.5rem,5vw,5.5rem)]">
          <p className="max-w-[12ch] font-display text-5xl font-semibold leading-[1.02] text-white xl:text-6xl">
            Life happens live.
          </p>
        </div>
      </aside>
    </div>
  );
}
