import type { Database } from './database';

export type Row<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row'];
export type Insert<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert'];
export type Update<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Update'];
export type Profile = Row<'profiles'>;
export type UserCity = Row<'user_cities'>;
/** owner: everything. editor: also changes the plan and spending. viewer: reads only. */
export type TripRole = 'owner' | 'editor' | 'viewer';
/** A trip as the API returns it: the stored fields plus my role in it. */
export type Trip = Row<'trips'> & { role: TripRole };
export type DiaryEntry = Row<'diary_entries'>;
/** private: only the author. trip: everyone in the trip. */
export type DiaryVisibility = 'private' | 'trip' | 'public';
export type Location = Row<'locations'>;
export type Expense = Row<'expenses'>;
export type TripActivity = Row<'trip_activities'>;
export type TripLocation = Row<'trip_locations'>;
export type DiaryPhoto = Row<'diary_photos'>;
export type UserCountry = Row<'user_countries'>;

/** Someone in a trip; email is null when their account was deleted. */
export type TripMember = { user_id: string; email: string | null; role: TripRole; joined_at: string };
/** An invite link; `token` is only present right after creating it. */
export type TripInvite = { id: string; trip_id: string; role: 'editor' | 'viewer'; max_uses: number | null; uses: number; expires_at: string; created_at: string; token?: string };
export type InvitePreview = {
  trip: { id: string; title: string; destination: string; start_date: string; end_date: string };
  role: 'editor' | 'viewer';
  expires_at: string;
  already_member: boolean;
};
