import { TextureError, textureDetails } from "@/lib/texture-api";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const params = new URL(request.url).searchParams;
  const resolution = params.get("resolution") ?? "1k";
  const format = params.get("format") ?? "jpg";
  if (!/^[a-z0-9][a-z0-9_-]{0,159}$/.test(id) || !["1k", "2k", "4k", "8k", "16k"].includes(resolution) || !["jpg", "png", "exr"].includes(format)) return Response.json({ error: "Use a returned texture id, resolution 1k/2k/4k/8k/16k, and format jpg/png/exr." }, { status: 400 });
  try {
    return Response.json(await textureDetails(id, resolution, format), { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch (error) {
    if (error instanceof TextureError) return Response.json({ error: error.message, ...error.details }, { status: error.status, headers: error.status === 502 ? { "Retry-After": "30" } : {} });
    console.error("Texture detail failed", error);
    return Response.json({ error: "The texture catalog is temporarily unavailable." }, { status: 503 });
  }
}
