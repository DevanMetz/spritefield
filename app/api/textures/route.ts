import { searchCatalog } from "@/lib/catalog";
import { decodeCursor } from "@/lib/search";
import { textureSummary } from "@/lib/texture-api";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") ?? "").trim();
  const limit = Number(params.get("limit") ?? 20);
  if (query.length > 120 || !Number.isInteger(limit) || limit < 1 || limit > 50) return Response.json({ error: "q must be at most 120 characters; limit must be an integer from 1 to 50." }, { status: 400 });
  try { decodeCursor(params.get("cursor"), query, "texture:matches"); }
  catch { return Response.json({ error: "Invalid cursor. Reuse nextCursor with the same query." }, { status: 400 }); }
  try {
    const result = await searchCatalog(query, "texture", params.get("cursor"), { limit, matchingOnly: true });
    return Response.json({ query, total: result.matches || result.total, catalogTotal: result.total, count: result.assets.length, nextCursor: result.nextCursor, search: result.search, textures: result.assets.map(textureSummary) }, { headers: { "Cache-Control": "private, max-age=60" } });
  } catch (error) {
    console.error("Texture search failed", error);
    return Response.json({ error: "The texture catalog is temporarily unavailable. Retry later." }, { status: 503, headers: { "Retry-After": "30" } });
  }
}
