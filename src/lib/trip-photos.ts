/**
 * Trip covers and diary photos in the private Storage bucket "trip-photos" (wanderly-backend
 * migration 20261210_trip_photos.sql). Files go into your own folder of the trip,
 * "<trip id>/<your id>/<time>.jpg"; Storage rules decide who else may see them. Screens show a photo
 * through a signed link, cached here until shortly before it expires.
 */
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';

import { getSupabase } from '@/lib/supabase';

const BUCKET = 'trip-photos';
const LINK_SECONDS = 60 * 60;
const MIME: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export type PickedPhoto = { uri: string; base64: string; mimeType: string };

/** Lets the user choose photos from their library; empty when they cancel. */
export async function pickPhotos({ multiple = false, square = false } = {}): Promise<PickedPhoto[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: multiple,
    selectionLimit: multiple ? 10 : 1,
    allowsEditing: !multiple,
    ...(square ? { aspect: [1, 1] as [number, number] } : { aspect: [16, 9] as [number, number] }),
    quality: 0.7,
    base64: true,
  });
  if (result.canceled) return [];
  return result.assets
    .filter((asset) => asset.base64)
    .map((asset) => ({ uri: asset.uri, base64: asset.base64 as string, mimeType: MIME[asset.mimeType ?? ''] ? (asset.mimeType as string) : 'image/jpeg' }));
}

/**
 * Opens the camera for one photo; null when the user cancels. Asks for camera access the first
 * time and explains what to do when it was turned off.
 */
export async function takePhoto(): Promise<PickedPhoto | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error(permission.canAskAgain
      ? 'Wanderly needs the camera to take a photo.'
      : 'Camera access is off for Wanderly. Turn it on in your phone’s Settings to take photos.');
  }
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7, base64: true });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset?.base64) return null;
  return { uri: asset.uri, base64: asset.base64, mimeType: MIME[asset.mimeType ?? ''] ? (asset.mimeType as string) : 'image/jpeg' };
}

function base64ToBytes(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Uploads into your own folder of the trip and returns the file's path. */
export async function uploadTripPhoto(tripId: string, userId: string, photo: PickedPhoto) {
  const name = `${Date.now()}${Math.floor(Math.random() * 1000)}.${MIME[photo.mimeType] ?? 'jpg'}`;
  const path = `${tripId}/${userId}/${name}`;
  const { error } = await getSupabase().storage.from(BUCKET).upload(path, base64ToBytes(photo.base64), { contentType: photo.mimeType, upsert: false });
  if (error) throw new Error('The photo could not be uploaded. Please try again.');
  return path;
}

/** Removes one of your own files (tidy-up after replacing or deleting a photo). */
export async function removeTripPhoto(path: string) {
  await getSupabase().storage.from(BUCKET).remove([path]);
}

const links = new Map<string, { url: string; expires: number }>();

async function signedUrl(path: string) {
  const hit = links.get(path);
  if (hit && hit.expires > Date.now()) return hit.url;
  const { data, error } = await getSupabase().storage.from(BUCKET).createSignedUrl(path, LINK_SECONDS);
  if (error || !data) return null;
  links.set(path, { url: data.signedUrl, expires: Date.now() + (LINK_SECONDS - 120) * 1000 });
  return data.signedUrl;
}

/** A link for showing a trip photo, or null while it loads or when it can't be shown. */
export function useTripPhotoUrl(path: string | null | undefined) {
  const [state, setState] = useState<{ path: string | null; url: string | null }>({ path: null, url: null });
  useEffect(() => {
    if (!path) return;
    let active = true;
    signedUrl(path).then((url) => { if (active) setState({ path, url }); }, () => {});
    return () => { active = false; };
  }, [path]);
  if (!path) return null;
  return state.path === path ? state.url : links.get(path)?.url ?? null;
}
