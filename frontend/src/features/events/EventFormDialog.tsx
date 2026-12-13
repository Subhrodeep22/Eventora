import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { X } from 'lucide-react';

import { useAuth } from '@/features/auth/auth.context';
import { ApiError } from '@/lib/api-client';
import { createEvent, updateEvent } from './events.api';
import type {
  CreateEventRequest,
  EventCategory,
  EventSummary,
  UpdateEventRequest,
} from './event.types';

interface EventFormDialogProps {
  mode: 'create' | 'edit';
  event?: EventSummary;
  onClose: () => void;
  onSuccess: (event: EventSummary) => void;
}

interface FormValues {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: string;
  seatsAvailable: string;
}

const categories: EventCategory[] = [
  'CONCERT',
  'CONFERENCE',
  'SPORTS',
  'THEATRE',
  'OTHER',
];

function toLocalDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function initialValues(event?: EventSummary): FormValues {
  return {
    eventCode: event?.eventCode ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? 'CONCERT',
    startsAt: event ? toLocalDateTime(event.startsAt) : '',
    ticketPrice:
      event?.ticketPrice !== undefined ? String(event.ticketPrice) : '0',
    seatsAvailable:
      event?.seatsAvailable !== undefined ? String(event.seatsAvailable) : '0',
  };
}

