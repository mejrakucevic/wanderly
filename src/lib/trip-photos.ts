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

/** The bucket takes at most 10 MB a file (20261210_trip_photos.sql). */
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * A chosen file as an upload, or an error naming the problem. Phones hand over JPEGs (the picker
 * re-encodes them); a browser passes the file as it is, so a GIF, HEIC or a huge photo is caught
 * here instead of being saved as a broken ".jpg" or failing with a vague upload error.
 */
function toPhoto(asset: ImagePicker.ImagePickerAsset): PickedPhoto {
  if (!asset.base64) throw new Error('This photo could not be read. Try another one.');
  const mimeType = asset.mimeType ?? 'image/jpeg';
  if (!MIME[mimeType]) throw new Error('Choose a JPEG, PNG or WebP photo. Other formats (like GIF or HEIC) can’t be added.');
  if (asset.base64.length * 0.75 > MAX_BYTES) throw new Error('This photo is larger than 10 MB. Choose a smaller one.');
  return { uri: asset.uri, base64: asset.base64, mimeType };
}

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
  return result.assets.map(toPhoto);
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
  return asset ? toPhoto(asset) : null;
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
  if (error) {
    const tooBig = /size|exceed|too large|413/i.test(error.message);
    throw new Error(tooBig ? 'This photo is larger than 10 MB. Choose a smaller one.' : 'The photo could not be uploaded. Check your connection and try again.');
  }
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
