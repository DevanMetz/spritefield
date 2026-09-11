import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const headers = { "User-Agent": "Spritefield/1.0 (open-source model catalog; github.com/DevanMetz/spritefield)" };
async function json(url) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}
const previous = JSON.parse(readFileSync("data/catalog.json", "utf8"));
const incoming = await json("https://api.polyhaven.com/assets?t=models");
const entries = Object.entries(incoming).filter(([, asset]) => asset.type === 2 && asset.thumbnail_url);
if (entries.length < 100) throw new Error("Unexpected model catalog; existing data retained.");
const records = [];
const verifiedFiles = {};
const failed = [];
let index = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (index < entries.length) {
    const [providerAssetId, asset] = entries[index++];
    try {
      const files = await json(`https://api.polyhaven.com/files/${encodeURIComponent(providerAssetId)}`);
      const modelFormats = ["gltf", "blend", "fbx", "usd"].filter((format) => files[format]);
      if (!modelFormats.length) throw new Error("No original model format available");
      const preview = await fetch(asset.thumbnail_url, { method: "HEAD", headers, signal: AbortSignal.timeout(30000) });
      if (!preview.ok || !preview.headers.get("content-type")?.startsWith("image/")) throw new Error(`Preview HTTP ${preview.status}`);
      verifiedFiles[providerAssetId] = files;
      records.push({
        slug: `polyhaven-model-${providerAssetId.toLowerCase()}`, title: asset.name, kind: "model",
        providerAssetId, imageUrl: asset.thumbnail_url, sourceUrl: `https://polyhaven.com/a/${providerAssetId}`,
        licenseUrl: "https://polyhaven.com/license", licenseId: "CC0-1.0", attributionRequired: false,
        creator: Object.keys(asset.authors ?? {}).join(", "), provider: "Poly Haven", pack: asset.category || "3D Models",
        tags: [...new Set([...(asset.tags ?? []), ...(asset.categories ?? []), ...Object.values(asset.attributes ?? {}).flat(), "3d", "model", "mesh", ...modelFormats])],
        format: "3D model", modelFormats, ...(Number.isFinite(asset.polycount) ? { polycount: asset.polycount } : {}),
      });
    } catch (error) { failed.push({ id: providerAssetId, error: error.message }); }
  }
}));
mkdirSync("work", { recursive: true });
writeFileSync("work/polyhaven-model-files.json", JSON.stringify(verifiedFiles));
writeFileSync("work/polyhaven-model-verification.json", JSON.stringify({ checkedAt: new Date().toISOString(), checked: entries.length, verified: records.length, failed }, null, 2));
if (failed.length) throw new Error(`${failed.length} models failed validation; existing catalog retained. See work/polyhaven-model-verification.json.`);
const assets = [...previous.assets.filter((asset) => !(asset.provider === "Poly Haven" && asset.kind === "model")), ...records];
const ids = new Set(), slugs = new Set(), urls = new Set();
for (const asset of assets) {
  asset.id = createHash("sha256").update(asset.slug).digest().readUInt32BE(0) & 0x7fffffff;
  if (!asset.id || ids.has(asset.id) || slugs.has(asset.slug) || urls.has(asset.imageUrl)) throw new Error(`Duplicate asset: ${asset.slug}`);
  ids.add(asset.id); slugs.add(asset.slug); urls.add(asset.imageUrl);
  for (const key of ["imageUrl", "sourceUrl", "licenseUrl"]) if (new URL(asset[key]).protocol !== "https:") throw new Error(`Invalid source: ${asset.slug}`);
}
assets.sort((a, b) => a.id - b.id);
const revision = createHash("sha256").update(JSON.stringify(assets)).digest("hex").slice(0, 16);
writeFileSync("data/catalog.json", JSON.stringify({ revision, assets }));
console.log(JSON.stringify({ total: assets.length, addedModels: records.length, previewsVerified: records.length, revision }));
