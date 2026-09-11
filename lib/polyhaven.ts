export class AssetFileError extends Error {
  constructor(message: string, public status: number, public details: object = {}) { super(message); }
}

export type ProviderFile = { url: string; size?: number; md5?: string; include?: Record<string, ProviderFile> };
type ProviderFiles = Record<string, Record<string, Record<string, ProviderFile>>>;
const cache = new Map<string, { expires: number; value: ProviderFiles }>();
const inFlight = new Map<string, Promise<ProviderFiles>>();

export function isPolyHavenDownload(value: string) {
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password && ["dl.polyhaven.org", "cdn.polyhaven.com"].includes(url.hostname); }
  catch { return false; }
}

export async function polyHavenFiles(id: string): Promise<ProviderFiles> {
  const cached = cache.get(id);
  if (cached && cached.expires > Date.now()) return cached.value;
  const pending = inFlight.get(id);
  if (pending) return pending;
  const load = (async () => {
    try {
      const response = await fetch(`https://api.polyhaven.com/files/${encodeURIComponent(id)}`, { headers: { "User-Agent": "Spritefield/1.0 (open-source asset discovery)" }, signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new AssetFileError("The asset provider is temporarily unavailable. Use the source page or retry later.", 502);
      const value = await response.json() as ProviderFiles;
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new AssetFileError("The asset provider returned an invalid response.", 502);
      if (cache.size >= 100) cache.delete(cache.keys().next().value!);
      cache.set(id, { value, expires: Date.now() + 3600000 });
      return value;
    } catch (error) {
      if (error instanceof AssetFileError) throw error;
      throw new AssetFileError("The asset provider did not respond. Please retry later.", 502);
    } finally { inFlight.delete(id); }
  })();
  inFlight.set(id, load);
  return load;
}
