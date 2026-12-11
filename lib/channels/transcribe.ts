// Voice note to text. Free by default: Whisper on Cloudflare Workers AI.
// If a Sarvam AI key is set, Sarvam is used instead (better with Hindi and
// Hinglish), falling back to Whisper when Sarvam fails.
import { env } from "cloudflare:workers";

const SARVAM_URL = "https://api.sarvam.ai/speech-to-text";
export const WHISPER_MODEL = "@cf/openai/whisper-large-v3-turbo";

export function transcriptionEnabled(): boolean {
  return Boolean(env.AI || env.SARVAM_API_KEY);
}

export type Transcript = { text: string; language: string | null };

function toBase64(audio: ArrayBuffer): string {
  const bytes = new Uint8Array(audio);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function withSarvam(audio: ArrayBuffer, filename: string, mimeType: string): Promise<Transcript | null> {
  if (!env.SARVAM_API_KEY) return null;
  const form = new FormData();
  form.append("file", new Blob([audio], { type: mimeType }), filename);
  form.append("language_code", "unknown");
  try {
    const response = await fetch(SARVAM_URL, {
      method: "POST",
      headers: { "api-subscription-key": env.SARVAM_API_KEY },
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      console.error("Sarvam transcription failed", response.status, (await response.text()).slice(0, 300));
      return null;
    }
    const body = (await response.json()) as { transcript?: string; language_code?: string | null };
    const text = body.transcript?.trim();
    return text ? { text, language: body.language_code ?? null } : null;
  } catch (error) {
    console.error("Sarvam transcription failed", error instanceof Error ? error.message : error);
    return null;
  }
}

async function withWhisper(audio: ArrayBuffer): Promise<Transcript | null> {
  if (!env.AI) return null;
  try {
    const result = (await env.AI.run(WHISPER_MODEL as Parameters<Ai["run"]>[0], {
      audio: toBase64(audio),
      vad_filter: true,
    } as never)) as { text?: string; transcription_info?: { language?: string } };
    const text = result.text?.trim();
    return text ? { text, language: result.transcription_info?.language ?? null } : null;
  } catch (error) {
    // Includes running out of the free daily allowance.
    console.error("Whisper transcription failed", error instanceof Error ? error.message : error);
    return null;
  }
}

export async function transcribe(audio: ArrayBuffer, filename: string, mimeType: string): Promise<Transcript | null> {
  return (await withSarvam(audio, filename, mimeType)) ?? (await withWhisper(audio));
}
