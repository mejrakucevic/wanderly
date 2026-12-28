import { apiRequest, type Versioned } from '@/lib/api';
import type { Expense } from '@/types/models';

export const EXPENSE_CATEGORIES = ['food', 'transport', 'accommodation', 'activities', 'other'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

/** Who shares a cost. Leave out to keep it as the payer's own. */
export type Split =
  | { type: 'equal'; user_ids: string[] }
  | { type: 'exact'; shares: { user_id: string; amount: number }[] }
  | { type: 'percent'; shares: { user_id: string; percent: number }[] };
/** One person's part as stored: in the expense currency and in the trip currency. */
export type Share = { user_id: string; amount: number; amount_in_base: number; percent: number | null };

export type ExpenseInput = {
  title: string;
  amount: number;
  category: ExpenseCategory;
  expense_date: string;
  /** Defaults to the trip currency. */
  currency?: string;
  /** Defaults to me. */
  paid_by?: string;
  split?: Split;
  /** Units of the trip currency for 1 unit of `currency`; otherwise looked up for the date. */
  exchange_rate?: number;
};
export type CreateExpense = ExpenseInput & { trip_id: string };

export type Balances = {
  currency: string;
  total_spent: number;
  members: { user_id: string; email: string | null; paid: number; share: number; balance: number }[];
  settle_up: { from_user_id: string; from_email: string | null; to_user_id: string; to_email: string | null; amount: number }[];
};
export type Rate = { rate: number; rate_date: string; source: 'same' | 'frankfurter' | 'peg' | 'manual' };

export function listExpenses(limit = 100, offset = 0) {
  return apiRequest<Expense[]>(`/api/expenses?limit=${limit}&offset=${offset}`);
}
export function createExpense(input: CreateExpense) {
  return apiRequest<Expense>('/api/expenses', 'POST', input);
}
export function updateExpense(id: string, input: Partial<ExpenseInput> & Versioned) {
  return apiRequest<Expense>(`/api/expenses/${encodeURIComponent(id)}`, 'PATCH', input);
}
export function deleteExpense(id: string) {
  return apiRequest<void>(`/api/expenses/${encodeURIComponent(id)}`, 'DELETE');
}
export function getBalances(tripId: string) {
  return apiRequest<Balances>(`/api/trips/${encodeURIComponent(tripId)}/balances`);
}
/** "Ana paid Marko back": from defaults to me. */
export function recordSettlement(tripId: string, input: { to_user_id: string; amount: number; from_user_id?: string; currency?: string; date?: string }) {
  return apiRequest<Expense>(`/api/trips/${encodeURIComponent(tripId)}/settlements`, 'POST', input);
}
export function getRate(from: string, to: string, date?: string) {
  return apiRequest<Rate>(`/api/currencies/rate?from=${from}&to=${to}${date ? `&date=${date}` : ''}`);
}

/** The expense's total in the trip currency (old rows have no conversion yet). */
export const amountInTrip = (expense: Pick<Expense, 'amount' | 'amount_in_base'>) => Number(expense.amount_in_base ?? expense.amount);
