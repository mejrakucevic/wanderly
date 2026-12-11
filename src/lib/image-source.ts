/**
 * Wikimedia refuses images to clients without a proper User-Agent (Android sends "okhttp/…" and
 * gets 403), so Wikipedia photos are loaded with Wanderly's own one.
 */
const USER_AGENT = 'Wanderly/0.1 (student travel app)';

export function imageSource(uri: string) {
  let host = '';
  try {
    host = new URL(uri).hostname;
  } catch {
    return { uri };
  }
  return /(^|\.)(wikimedia|wikipedia)\.org$/.test(host) ? { uri, headers: { 'User-Agent': USER_AGENT } } : { uri };
}
