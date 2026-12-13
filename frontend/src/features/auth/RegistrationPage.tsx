import { Eye, EyeOff } from 'lucide-react';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthLayout } from './AuthLayout';
import { useAuth } from './auth.context';

interface RegistrationErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

function passwordByteLength(password: string): number {
  return new TextEncoder().encode(password).length;
}

function getRegistrationErrors(
  name: string,
  email: string,
  password: string,
  confirmPassword: string,
): RegistrationErrors {
  const errors: RegistrationErrors = {};
  const trimmedName = name.trim();

  if (trimmedName.length < 2) {
    errors.name = 'Name must be at least 2 characters';
  } else if (trimmedName.length > 100) {
    errors.name = 'Name must be 100 characters or fewer';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    errors.email = 'Enter a valid email address';
  } else if (email.trim().length > 255) {
    errors.email = 'Email must be 255 characters or fewer';
  }

  if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters';
  } else if (password.length > 128) {
    errors.password =
      'Your password is too long. Please choose a shorter password.';
  } else if (passwordByteLength(password) > 72) {
    errors.password =
      'Your password is too long. Please choose a shorter password.';
  }

  if (confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match';
  }

  return errors;
}

export function RegistrationPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const submittingRef = useRef(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    const nextErrors = getRegistrationErrors(
      name,
      email,
      password,
      confirmPassword,
    );
    setErrors(nextErrors);
    setApiError(null);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      await register({ name: name.trim(), email: email.trim(), password });
      navigate('/login', { replace: true, state: { registered: true } });
    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : 'Unable to create your account. Please try again.',
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <div className="mb-4 lg:mb-3">
        <p className="mb-2 text-sm font-semibold text-primary">Join Eventora</p>
        <h1 className="font-display text-4xl font-semibold leading-[1.08] text-foreground lg:text-[40px]">
          Make memories. Start here.
        </h1>
        <p className="mt-2 max-w-[44ch] text-base leading-6 text-[#5a5a57]">
          Create your account and discover experiences worth showing up for.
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
          <Label htmlFor="register-name">Name</Label>
          <Input
            aria-invalid={Boolean(errors.name)}
            autoComplete="name"
            id="register-name"
            onChange={(event) => setName(event.target.value)}
            placeholder="Morgan Lee"
            value={name}
          />
          {errors.name && (
            <p className="text-sm text-destructive">{errors.name}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="register-email">Email</Label>
          <Input
            aria-invalid={Boolean(errors.email)}
            autoComplete="email"
            id="register-email"
            inputMode="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            type="email"
            value={email}
          />
          {errors.email && (
            <p className="text-sm text-destructive">{errors.email}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="register-password">Password</Label>
          <div className="relative">
            <Input
              aria-invalid={Boolean(errors.password)}
              autoComplete="new-password"
              className="pr-12"
              id="register-password"
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Create a password"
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
          <p className="text-sm leading-5 text-muted-foreground">
            Use at least 8 characters.
          </p>
          {errors.password && (
            <p className="text-sm text-destructive">{errors.password}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="register-confirm-password">Confirm password</Label>
          <Input
            aria-invalid={Boolean(errors.confirmPassword)}
            autoComplete="new-password"
            id="register-confirm-password"
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Repeat your password"
            type="password"
            value={confirmPassword}
          />
          {errors.confirmPassword && (
            <p className="text-sm text-destructive">{errors.confirmPassword}</p>
          )}
        </div>

        <Button className="h-11 w-full" disabled={isSubmitting} type="submit">
          {isSubmitting ? 'Creating account...' : 'Create account'}
        </Button>
      </form>

      <p className="mt-3 text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link
          className="font-semibold text-foreground underline-offset-4 hover:underline"
          to="/login"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
