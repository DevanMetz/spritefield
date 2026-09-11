import { modelDetails } from "@/lib/model-api";
import { AssetFileError } from "@/lib/polyhaven";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const params = new URL(request.url).searchParams;
  const resolution = params.get("resolution") ?? "1k", format = params.get("format") ?? "gltf";
  if (!/^[a-z0-9][a-z0-9_-]{0,159}$/.test(id) || !["1k", "2k", "4k", "8k", "16k"].includes(resolution) || !["gltf", "blend", "fbx", "usd", "zip"].includes(format)) return Response.json({ error: "Use a returned model id, resolution 1k/2k/4k/8k/16k, and format gltf/blend/fbx/usd/zip." }, { status: 400 });
  try { return Response.json(await modelDetails(id, resolution, format), { headers: { "Cache-Control": "private, max-age=3600" } }); }
  catch (error) {
    if (error instanceof AssetFileError) return Response.json({ error: error.message, ...error.details }, { status: error.status, headers: error.status === 502 ? { "Retry-After": "30" } : {} });
    console.error("Model detail failed", error);
    return Response.json({ error: "The model catalog is temporarily unavailable." }, { status: 503, headers: { "Retry-After": "30" } });
  }
}
