import { CalendarX, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api-client';
import type { BookingWithEvent } from './bookings.types';
import { cancelBooking } from './bookings.api';

interface CancellationDialogProps {
  open: boolean;
  booking: BookingWithEvent;
  accessToken: string;
  onClose: () => void;
  onCancelled: (booking: BookingWithEvent) => void;
  handleAuthenticatedRequestFailure?: (error: unknown) => void;
  submitCancellation?: (
    accessToken: string,
    bookingId: string,
  ) => Promise<BookingWithEvent>;
}

export function CancellationDialog({
  open,
  booking,
  accessToken,
  onClose,
  onCancelled,
  handleAuthenticatedRequestFailure,
  submitCancellation = cancelBooking,
}: CancellationDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
  }, [open, booking.id]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function confirmCancellation() {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError(null);

    try {
      const cancelled = await submitCancellation(accessToken, booking.id);
      onCancelled(cancelled);
      toast.success('Booking cancelled. Reserved tickets released.');
      onClose();
    } catch (caught) {
      const status =
        caught instanceof ApiError
          ? caught.status
          : caught && typeof caught === 'object' && 'status' in caught
            ? Number(caught.status)
            : undefined;

      if (status === 401) {
        handleAuthenticatedRequestFailure?.(caught);
        setError('Your session has expired. Sign in again to continue.');
      } else if (status === 409) {
        setError(
          caught && typeof caught === 'object' && 'message' in caught
            ? String(caught.message)
            : 'This booking can no longer be cancelled.',
        );
      } else if (status === 0) {
        setError(
          'Unable to reach Eventora. Check your connection and try again.',
        );
      } else {
        setError(
          caught instanceof Error
            ? caught.message
            : 'Cancellation could not be completed.',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-end bg-black/65 p-0 backdrop-blur-[2px] sm:place-items-center sm:p-5"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-label="Cancel booking"
        aria-modal="true"
        className="w-full border border-border bg-card p-5 text-card-foreground shadow-2xl sm:max-w-[470px] sm:rounded-[8px] sm:p-6"
        role="dialog"
      >
        <div className="flex items-start justify-between gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-destructive/10 text-destructive">
            <CalendarX aria-hidden="true" className="size-6" />
          </span>
          <button
            aria-label="Close cancellation dialog"
            className="grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <h2 className="mt-5 font-display text-2xl font-semibold">
          Cancel this booking?
        </h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'} for{' '}
          <strong className="text-foreground">{booking.event.name}</strong> will
          be cancelled. Reserved tickets will be released back to the event.
          This does not imply any payment or refund.
        </p>

        {error && (
          <div
            className="mt-5 border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-sm text-destructive"
            role="alert"
          >
            {error}
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button onClick={onClose} type="button" variant="outline">
            Keep booking
          </Button>
          <Button
            className="font-bold"
            disabled={isSubmitting}
            onClick={() => void confirmCancellation()}
            type="button"
            variant="destructive"
          >
            {isSubmitting ? 'Cancelling...' : 'Confirm cancellation'}
          </Button>
        </div>
      </section>
    </div>
  );
}
