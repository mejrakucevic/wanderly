import type { ActivityCategory } from '@/services/activities';
import { apiRequest } from '@/lib/api';

/** A plan item the AI suggests. Nothing is saved until the person adds it. */
export type AiSuggestion = {
  category: ActivityCategory;
  title: string;
  description: string | null;
  activity_date: string;
  start_time: string | null;
  cost: number | null;
};
// The server gives the AI up to 80 seconds.
const AI_WAIT = { timeoutMs: 90_000 };

export type ChatMessage = { role: 'user' | 'assistant'; content: string };

/** Suggested plan items for the trip (editors and owner). */
export function suggestPlan(tripId: string, wishes?: string) {
  return apiRequest<{ summary: string; items: AiSuggestion[] }>(
    `/api/trips/${encodeURIComponent(tripId)}/ai/plan`, 'POST', wishes ? { wishes } : {}, AI_WAIT);
}

/** Asks the trip assistant; send the conversation so far (the server keeps the last 20). */
export function askAssistant(tripId: string, messages: ChatMessage[]) {
  return apiRequest<{ reply: string; proposals: AiSuggestion[] }>(
    `/api/trips/${encodeURIComponent(tripId)}/ai/chat`, 'POST', { messages: messages.slice(-20) }, AI_WAIT);
}
