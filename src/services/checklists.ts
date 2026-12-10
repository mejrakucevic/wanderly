import { apiRequest } from '@/lib/api';

/** Packing and to-do lists (wanderly-backend: /api/trips/:id/checklists and /api/checklists). */
export type ChecklistItem = {
  id: string;
  checklist_id: string;
  text: string;
  quantity: number;
  category: string | null;
  assigned_to: string | null;
  checked: boolean;
  checked_by: string | null;
  checked_at: string | null;
  sort_order: number;
};
export type Checklist = {
  id: string;
  trip_id: string;
  user_id: string;
  title: string;
  kind: 'packing' | 'todo';
  /** Only its creator sees it. */
  personal: boolean;
  items: ChecklistItem[];
  /** May I add, rename, delete or tick anything on it? */
  can_edit: boolean;
};
export type ChecklistTemplate = { id: string; title: string; kind: 'packing' | 'todo'; description: string; items: { text: string; category: string; quantity?: number }[] };
export type NewItem = { text: string; quantity?: number; category?: string | null; assigned_to?: string | null };

const listPath = (id: string) => `/api/checklists/${encodeURIComponent(id)}`;

export const listTemplates = () => apiRequest<ChecklistTemplate[]>('/api/checklist-templates');
export const listChecklists = (tripId: string) => apiRequest<Checklist[]>(`/api/trips/${encodeURIComponent(tripId)}/checklists`);
export const createChecklist = (tripId: string, input: { title?: string; personal?: boolean; templates?: string[] }) =>
  apiRequest<Checklist>(`/api/trips/${encodeURIComponent(tripId)}/checklists`, 'POST', input);
export const renameChecklist = (id: string, title: string) => apiRequest<Checklist>(listPath(id), 'PATCH', { title });
export const deleteChecklist = (id: string) => apiRequest<void>(listPath(id), 'DELETE');
export const addItems = (id: string, items: NewItem[]) => apiRequest<Checklist>(`${listPath(id)}/items`, 'POST', { items });
export const addTemplate = (id: string, template: string) => apiRequest<Checklist>(`${listPath(id)}/items`, 'POST', { template });
export const updateItem = (id: string, itemId: string, input: Partial<NewItem> & { checked?: boolean }) =>
  apiRequest<Checklist>(`${listPath(id)}/items/${encodeURIComponent(itemId)}`, 'PATCH', input);
export const deleteItem = (id: string, itemId: string) => apiRequest<Checklist>(`${listPath(id)}/items/${encodeURIComponent(itemId)}`, 'DELETE');
export const resetChecklist = (id: string) => apiRequest<Checklist>(`${listPath(id)}/reset`, 'POST');
