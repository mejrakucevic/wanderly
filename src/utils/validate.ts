/**
 * Checks for what people type into forms, shared by every screen so they all accept the same
 * things: "12,50" and "12.50" are both fine, "1.000,50", "12abc" or "-3" are not.
 */

/** Decimal places of a currency: 2 for EUR, 0 for JPY, 3 for KWD. */
export function currencyDigits(currency: string) {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

type AmountRules = { currency?: string; max: number; allowZero?: boolean; label?: string };

/** A typed amount, or the reason it can't be used. Empty text is { value: null }. */
export function parseAmount(text: string, { currency, max, allowZero = true, label = 'amount' }: AmountRules): { value: number | null; error?: string } {
  const trimmed = text.trim().replace(/\s/g, '');
  if (!trimmed) return { value: null };
  if (!/^\d+([.,]\d+)?$/.test(trimmed)) {
    return { value: null, error: trimmed.startsWith('-') ? `The ${label} can’t be negative.` : `Enter the ${label} as a number, like 12.50.` };
  }
  const value = Number(trimmed.replace(',', '.'));
  if (!allowZero && value === 0) return { value: null, error: `The ${label} must be more than 0.` };
  if (value > max) return { value: null, error: `The ${label} can be at most ${max.toLocaleString('en')}.` };
  const digits = currency ? currencyDigits(currency) : 2;
  const decimals = trimmed.split(/[.,]/)[1]?.length ?? 0;
  if (decimals > digits) {
    return { value: null, error: digits === 0 ? `${currency} has no cents: use a whole number.` : `Use at most ${digits} decimal places.` };
  }
  return { value };
}

/** Dates the server accepts: a real day between 1900 and 2100 (catches a mistyped year like 0202). */
export function dateInRange(iso: string) {
  return iso >= '1900-01-01' && iso <= '2100-12-31';
}

type Span = { id: string; title: string; start_date: string; end_date: string };

/** Your other trips that share at least one day with these dates (same-day start/end counts). */
export function overlappingTrips<T extends Span>(trips: T[], start: string, end: string, exceptId?: string) {
  return trips.filter((trip) => trip.id !== exceptId && trip.start_date <= end && trip.end_date >= start);
}

type PlanItem = { trip_id: string; activity_date: string; end_date: string | null };

/** How many plan items of a trip would fall outside new dates (the server refuses such a change). */
export function planItemsOutside(items: PlanItem[], tripId: string, start: string, end: string) {
  return items.filter((item) => item.trip_id === tripId
    && (item.activity_date < start || item.activity_date > end || (item.end_date ?? item.activity_date) > end)).length;
}
