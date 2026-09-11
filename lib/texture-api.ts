import type { Asset } from "./asset";
import { getTextureAsset } from "./catalog";

export function textureSummary(asset: Asset) {
  return {
    id: asset.slug, name: asset.title, provider: asset.provider, creator: asset.creator,
    tags: asset.tags, previewUrl: asset.imageUrl, sourceUrl: asset.sourceUrl,
    license: { id: asset.licenseId ?? "CC0-1.0", url: asset.licenseUrl, attributionRequired: asset.attributionRequired ?? false, attribution: asset.attribution ?? null },
    dimensions: asset.width && asset.height ? [asset.width, asset.height] : null,
    detailUrl: `/api/textures/${asset.slug}`,
  };
}

export class TextureError extends Error {
  constructor(message: string, public status: number, public details: object = {}) { super(message); }
}

type FileLink = { url: string; size?: number; md5?: string };
type ProviderFiles = Record<string, Record<string, Record<string, FileLink>>>;
const cache = new Map<string, { expires: number; value: ProviderFiles }>();
const inFlight = new Map<string, Promise<ProviderFiles>>();
const mapRoles: Record<string, string> = { Diffuse: "base_color", diff: "base_color", nor_gl: "normal_opengl", nor_dx: "normal_directx", Rough: "roughness", rough: "roughness", AO: "ambient_occlusion", Displacement: "displacement", disp: "displacement", arm: "occlusion_roughness_metallic", Metal: "metallic", metal: "metallic", bump: "bump", alpha: "alpha", translucency: "translucency", spec: "specular" };

async function providerFiles(id: string): Promise<ProviderFiles> {
  const cached = cache.get(id);
  if (cached && cached.expires > Date.now()) return cached.value;
  const pending = inFlight.get(id);
  if (pending) return pending;
  const load = (async () => {
    try {
      const response = await fetch(`https://api.polyhaven.com/files/${encodeURIComponent(id)}`, { headers: { "User-Agent": "Spritefield/1.0 (texture discovery)" }, signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new TextureError("The texture provider is temporarily unavailable. Use the source page or retry later.", 502);
      const value = await response.json() as ProviderFiles;
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new TextureError("The texture provider returned an invalid response.", 502);
      if (cache.size >= 100) cache.delete(cache.keys().next().value!);
      cache.set(id, { value, expires: Date.now() + 3600000 });
      return value;
    } catch (error) {
      if (error instanceof TextureError) throw error;
      throw new TextureError("The texture provider did not respond. Please retry later.", 502);
    } finally { inFlight.delete(id); }
  })();
  inFlight.set(id, load);
  return load;
}

export async function textureDetails(id: string, resolution: string, preferredFormat: string) {
  const asset = await getTextureAsset(id);
  if (!asset) throw new TextureError("Texture not found. Use an id returned by /api/textures.", 404);
  if (asset.provider !== "Poly Haven") {
    return { texture: textureSummary(asset), requestedResolution: resolution, files: asset.downloadUrl ? [{ role: "original", url: asset.downloadUrl, format: asset.format, resolution: "original" }] : [], availableResolutions: [], note: "This provider supplies an original image or archive. Resolution selection applies to Poly Haven maps; use sourceUrl for other options." };
  }
  const data = await providerFiles(id.replace(/^polyhaven-/, ""));
  const availableResolutions = [...new Set(Object.entries(data).filter(([name]) => mapRoles[name]).flatMap(([, sizes]) => Object.keys(sizes)))].sort((a, b) => parseInt(a) - parseInt(b));
  const files = Object.entries(data).flatMap(([name, sizes]) => {
    if (!mapRoles[name] || !sizes[resolution]) return [];
    const formats = sizes[resolution];
    const format = [preferredFormat, "png", "jpg", "exr"].find((format) => formats[format]?.url);
    if (!format) return [];
    const file = formats[format];
    let url: URL;
    try { url = new URL(file.url); } catch { return []; }
    if (url.protocol !== "https:" || !["dl.polyhaven.org", "cdn.polyhaven.com"].includes(url.hostname)) return [];
    return [{ role: mapRoles[name], url: file.url, format, resolution, bytes: file.size ?? null, md5: file.md5 ?? null }];
  });
  if (!files.length) throw new TextureError("The requested resolution is unavailable for this texture.", 422, { availableResolutions, sourceUrl: asset.sourceUrl });
  return { texture: textureSummary(asset), requestedResolution: resolution, files, availableResolutions, note: "Files are served by the original creator. A map may use PNG or EXR when your preferred format is unavailable. Choose the normal-map convention your renderer expects." };
}
