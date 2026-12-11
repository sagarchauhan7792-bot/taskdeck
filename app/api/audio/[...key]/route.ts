import { loadAudio } from "@/lib/channels/audio";

type Context = { params: Promise<{ key: string[] }> };

// Plays a stored voice note.
export async function GET(_request: Request, { params }: Context) {
  const key = ["audio", ...(await params).key].join("/");
  if (!/^audio\/[\w-]+\/[\w-]+\.[a-z0-9]{1,5}$/i.test(key)) return Response.json({ error: "Not found." }, { status: 404 });
  const audio = await loadAudio(key);
  if (!audio) return Response.json({ error: "Not found." }, { status: 404 });
  return new Response(audio.body, {
    headers: { "content-type": audio.contentType, "content-length": String(audio.body.byteLength) },
  });
}
