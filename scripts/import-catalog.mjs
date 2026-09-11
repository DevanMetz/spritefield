import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

// The sprite collection is pinned to the creator's reviewed CC0 commit.
// Preserve its verified records while refreshing the public Poly Haven catalog.
const previous = JSON.parse(readFileSync("data/catalog.json", "utf8"));
const sprites = previous.assets.filter((asset) => asset.kind === "sprite");
const response = await fetch("https://api.polyhaven.com/assets?t=textures", {
  headers: { "User-Agent": "Spritefield/1.0 (CC0 asset catalog)" },
  signal: AbortSignal.timeout(30000),
});
if (!response.ok) throw new Error(`Poly Haven returned ${response.status}; existing catalog retained`);
const textures = await response.json();
if (Object.keys(textures).length < 100) throw new Error("Unexpected source response; existing catalog retained");
const records = sprites.map((s) => ({
  slug: s.slug, title: s.title.split(" · ")[0], kind: "sprite",
  imageUrl: s.imageUrl, sourceUrl: s.sourceUrl, licenseUrl: s.licenseUrl,
  creator: s.creator, provider: "Superpowers", pack: s.pack, tags: s.tags,
  ...(s.width ? { width: s.width, height: s.height } : {}), format: "PNG",
}));
for (const [slug, t] of Object.entries(textures)) {
  if (!t.thumbnail_url || t.type !== 1) continue;
  records.push({
    slug: `polyhaven-${slug}`, title: t.name, kind: "texture",
    imageUrl: t.thumbnail_url,
    sourceUrl: `https://polyhaven.com/a/${slug}`, licenseUrl: "https://polyhaven.com/license",
    creator: Object.keys(t.authors).join(", "), provider: "Poly Haven",
    pack: t.category || "PBR Textures", tags: [...new Set([...(t.tags || []), ...(t.categories || []), "pbr", "material", "texture"])],
    width: t.max_resolution?.[0], height: t.max_resolution?.[1], format: "PBR material",
  });
}
const ids = new Set();
for (const record of records) {
  record.id = createHash("sha256").update(record.slug).digest().readUInt32BE(0) & 0x7fffffff;
  if (!record.id || ids.has(record.id)) throw new Error(`ID collision: ${record.slug}`);
  ids.add(record.id);
  for (const field of ["imageUrl", "sourceUrl", "licenseUrl"]) if (new URL(record[field]).protocol !== "https:") throw new Error("Expected HTTPS source");
}
records.sort((a, b) => a.id - b.id);
const revision = createHash("sha256").update(JSON.stringify(records)).digest("hex").slice(0, 16);
writeFileSync("data/catalog.json", JSON.stringify({ revision, assets: records }));
console.log(JSON.stringify({ total: records.length, sprites: sprites.length, textures: records.length - sprites.length, revision }));