export function EventFormDialog({
  mode,
  event,
  onClose,
  onSuccess,
}: EventFormDialogProps) {
  const { accessToken, handleAuthenticatedRequestFailure } = useAuth();
  const [values, setValues] = useState<FormValues>(() => initialValues(event));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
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

  function updateValue(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: '' }));
    setRequestError(null);
  }

  function validate(): Record<string, string> {
    const errors: Record<string, string> = {};

    if (!values.eventCode.trim()) {
      errors.eventCode = 'Event code is required';
    } else if (values.eventCode.trim().length > 100) {
      errors.eventCode = 'Event code must be 100 characters or fewer';
    }

    if (!values.name.trim()) {
      errors.name = 'Event name is required';
    } else if (values.name.trim().length > 200) {
      errors.name = 'Event name must be 200 characters or fewer';
    }

    if (!values.venue.trim()) {
      errors.venue = 'Venue is required';
    } else if (values.venue.trim().length > 200) {
      errors.venue = 'Venue must be 200 characters or fewer';
    }

    if (!values.startsAt) {
      errors.startsAt = 'Event date and time is required';
    } else {
      const startsAt = new Date(values.startsAt);
      if (Number.isNaN(startsAt.getTime())) {
        errors.startsAt = 'Enter a valid event date and time';
      } else if (startsAt <= new Date()) {
        errors.startsAt = 'Event date and time must be in the future';
      }
    }

    const price = Number(values.ticketPrice);
    if (values.ticketPrice.trim() === '' || !Number.isFinite(price)) {
      errors.ticketPrice = 'Ticket price is required';
    } else if (price < 0) {
      errors.ticketPrice = 'Ticket price cannot be negative';
    } else if (price > 9_999_999_999.99) {
      errors.ticketPrice = 'Ticket price exceeds the maximum allowed';
    } else if (!/^\d+(?:\.\d{1,2})?$/.test(values.ticketPrice.trim())) {
      errors.ticketPrice = 'Use up to two decimal places';
    }

    if (mode === 'create') {
      const seats = Number(values.seatsAvailable);
      if (values.seatsAvailable.trim() === '' || !Number.isInteger(seats)) {
        errors.seatsAvailable = 'Initial available seats is required';
      } else if (seats < 0 || seats > 2_147_483_647) {
        errors.seatsAvailable = 'Seats must be between 0 and 2147483647';
      }
    }

    return errors;
  }

  async function handleSubmit(formEvent: FormEvent) {
    formEvent.preventDefault();
    if (submittingRef.current) return;

    const errors = validate();
    setFieldErrors(errors);
    setRequestError(null);
    if (Object.keys(errors).length > 0) return;

    if (!accessToken) {
      setRequestError('An authenticated session is required.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    const startsAt = new Date(values.startsAt).toISOString();
    const ticketPrice = Number(values.ticketPrice);

    try {
      let savedEvent: EventSummary;
      if (mode === 'create') {
        const request: CreateEventRequest = {
          eventCode: values.eventCode.trim(),
          name: values.name.trim(),
          venue: values.venue.trim(),
          category: values.category,
          startsAt,
          ticketPrice,
          seatsAvailable: Number(values.seatsAvailable),
        };
        savedEvent = await createEvent(accessToken, request);
      } else {
        if (!event) throw new Error('Event details are unavailable.');
        const request: UpdateEventRequest = {
          eventCode: values.eventCode.trim(),
          name: values.name.trim(),
          venue: values.venue.trim(),
          category: values.category,
          startsAt,
          ticketPrice,
        };
        savedEvent = await updateEvent(accessToken, event.id, request);
      }
      onSuccess(savedEvent);
    } catch (requestErrorValue: unknown) {
      if (requestErrorValue instanceof ApiError) {
        handleAuthenticatedRequestFailure(requestErrorValue);
        if (requestErrorValue.status === 409) {
          setFieldErrors((current) => ({
            ...current,
            eventCode: 'This event code is already in use',
          }));
        } else if (requestErrorValue.status === 404) {
          setRequestError(
            'The event could not be found. Refresh and try again.',
          );
        } else if (requestErrorValue.status === 403) {
          setRequestError('You do not have permission to manage events.');
        } else if (requestErrorValue.status === 401) {
          setRequestError('Unauthorized');
        } else if (requestErrorValue.status === 0) {
          setRequestError(requestErrorValue.message);
        } else {
          setRequestError(requestErrorValue.message);
        }
      } else {
        setRequestError(
          requestErrorValue instanceof Error
            ? requestErrorValue.message
            : 'Unable to save the event.',
        );
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const title = mode === 'create' ? 'Create event' : 'Edit event';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6">
      <div
        aria-labelledby="event-form-title"
        aria-modal="true"
        className="flex max-h-[calc(100dvh-16px)] w-full max-w-2xl flex-col border border-border bg-card text-foreground shadow-xl sm:max-h-[calc(100dvh-48px)]"
        role="dialog"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <p className="text-xs font-bold uppercase text-primary">
              Event management
            </p>
            <h2
              className="mt-1 font-display text-xl font-bold"
              id="event-form-title"
            >
              {title}
            </h2>
          </div>
          <button
            aria-label="Close event form"
            className="grid size-10 place-items-center text-muted-foreground hover:text-foreground"
            disabled={submitting}
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" />
          </button>
        </div>

        <form className="overflow-y-auto" noValidate onSubmit={handleSubmit}>
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            {requestError && (
              <div
                className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive sm:col-span-2"
                role="alert"
              >
                {requestError}
              </div>
            )}

            <label className="block text-sm font-semibold">
              Unique event code
              <input
                aria-invalid={Boolean(fieldErrors.eventCode)}
                className="mt-2 h-11 w-full border border-input bg-background px-3 font-normal text-foreground"
                maxLength={101}
                onChange={(changeEvent) =>
                  updateValue('eventCode', changeEvent.target.value)
                }
                value={values.eventCode}
              />
              {fieldErrors.eventCode && (
                <span className="mt-1 block text-xs font-normal text-destructive">
                  {fieldErrors.eventCode}
                </span>
              )}
            </label>

            <label className="block text-sm font-semibold">
              Event name
              <input
                aria-invalid={Boolean(fieldErrors.name)}
                className="mt-2 h-11 w-full border border-input bg-background px-3 font-normal text-foreground"
                maxLength={201}
                onChange={(changeEvent) =>
                  updateValue('name', changeEvent.target.value)
                }
                value={values.name}
              />
              {fieldErrors.name && (
                <span className="mt-1 block text-xs font-normal text-destructive">
                  {fieldErrors.name}
                </span>
              )}
            </label>

            <label className="block text-sm font-semibold">
              Venue
              <input
                aria-invalid={Boolean(fieldErrors.venue)}
                className="mt-2 h-11 w-full border border-input bg-background px-3 font-normal text-foreground"
                maxLength={201}
                onChange={(changeEvent) =>
                  updateValue('venue', changeEvent.target.value)
                }
                value={values.venue}
              />
              {fieldErrors.venue && (
                <span className="mt-1 block text-xs font-normal text-destructive">
                  {fieldErrors.venue}
                </span>
              )}
            </label>

            <label className="block text-sm font-semibold">
              Category
              <select
                className="mt-2 h-11 w-full border border-input bg-background px-3 font-normal text-foreground"
                onChange={(changeEvent) =>
                  updateValue('category', changeEvent.target.value)
                }
                value={values.category}
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category[0] + category.slice(1).toLowerCase()}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-semibold">
              Event date and time
              <input
                aria-invalid={Boolean(fieldErrors.startsAt)}
                className="mt-2 h-11 w-full border border-input bg-background px-3 font-normal text-foreground"
                onChange={(changeEvent) =>
                  updateValue('startsAt', changeEvent.target.value)
                }
                type="datetime-local"
                value={values.startsAt}
              />
              {fieldErrors.startsAt && (
                <span className="mt-1 block text-xs font-normal text-destructive">
                  {fieldErrors.startsAt}
                </span>
              )}
            </label>

            <label className="block text-sm font-semibold">
              Ticket price
              <input
                aria-invalid={Boolean(fieldErrors.ticketPrice)}
                className="mt-2 h-11 w-full border border-input bg-background px-3 font-normal text-foreground"
                inputMode="decimal"
                min="0"
                onChange={(changeEvent) =>
                  updateValue('ticketPrice', changeEvent.target.value)
                }
                step="0.01"
                type="number"
                value={values.ticketPrice}
              />
              {fieldErrors.ticketPrice && (
                <span className="mt-1 block text-xs font-normal text-destructive">
                  {fieldErrors.ticketPrice}
                </span>
              )}
            </label>

            {mode === 'create' && (
              <label className="block text-sm font-semibold sm:col-span-2">
                Initial available seats
                <input
                  aria-invalid={Boolean(fieldErrors.seatsAvailable)}
                  className="mt-2 h-11 w-full border border-input bg-background px-3 font-normal text-foreground"
                  inputMode="numeric"
                  min="0"
                  onChange={(changeEvent) =>
                    updateValue('seatsAvailable', changeEvent.target.value)
                  }
                  step="1"
                  type="number"
                  value={values.seatsAvailable}
                />
                {fieldErrors.seatsAvailable && (
                  <span className="mt-1 block text-xs font-normal text-destructive">
                    {fieldErrors.seatsAvailable}
                  </span>
                )}
              </label>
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
              {submitting
                ? 'Saving...'
                : mode === 'create'
                  ? 'Create event'
                  : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
