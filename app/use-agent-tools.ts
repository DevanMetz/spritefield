"use client";
import { useEffect, useRef, type RefObject } from "react";
import type { Asset } from "@/lib/asset";

export type TextureFile = { role: string; url: string; format: string; resolution: string; bytes?: number | null; path?: string };
type TextureResult = { texture: { id: string; name: string; provider: string; creator: string; tags: string[]; previewUrl: string; sourceUrl: string; license: { id: string; url: string; attributionRequired: boolean; attribution: string | null }; dimensions: number[] | null; isPack: boolean; assetCount: number | null }; files: TextureFile[]; availableResolutions: string[] };
type ModelResult = { model: Omit<TextureResult["texture"], "dimensions"> & { formats: string[]; polycount: number | null; isPack: boolean; assetCount: number | null }; files: TextureFile[]; availableFormats: string[]; availableResolutions: string[]; note: string };
type View = { query: string; kind: string; assets: Asset[]; matches: number; total: number; loading: boolean; error: string; selectedId: string | null };
type Actions = { search: (query: string, kind: string) => void; show: (asset: Asset, files: TextureFile[]) => void };

export async function fetchTextureFiles(id: string, resolution = "1k", format = "jpg"): Promise<TextureResult> {
  const response = await fetch(`/api/textures/${encodeURIComponent(id)}?${new URLSearchParams({ resolution, format })}`);
  const data = await response.json() as TextureResult & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Texture files are unavailable.");
  return data;
}

export async function fetchModelFiles(id: string, resolution = "1k", format = "gltf"): Promise<ModelResult> {
  const response = await fetch(`/api/models/${encodeURIComponent(id)}?${new URLSearchParams({ resolution, format })}`);
  const data = await response.json() as ModelResult & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Model files are unavailable.");
  return data;
}

