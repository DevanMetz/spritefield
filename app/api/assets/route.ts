import { searchCatalog } from "@/lib/catalog";
import { decodeCursor } from "@/lib/search";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") ?? "").trim().slice(0, 120);
  const kind = params.get("kind") ?? "all";
  if (!["all", "sprite", "texture", "model"].includes(kind)) return Response.json({ error: "Unknown asset type" }, { status: 400 });
  try { decodeCursor(params.get("cursor"), query, kind); }
  catch { return Response.json({ error: "Invalid page cursor" }, { status: 400 }); }
  try {
    return Response.json(await searchCatalog(query, kind, params.get("cursor")), {
      headers: { "Cache-Control": "private, max-age=60" },
    });
  } catch (error) {
    console.error("Catalog request failed", error);
    return Response.json({ error: "The catalog is temporarily unavailable. Please try again." }, { status: 503 });
  }
}
