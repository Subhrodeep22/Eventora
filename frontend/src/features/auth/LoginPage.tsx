import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthLayout } from './AuthLayout';
import { useAuth } from './auth.context';
import { getSafeRedirectDestination } from './redirect';

interface LoginErrors {
  email?: string;
  password?: string;
}

function getLoginErrors(email: string, password: string): LoginErrors {
  const errors: LoginErrors = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    errors.email = 'Enter a valid email address';
  }
  if (!password) {
    errors.password = 'Password is required';
  }
  return errors;
}

export function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const submittingRef = useRef(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    if (
      location.state &&
      typeof location.state === 'object' &&
      'registered' in location.state &&
      location.state.registered === true
    ) {
      toast.success('Account created. Sign in to continue.');
    }
  }, [location.state]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    const nextErrors = getLoginErrors(email, password);
    setErrors(nextErrors);
    setApiError(null);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(getSafeRedirectDestination(location.state), { replace: true });
    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : 'Unable to sign in. Please try again.',
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <div className="mb-5 lg:mb-4">
        <p className="mb-2 text-sm font-semibold text-primary">Eventora</p>
        <h1 className="font-display text-4xl font-semibold leading-tight text-foreground lg:text-[40px]">
          Welcome back.
        </h1>
        <p className="mt-2 max-w-[40ch] text-base leading-6 text-muted-foreground">
          Sign in to discover your next unforgettable experience.
        </p>
      </div>

      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        {apiError && (
          <div
            aria-live="polite"
            className="border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-sm text-destructive"
            role="alert"
          >
            {apiError}
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="login-email">Email</Label>
          <Input
            aria-describedby={errors.email ? 'login-email-error' : undefined}
            aria-invalid={Boolean(errors.email)}
            autoComplete="email"
            id="login-email"
            inputMode="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            type="email"
            value={email}
          />
          {errors.email && (
            <p className="text-sm text-destructive" id="login-email-error">
              {errors.email}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="login-password">Password</Label>
          <div className="relative">
            <Input
              aria-describedby={
                errors.password ? 'login-password-error' : undefined
              }
              aria-invalid={Boolean(errors.password)}
              autoComplete="current-password"
              className="pr-12"
              id="login-password"
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              type={showPassword ? 'text' : 'password'}
              value={password}
            />
            <button
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted-foreground hover:text-foreground"
              onClick={() => setShowPassword((visible) => !visible)}
              type="button"
            >
              {showPassword ? (
                <EyeOff aria-hidden="true" className="size-5" />
              ) : (
                <Eye aria-hidden="true" className="size-5" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-sm text-destructive" id="login-password-error">
              {errors.password}
            </p>
          )}
        </div>

        <Button className="h-11 w-full" disabled={isSubmitting} type="submit">
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </Button>
      </form>

      <p className="mt-4 text-sm text-muted-foreground">
        New to Eventora?{' '}
        <Link
          className="font-semibold text-foreground underline-offset-4 hover:underline"
          to="/register"
        >
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
