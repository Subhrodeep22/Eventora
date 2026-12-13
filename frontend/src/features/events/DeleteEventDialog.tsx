import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Trash2, X } from 'lucide-react';

import { useAuth } from '@/features/auth/auth.context';
import { ApiError } from '@/lib/api-client';
import { deleteEvent } from './events.api';
import type { EventSummary } from './event.types';

interface DeleteEventDialogProps {
  event: EventSummary;
  onClose: () => void;
  onSuccess: (event: EventSummary) => void;
}

export function DeleteEventDialog({
  event,
  onClose,
  onSuccess,
}: DeleteEventDialogProps) {
  const { accessToken, handleAuthenticatedRequestFailure } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    function handleEscape(keyboardEvent: KeyboardEvent) {
      if (keyboardEvent.key === 'Escape' && !submittingRef.current) onClose();
    }
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  async function handleSubmit(formEvent: FormEvent) {
    formEvent.preventDefault();
    if (submittingRef.current) return;

    if (!accessToken) {
      setRequestError('An authenticated session is required.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setRequestError(null);

    try {
      await deleteEvent(accessToken, event.id);
      onSuccess(event);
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
          setRequestError('The event cannot be deleted because it changed.');
        } else {
          setRequestError(error.message);
        }
      } else {
        setRequestError(
          error instanceof Error
            ? error.message
            : 'Unable to delete the event.',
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
        aria-labelledby="delete-event-title"
        aria-modal="true"
        className="flex max-h-[calc(100dvh-16px)] w-full max-w-lg flex-col border border-border bg-card text-foreground shadow-xl sm:max-h-[calc(100dvh-48px)]"
        role="dialog"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <p className="text-xs font-bold uppercase text-destructive">
              Destructive action
            </p>
            <h2
              className="mt-1 font-display text-xl font-bold"
              id="delete-event-title"
            >
              Delete event
            </h2>
          </div>
          <button
            aria-label="Close delete event dialog"
            className="grid size-10 place-items-center text-muted-foreground hover:text-foreground"
            disabled={submitting}
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" />
          </button>
        </div>

        <form className="overflow-y-auto" onSubmit={handleSubmit}>
          <div className="space-y-4 p-5">
            {requestError && (
              <div
                className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                role="alert"
              >
                {requestError}
              </div>
            )}

            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center bg-destructive/10 text-destructive">
                <Trash2 aria-hidden="true" />
              </span>
              <div>
                <p className="font-display font-bold">{event.name}</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  This event will be removed from discovery and can no longer
                  accept new bookings. Existing confirmed bookings will
                  automatically be cancelled. Existing cancelled bookings and
                  their timestamps will remain unchanged.
                </p>
              </div>
            </div>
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
              className="h-10 bg-destructive px-4 text-sm font-bold text-destructive-foreground disabled:cursor-not-allowed disabled:opacity-60"
              disabled={submitting}
              type="submit"
            >
              {submitting ? 'Deleting...' : 'Delete event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
