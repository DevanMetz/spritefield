import type { Asset } from "./asset";
import { getAsset } from "./catalog";
import { AssetFileError, isPolyHavenDownload, polyHavenFiles, type ProviderFile } from "./polyhaven";

export function modelSummary(asset: Asset) {
  return {
    id: asset.slug, name: asset.title, provider: asset.provider, creator: asset.creator,
    tags: asset.tags, previewUrl: asset.imageUrl, sourceUrl: asset.sourceUrl,
    license: { id: asset.licenseId ?? "CC0-1.0", url: asset.licenseUrl, attributionRequired: asset.attributionRequired ?? false, attribution: asset.attribution ?? null },
    formats: asset.modelFormats ?? (asset.isPack ? ["zip"] : []), polycount: asset.polycount ?? null,
    isPack: asset.isPack ?? false, assetCount: asset.assetCount ?? null, detailUrl: `/api/models/${asset.slug}`,
  };
}

function fileResult(file: ProviderFile, path: string, role: string, resolution: string) {
  if (!isPolyHavenDownload(file.url) || !path || /[\\\u0000-\u001f:]/.test(path) || path.startsWith("/") || path.split("/").some((segment) => segment === ".." || segment === ".")) throw new AssetFileError("The model provider returned an invalid file path or URL.", 502);
  return { role, path, url: file.url, format: path.split(".").at(-1)?.toLowerCase() ?? "file", resolution, bytes: file.size ?? null, md5: file.md5 ?? null };
}

export async function modelDetails(id: string, resolution: string, format: string) {
  const asset = await getAsset(id, "model");
  if (!asset) throw new AssetFileError("Model not found. Use an id returned by /api/models.", 404);
  if (asset.provider !== "Poly Haven") {
    return { model: modelSummary(asset), requestedResolution: resolution, selectedFormat: "zip", availableFormats: ["zip"], availableResolutions: [], files: asset.downloadUrl ? [{ role: "archive", path: new URL(asset.downloadUrl).pathname.split("/").at(-1) || "model-pack.zip", url: asset.downloadUrl, format: "zip", resolution: "original", bytes: null }] : [], note: "This is a complete model-pack archive from its original creator. Extract it to access the included models and textures. Format and resolution selection apply only to individual Poly Haven models." };
  }
  if (!asset.providerAssetId) throw new AssetFileError("This model is missing its original provider identifier.", 503);
  const data = await polyHavenFiles(asset.providerAssetId);
  const availableFormats = ["gltf", "blend", "fbx", "usd"].filter((candidate) => data[candidate]);
  if (!availableFormats.includes(format)) throw new AssetFileError("The requested model format is unavailable.", 422, { availableFormats, sourceUrl: asset.sourceUrl });
  const availableResolutions = Object.keys(data[format]).sort((a, b) => parseInt(a) - parseInt(b));
  const source = Object.values(data[format][resolution] ?? {}).find((file) => file.url);
  if (!source) throw new AssetFileError("The requested texture resolution is unavailable for this model.", 422, { availableFormats, availableResolutions, sourceUrl: asset.sourceUrl });
  const mainPath = new URL(source.url).pathname.split("/").at(-1) ?? "";
  const files = [fileResult(source, mainPath, "model", resolution), ...Object.entries(source.include ?? {}).map(([path, file]) => fileResult(file, path, "resource", resolution))];
  return { model: modelSummary(asset), requestedResolution: resolution, selectedFormat: format, availableFormats, availableResolutions, files, note: "Download the model and every resource, preserving the listed relative paths. glTF models need their .bin and texture files. The resolution describes textures, not mesh detail. The source page can package the files into a ZIP." };
}
