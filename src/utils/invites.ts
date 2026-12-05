import * as Linking from 'expo-linking';

/** The link to send: opens the invite screen in the app, e.g. wanderly://invite/<token>. */
export function inviteUrl(token: string) {
  return Linking.createURL(`invite/${token}`);
}

const TOKEN = /[A-Za-z0-9_-]{43}/g;
/** Finds the token in a pasted invite link (or a bare token); null when there is none. */
export function parseInviteToken(text: string) {
  const matches = text.trim().match(TOKEN);
  return matches?.at(-1) ?? null;
}

// An invite link opened while signed out is remembered here and opened again after sign-in.
let pending: string | null = null;
export function rememberInvite(token: string) {
  pending = token;
}
export function takePendingInvite() {
  const token = pending;
  pending = null;
  return token;
}