export function useAgentTools(view: RefObject<View>, actions: Actions) {
  const currentActions = useRef(actions);
  useEffect(() => { currentActions.current = actions; });
  useEffect(() => {
    type Tool = { name: string; title: string; description: string; inputSchema: object; annotations: { readOnlyHint: boolean; untrustedContentHint: boolean }; execute: (input: unknown) => Promise<unknown> };
    const context = (document as Document & { modelContext?: { registerTool: (tool: Tool, options: { signal: AbortSignal }) => void | Promise<void> } }).modelContext;
    if (!context?.registerTool) return;
    const lifecycle = new AbortController();
    const pause = () => new Promise((resolve) => setTimeout(resolve, 80));
    async function showSearch(query: string, kind: string) {
      currentActions.current.search(query, kind);
      const deadline = Date.now() + 15000;
      while (!lifecycle.signal.aborted && Date.now() < deadline) {
        await pause();
        const state = view.current;
        if (state.query !== query || state.kind !== kind || state.loading) continue;
        if (state.error) throw new Error(state.error);
        return state;
      }
      throw new Error("Search did not complete. Please try again.");
    }
    function args(input: unknown, keys: string[]) {
      if (!input || typeof input !== "object" || Object.keys(input).some((key) => !keys.includes(key))) throw new Error("Invalid tool arguments.");
      return input as Record<string, unknown>;
    }
    function queryArg(value: unknown) {
      if (typeof value !== "string" || value.length > 120) throw new Error("Provide a query string of at most 120 characters.");
      return value.trim();
    }
    const tools: Tool[] = [
      {
        name: "search_assets", title: "Search the asset canvas",
        description: "Search royalty-free game sprites, icons, textures, and 3D models and update the visible canvas. Return the nearest results with per-asset licenses. Packs are identified separately. Empty query resets the canvas.",
        inputSchema: { type: "object", properties: { query: { type: "string", maxLength: 120 } }, required: ["query"], additionalProperties: false },
        annotations: { readOnlyHint: false, untrustedContentHint: true },
        async execute(input) {
          const query = queryArg(args(input, ["query"]).query);
          const state = await showSearch(query, "all");
          return { query, matches: state.matches, total: state.total, mode: query && !state.matches ? "discovery" : "ranked", results: state.assets.slice(0, 24).map((asset) => ({ id: asset.slug, title: asset.title, kind: asset.kind, isPack: asset.isPack ?? false, assetCount: asset.assetCount ?? null, creator: asset.creator, imageUrl: asset.imageUrl, sourceUrl: asset.sourceUrl, downloadUrl: asset.downloadUrl ?? null, license: { id: asset.licenseId ?? "CC0-1.0", url: asset.licenseUrl, attributionRequired: asset.attributionRequired ?? false, attribution: asset.attribution ?? null } })) };
        },
      },
      {
        name: "find_textures", title: "Find textures",
        description: "Find game textures and materials using related terms and typo tolerance. Display texture results in the canvas and return original-source and license metadata, plus ids for get_texture_maps. Discovery suggestions are labeled when no terms match.",
        inputSchema: { type: "object", properties: { query: { type: "string", maxLength: 120 }, limit: { type: "integer", minimum: 1, maximum: 50, default: 12 } }, required: ["query"], additionalProperties: false },
        annotations: { readOnlyHint: false, untrustedContentHint: true },
        async execute(input) {
          const value = args(input, ["query", "limit"]);
          const query = queryArg(value.query);
          const limit = value.limit === undefined ? 12 : value.limit;
          if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 50) throw new Error("limit must be an integer from 1 to 50.");
          await showSearch(query, "texture");
          const response = await fetch(`/api/textures?${new URLSearchParams({ q: query, limit: String(limit) })}`);
          const data = await response.json() as { error?: string; [key: string]: unknown };
          if (!response.ok) throw new Error(data.error ?? "Texture search failed.");
          return data;
        },
      },
      {
        name: "find_models", title: "Find 3D models",
        description: "Search free 3D models and model packs, display them in the canvas, and return original sources, licenses, available formats, polygon counts, and pack labels. Use the returned id with get_model_files.",
        inputSchema: { type: "object", properties: { query: { type: "string", maxLength: 120 }, limit: { type: "integer", minimum: 1, maximum: 50, default: 12 } }, required: ["query"], additionalProperties: false },
        annotations: { readOnlyHint: false, untrustedContentHint: true },
        async execute(input) {
          const value = args(input, ["query", "limit"]), query = queryArg(value.query);
          const limit = value.limit === undefined ? 12 : value.limit;
          if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 50) throw new Error("limit must be an integer from 1 to 50.");
          await showSearch(query, "model");
          const response = await fetch(`/api/models?${new URLSearchParams({ q: query, limit: String(limit) })}`);
          const data = await response.json() as { error?: string; [key: string]: unknown };
          if (!response.ok) throw new Error(data.error ?? "Model search failed.");
          return data;
        },
      },
      {
        name: "get_model_files", title: "Get original 3D model files",
        description: "Resolve a returned model id and open its download details. Returns the original model plus every required companion resource with relative paths, or a complete pack archive. Resolution selects texture size, not mesh complexity. This does not download or integrate the files.",
        inputSchema: { type: "object", properties: { id: { type: "string" }, resolution: { type: "string", enum: ["1k", "2k", "4k", "8k", "16k"], default: "1k" }, format: { type: "string", enum: ["gltf", "blend", "fbx", "usd", "zip"], default: "gltf" } }, required: ["id"], additionalProperties: false },
        annotations: { readOnlyHint: false, untrustedContentHint: true },
        async execute(input) {
          const value = args(input, ["id", "resolution", "format"]);
          if (typeof value.id !== "string" || !/^[a-z0-9][a-z0-9_-]{0,159}$/.test(value.id)) throw new Error("Use an id returned by find_models.");
          const resolution = value.resolution ?? "1k", format = value.format ?? "gltf";
          if (typeof resolution !== "string" || !["1k", "2k", "4k", "8k", "16k"].includes(resolution) || typeof format !== "string" || !["gltf", "blend", "fbx", "usd", "zip"].includes(format)) throw new Error("Invalid model resolution or format.");
          const data = await fetchModelFiles(value.id, resolution, format), item = data.model;
          currentActions.current.show({ id: 0, slug: item.id, title: item.name, kind: "model", imageUrl: item.previewUrl, sourceUrl: item.sourceUrl, licenseUrl: item.license.url, licenseId: item.license.id, attributionRequired: item.license.attributionRequired, attribution: item.license.attribution ?? undefined, provider: item.provider, creator: item.creator, tags: item.tags, pack: item.provider, format: item.isPack ? "ZIP" : "3D model", modelFormats: item.formats, polycount: item.polycount ?? undefined, isPack: item.isPack, assetCount: item.assetCount ?? undefined }, data.files);
          const deadline = Date.now() + 3000;
          while (view.current.selectedId !== item.id && !lifecycle.signal.aborted && Date.now() < deadline) await pause();
          if (view.current.selectedId !== item.id) throw new Error("Files resolved, but the detail panel did not open.");
          return data;
        },
      },
      {
        name: "get_texture_maps", title: "Get original texture files",
        description: "Resolve original file URLs for an id from find_textures, then open its details and download links. Poly Haven supplies PBR map channels; other providers supply the original image or archive. This does not download or integrate the files.",
        inputSchema: { type: "object", properties: { id: { type: "string" }, resolution: { type: "string", enum: ["1k", "2k", "4k", "8k", "16k"], default: "1k" }, format: { type: "string", enum: ["jpg", "png", "exr"], default: "jpg" } }, required: ["id"], additionalProperties: false },
        annotations: { readOnlyHint: false, untrustedContentHint: true },
        async execute(input) {
          const value = args(input, ["id", "resolution", "format"]);
          if (typeof value.id !== "string" || !/^[a-z0-9][a-z0-9_-]{0,159}$/.test(value.id)) throw new Error("Use an id returned by find_textures.");
          const resolution = value.resolution ?? "1k", format = value.format ?? "jpg";
          if (typeof resolution !== "string" || !["1k", "2k", "4k", "8k", "16k"].includes(resolution) || typeof format !== "string" || !["jpg", "png", "exr"].includes(format)) throw new Error("Invalid resolution or format.");
          const data = await fetchTextureFiles(value.id, resolution, format);
          const item = data.texture;
          currentActions.current.show({ id: 0, slug: item.id, title: item.name, kind: "texture", imageUrl: item.previewUrl, sourceUrl: item.sourceUrl, licenseUrl: item.license.url, licenseId: item.license.id, attributionRequired: item.license.attributionRequired, attribution: item.license.attribution ?? undefined, provider: item.provider, creator: item.creator, tags: item.tags, pack: item.provider, width: item.dimensions?.[0], height: item.dimensions?.[1], format: item.isPack ? "ZIP" : "Texture", isPack: item.isPack, assetCount: item.assetCount ?? undefined }, data.files);
          const deadline = Date.now() + 3000;
          while (view.current.selectedId !== item.id && !lifecycle.signal.aborted && Date.now() < deadline) await pause();
          if (view.current.selectedId !== item.id) throw new Error("Files resolved, but the detail panel did not open.");
          return data;
        },
      },
    ];
    for (const tool of tools) {
      try { void Promise.resolve(context.registerTool(tool, { signal: lifecycle.signal })).catch((error) => console.warn("Agent tool unavailable", error)); }
      catch (error) { console.warn("Agent tool unavailable", error); }
    }
    return () => lifecycle.abort();
  }, [view]);
}
