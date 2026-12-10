/**
 * The signed-in user's profile and profile photo, shared by every screen that shows them (top bar
 * avatar, passport, profile).
 *
 * Photos live in the private Supabase Storage bucket "avatars", in the user's own folder
 * ("<user id>/<time>.jpg"; see wanderly-backend migration 20261207_profile_photos.sql). The app uploads
 * with the user's own session, so Storage rules apply, then saves the path with PATCH /api/profile.
 * Screens show the photo through a signed URL that is valid for a day.
 */
import { useEffect, useSyncExternalStore } from 'react';

import { errorMessage } from '@/data/travel-store';
import { getSupabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';
import { getProfile, updateProfile } from '@/services/profile';
import type { Profile } from '@/types/models';

const BUCKET = 'avatars';
const SIGNED_URL_SECONDS = 24 * 60 * 60;

type ProfileState = { userId: string | null; profile: Profile | null; photoUrl: string | null; loaded: boolean; error: string | null };
const EMPTY: ProfileState = { userId: null, profile: null, photoUrl: null, loaded: false, error: null };

let state = EMPTY;
const listeners = new Set<() => void>();
function setState(update: (current: ProfileState) => ProfileState) {
  state = update(state);
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function signedUrl(path: string | null) {
  if (!path) return null;
  const { data, error } = await getSupabase().storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  return error ? null : data.signedUrl;
}

async function loadProfile(userId: string) {
  setState((s) => ({ ...(s.userId === userId ? s : EMPTY), userId }));
  try {
    const profile = await getProfile();
    const photoUrl = await signedUrl(profile?.avatar_path ?? null);
    if (state.userId !== userId) return;
    setState((s) => ({ ...s, profile, photoUrl, loaded: true, error: null }));
  } catch (cause) {
    if (state.userId !== userId) return;
    setState((s) => ({ ...s, loaded: true, error: errorMessage(cause) }));
  }
}

/** Your profile and photo URL; loads once per signed-in user. */
export function useProfile() {
  const userId = useAuth().session?.user.id ?? null;
  const data = useSyncExternalStore(subscribe, () => state, () => state);
  useEffect(() => {
    if (userId && state.userId !== userId) void loadProfile(userId);
    if (!userId && state.userId) setState(() => EMPTY);
  }, [userId]);
  return data.userId === userId ? data : EMPTY;
}

const MIME: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** Decodes the picker's base64 into bytes for the Storage upload. */
function base64ToBytes(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export const profileActions = {
  /** Saves name, username and bio. A taken username comes back as an error to show. */
  async update(fields: { full_name?: string | null; username?: string | null; bio?: string | null }) {
    const profile = await updateProfile(fields);
    setState((s) => ({ ...s, profile }));
    return profile;
  },
  /** Uploads a new photo (base64 from the image picker), saves it on the profile and removes the old file. */
  async setPhoto(base64: string, mimeType: string | undefined) {
    const userId = state.userId;
    if (!userId) throw new Error('Sign in to change your photo.');
    const extension = Object.keys(MIME).find((ext) => MIME[ext] === mimeType) ?? 'jpg';
    const path = `${userId}/${Date.now()}.${extension === 'jpeg' ? 'jpg' : extension}`;
    const storage = getSupabase().storage.from(BUCKET);
    const { error } = await storage.upload(path, base64ToBytes(base64), { contentType: MIME[extension], upsert: false });
    if (error) throw new Error('Your photo could not be uploaded. Please try again.');
    const previous = state.profile?.avatar_path ?? null;
    try {
      const profile = await updateProfile({ avatar_path: path });
      setState((s) => ({ ...s, profile, photoUrl: null }));
    } catch (cause) {
      await storage.remove([path]); // don't leave an unused file behind
      throw cause;
    }
    const photoUrl = await signedUrl(path);
    setState((s) => ({ ...s, photoUrl }));
    if (previous && previous !== path) await storage.remove([previous]);
  },
  async removePhoto() {
    const previous = state.profile?.avatar_path;
    if (!previous) return;
    const profile = await updateProfile({ avatar_path: null });
    setState((s) => ({ ...s, profile, photoUrl: null }));
    await getSupabase().storage.from(BUCKET).remove([previous]);
  },
};
