import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { X } from 'lucide-react';

import { useAuth } from '@/features/auth/auth.context';
import { ApiError } from '@/lib/api-client';
import { addEventSeats } from './events.api';
import type { EventSummary } from './event.types';

interface AddSeatsDialogProps {
  event: EventSummary;
  onClose: () => void;
  onSuccess: (event: EventSummary) => void;
}

const MAX_SEATS = 2_147_483_647;

export function AddSeatsDialog({
  event,
  onClose,
  onSuccess,
}: AddSeatsDialogProps) {
  const { accessToken, handleAuthenticatedRequestFailure } = useAuth();
  const [quantity, setQuantity] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    function handleEscape(keyboardEvent: KeyboardEvent) {
      if (keyboardEvent.key === 'Escape' && !submittingRef.current) onClose();
    }
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  const parsedQuantity = Number(quantity);
  const validPreview =
    quantity.trim() !== '' &&
    Number.isInteger(parsedQuantity) &&
    parsedQuantity > 0;
  const resultingAvailability = validPreview
    ? event.seatsAvailable + parsedQuantity
    : null;

  async function handleSubmit(formEvent: FormEvent) {
    formEvent.preventDefault();
    if (submittingRef.current) return;

    setRequestError(null);
    setFieldError(null);

    if (!Number.isInteger(parsedQuantity) || parsedQuantity <= 0) {
      setFieldError('Additional seats must be a positive whole number');
      return;
    }
    if (
      parsedQuantity > MAX_SEATS ||
      event.seatsAvailable + parsedQuantity > MAX_SEATS
    ) {
      setFieldError('Additional seats exceed the inventory limit');
      return;
    }
    if (!accessToken) {
      setRequestError('An authenticated session is required.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const updatedEvent = await addEventSeats(
        accessToken,
        event.id,
        parsedQuantity,
      );
      onSuccess(updatedEvent);
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        handleAuthenticatedRequestFailure(error);
        if (error.status === 401) {
          setRequestError('Unauthorized');
        } else if (error.status === 404) {
          setRequestError(
            'The event could not be found. Refresh and try again.',
          );
        } else if (error.status === 403) {
          setRequestError('You do not have permission to manage events.');
        } else if (error.status === 409) {
          setRequestError(
            'The event inventory changed. Refresh and try again.',
          );
        } else if (error.status === 400) {
          setRequestError(error.message);
        } else {
          setRequestError(error.message);
        }
      } else {
        setRequestError(
          error instanceof Error ? error.message : 'Unable to add seats.',
        );
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6">
      <div
        aria-labelledby="add-seats-title"
        aria-modal="true"
        className="flex max-h-[calc(100dvh-16px)] w-full max-w-lg flex-col border border-border bg-card text-foreground shadow-xl sm:max-h-[calc(100dvh-48px)]"
        role="dialog"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <p className="text-xs font-bold uppercase text-primary">
              Inventory
            </p>
            <h2
              className="mt-1 font-display text-xl font-bold"
              id="add-seats-title"
            >
              Add seats
            </h2>
          </div>
          <button
            aria-label="Close add seats dialog"
            className="grid size-10 place-items-center text-muted-foreground hover:text-foreground"
            disabled={submitting}
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" />
          </button>
        </div>

        <form className="overflow-y-auto" onSubmit={handleSubmit} noValidate>
          <div className="space-y-4 p-5">
            {requestError && (
              <div
                className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                role="alert"
              >
                {requestError}
              </div>
            )}

            <div>
              <p className="font-display font-bold">{event.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Current available seats: {event.seatsAvailable}
              </p>
            </div>

            <label className="block text-sm font-semibold">
              Additional seats
              <input
                aria-invalid={Boolean(fieldError)}
                className="mt-2 h-11 w-full border border-input bg-background px-3 font-normal text-foreground"
                inputMode="numeric"
                max={MAX_SEATS}
                min="1"
                onChange={(changeEvent) => {
                  setQuantity(changeEvent.target.value);
                  setFieldError(null);
                  setRequestError(null);
                }}
                step="1"
                type="number"
                value={quantity}
              />
              {fieldError && (
                <span className="mt-1 block text-xs font-normal text-destructive">
                  {fieldError}
                </span>
              )}
            </label>

            {resultingAvailability !== null && (
              <div className="border border-border bg-muted px-3 py-3 text-sm">
                <span className="text-muted-foreground">
                  Resulting availability:
                </span>{' '}
                <strong>{resultingAvailability}</strong>
              </div>
            )}
          </div>

          <div className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-card px-5 py-4">
            <button
              className="h-10 border border-border px-4 text-sm font-semibold"
              disabled={submitting}
              onClick={onClose}
              type="button"
            >
              Cancel
            </button>
            <button
              className="h-10 bg-primary px-4 text-sm font-bold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
              disabled={submitting}
              type="submit"
            >
              {submitting ? 'Adding...' : 'Confirm add seats'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
