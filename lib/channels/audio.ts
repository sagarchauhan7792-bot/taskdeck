// Voice note storage in Cloudflare KV (free plan, no payment method needed).
// Notes expire after 180 days so the free 1 GB never fills up.
import { env } from "cloudflare:workers";

const KEEP_SECONDS = 180 * 24 * 60 * 60;

export function audioStorageEnabled(): boolean {
  return Boolean(env.AUDIO);
}

/** Stores a voice note. Returns its key, or null when storage is not set up. */
export async function saveAudio(key: string, audio: ArrayBuffer, contentType: string): Promise<string | null> {
  if (!env.AUDIO) return null;
  await env.AUDIO.put(key, audio, { expirationTtl: KEEP_SECONDS, metadata: { contentType } });
  return key;
}

export async function loadAudio(key: string): Promise<{ body: ArrayBuffer; contentType: string } | null> {
  if (!env.AUDIO) return null;
  const { value, metadata } = await env.AUDIO.getWithMetadata<{ contentType?: string }>(key, "arrayBuffer");
  if (!value) return null;
  return { body: value, contentType: metadata?.contentType ?? "audio/ogg" };
}
