"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, Check, Copy, Code2, Info, LoaderCircle, Search, X, ImageOff, MoveUpRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Asset, CatalogPage } from "@/lib/asset";
import { fetchModelFiles, fetchTextureFiles, useAgentTools, type TextureFile } from "./use-agent-tools";

function AssetImage({ asset, large = false }: { asset: Asset; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  return failed ? <span className="image-unavailable"><ImageOff size={22} /><span>Source unavailable</span></span> : (
    // Source images go straight from the original host to the browser.
    // eslint-disable-next-line @next/next/no-img-element
    <img className={`${asset.kind === "sprite" && !asset.isPack ? "pixel-image" : "texture-image"} ${large ? "large-image" : ""}`} src={asset.imageUrl} alt={large ? asset.title : ""} loading="lazy" decoding="async" onError={() => setFailed(true)} />
  );
}

export default function Spritefield() {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [activeKind, setActiveKind] = useState("all");
  const [activeQuery, setActiveQuery] = useState("");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [total, setTotal] = useState(0);
  const [matches, setMatches] = useState(0);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Asset | null>(null);
  const [about, setAbout] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const [textureFiles, setTextureFiles] = useState<TextureFile[] | null>(null);
  const [filesBusy, setFilesBusy] = useState(false);
  const [filesError, setFilesError] = useState("");
  const [modelFormat, setModelFormat] = useState("gltf");
  const fileRequest = useRef(0);
  const [viewport, setViewport] = useState({ width: 1200, height: 900, scroll: 0 });
  const [virtualCount, setVirtualCount] = useState(0);
  const [baseIndex, setBaseIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const busy = useRef(false);
  const previousFocus = useRef<HTMLElement | null>(null);
  const currentView = useRef({ query: activeQuery, kind: activeKind, assets, matches, total, loading, error, selectedId: selected?.slug ?? null });
  useEffect(() => { currentView.current = { query: activeQuery, kind: activeKind, assets, matches, total, loading, error, selectedId: selected?.slug ?? null }; }, [activeQuery, activeKind, assets, matches, total, loading, error, selected]);
  useAgentTools(currentView, {
    search(q, type) { setSelected(null); setAbout(false); setQuery(q); setKind(type); window.scrollTo({ top: 0, behavior: "instant" }); },
    show(asset, files) { setAbout(false); openAsset(asset); setTextureFiles(files); if (asset.kind === "model" && files[0]) setModelFormat(files[0].format === "usdc" ? "usd" : files[0].format); },
  });

  const columns = Math.max(2, Math.floor((viewport.width - 24 + 6) / 166));
  const rowHeight = (viewport.width - 24 - (columns - 1) * 6) / columns + 6;
  const topOffset = viewport.width < 600 ? 130 : 108;
  const firstRow = Math.max(0, Math.floor((viewport.scroll - topOffset) / rowHeight) - 2);
  const visibleRows = Math.ceil(viewport.height / rowHeight) + 5;
  const count = cursor !== null ? assets.length : Math.max(assets.length, virtualCount);
  const start = firstRow * columns;
  const end = Math.min(count, (firstRow + visibleRows) * columns);
  const loop = assets.length ? Math.floor((baseIndex + Math.max(0, Math.floor((viewport.scroll - topOffset) / rowHeight)) * columns) / assets.length) + 1 : 1;

  const loadPage = useCallback(async (q: string, pageCursor: string | null, replace: boolean, currentGeneration: number) => {
    if (busy.current && !replace) return;
    if (replace) request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    busy.current = true;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ q, kind });
      if (pageCursor) params.set("cursor", pageCursor);
      const response = await fetch(`/api/assets?${params}`, { signal: controller.signal });
      if (!response.ok) throw new Error("The catalog couldn’t load. Your search is still here.");
      const data = await response.json() as CatalogPage;
      if (generation.current !== currentGeneration) return;
      setAssets((previous) => replace ? data.assets : [...previous, ...data.assets]);
      setTotal(data.total);
      setMatches(data.matches);
      setActiveKind(kind);
      setCursor(data.nextCursor);
      setLoaded(true);
      if (replace) { setVirtualCount(data.assets.length); setBaseIndex(0); }
    } catch (e) {
      if (!controller.signal.aborted && generation.current === currentGeneration) setError(e instanceof Error ? e.message : "The catalog couldn’t load.");
    } finally {
      if (generation.current === currentGeneration) { busy.current = false; setLoading(false); }
    }
  }, [kind]);

  useEffect(() => {
    generation.current += 1;
    const current = generation.current;
    request.current?.abort();
    busy.current = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      const q = query.trim();
      setActiveQuery(q);
      setAssets([]);
      setLoaded(false);
      setCursor(null);
      setVirtualCount(0);
      setBaseIndex(0);
      window.scrollTo({ top: 0, behavior: "instant" });
      void loadPage(q, null, true, current);
    }, query ? 180 : 0);
    return () => { clearTimeout(timer); request.current?.abort(); };
  }, [query, attempt, loadPage]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        setViewport({ width: document.documentElement.clientWidth, height: window.innerHeight, scroll: window.scrollY });
        frame = 0;
      });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", update); window.removeEventListener("scroll", update); };
  }, []);

  useEffect(() => {
    if (!loaded || loading || error || query.trim() !== activeQuery || activeKind !== kind) return;
    if (end >= assets.length - columns * 3 && cursor) void loadPage(activeQuery, cursor, false, generation.current);
    if (!cursor && assets.length && end >= count - columns * 4) setVirtualCount(count + columns * 24);
    // Rebase the scroll surface before browser layout limits, retaining the same sequence.
    if (!cursor && assets.length && viewport.scroll > 600_000) {
      const skippedRows = Math.floor(400_000 / rowHeight);
      setBaseIndex((index) => index + skippedRows * columns);
      setVirtualCount((value) => Math.max(assets.length, value - skippedRows * columns));
      window.scrollTo({ top: viewport.scroll - skippedRows * rowHeight, behavior: "instant" });
    }
  }, [loaded, loading, error, query, activeQuery, activeKind, kind, end, assets.length, columns, cursor, count, loadPage, viewport.scroll, rowHeight]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (selected || about || event.isComposing) return;
      const target = event.target as HTMLElement;
      const editing = target.closest("input, textarea, select, [contenteditable='true']");
      if ((event.key === "/" && !editing) || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k")) {
        event.preventDefault(); input.current?.focus(); return;
      }
      if (event.key === "Escape") { setQuery(""); input.current?.blur(); return; }
      if (editing || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === " " && target.closest("button, a")) return;
      if (event.key.length === 1) {
        event.preventDefault(); setQuery((q) => (q + event.key).slice(0, 120)); input.current?.focus();
      } else if (event.key === "Backspace") { event.preventDefault(); setQuery((q) => q.slice(0, -1)); input.current?.focus(); }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [selected, about]);

  function openAsset(asset: Asset) {
    fileRequest.current += 1;
    previousFocus.current = document.activeElement as HTMLElement;
    setSelected(asset); setCopied(false); setCopyError("");
    setModelFormat(asset.isPack ? "zip" : asset.modelFormats?.[0] ?? "gltf");
    setTextureFiles(null); setFilesError(""); setFilesBusy(false);
  }

  async function resolveFiles() {
    if (!selected) return;
    const id = selected.slug;
    const token = ++fileRequest.current;
    setFilesBusy(true); setFilesError("");
    try { const result = selected.kind === "model" ? await fetchModelFiles(id, "1k", modelFormat) : await fetchTextureFiles(id); if (currentView.current.selectedId === id && token === fileRequest.current) setTextureFiles(result.files); }
    catch (error) { if (currentView.current.selectedId === id && token === fileRequest.current) setFilesError(error instanceof Error ? error.message : "Files are unavailable."); }
    finally { if (currentView.current.selectedId === id && token === fileRequest.current) setFilesBusy(false); }
  }

  async function copyUrl() {
    if (!selected) return;
    try { await navigator.clipboard.writeText(selected.imageUrl); setCopied(true); setCopyError(""); }
    catch { setCopyError("Copy is unavailable here. Open the image to copy its address."); }
  }

  return (
    <main className="canvas-app">
      <header className="topbar">
        <a href="/" className="wordmark" aria-label="Spritefield home"><span className="pixel-mark" aria-hidden="true"><i/><i/><i/><i/><i/><i/><i/></span>spritefield<span className="wordmark-period">.</span></a>
        <div className="searchbox" role="search">
          {loading && query ? <LoaderCircle className="search-icon spin" size={18} /> : <Search className="search-icon" size={18} />}
          <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} maxLength={120} type="search" autoComplete="off" spellCheck={false} placeholder="Just start typing. Find your next world." aria-label="Search game sprites, textures, and 3D models" />
          {query ? <button className="search-clear" aria-label="Clear search" onClick={() => { setQuery(""); input.current?.focus(); }}><X size={17}/></button> : <kbd aria-hidden="true">/</kbd>}
        </div>
        <div className="header-right"><span className="license-pill">ROYALTY FREE</span><a className="api-link" href="/agents" aria-label="Agent skill and API"><Code2 size={18}/><span>API & skill</span></a><button className="icon-button" aria-label="About the catalog and licenses" onClick={() => setAbout(true)}><Info size={19}/></button></div>
      </header>

      <div className="canvas-caption">
        <div className="caption-title">{activeQuery ? <><span className="acid">{matches.toLocaleString()}</span> {matches === 1 ? "match" : "matches"} for <span className="query-label">“{activeQuery}”</span></> : <>A little bit of everything<span className="caption-separator">/</span><span>{total ? `${total.toLocaleString()} free assets` : "Opening the catalog"}</span></>}</div>
        <NativeSelect className="asset-type-select" value={kind} aria-label="Asset type" onChange={(event) => setKind(event.target.value)}><NativeSelectOption value="all">All assets</NativeSelectOption><NativeSelectOption value="sprite">Sprites & icons</NativeSelectOption><NativeSelectOption value="texture">Textures</NativeSelectOption><NativeSelectOption value="model">3D models</NativeSelectOption></NativeSelect>
      </div>

      <div className="sr-only" role="status" aria-live="polite">{loaded ? `${total} assets. ${activeQuery ? `${matches} matches sorted first.` : "Type anywhere to search."}` : "Loading assets"}</div>
      {activeQuery && loaded && matches === 0 && <div className="no-matches">No close match for this phrase. Here are some starting points to explore.</div>}
      {error && <div className="catalog-error" role="alert"><p>{error}</p><button onClick={() => cursor && loaded ? void loadPage(activeQuery, cursor, false, generation.current) : setAttempt((v) => v + 1)}>Try again</button></div>}

      {!assets.length && loading ? <div className="loading-grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }} aria-hidden="true">{Array.from({ length: columns * 5 }, (_, index) => <Skeleton className="asset-skeleton" key={index} />)}</div> : (
        <div className="asset-canvas" style={{ height: Math.max(rowHeight, Math.ceil(count / columns) * rowHeight) }} aria-label="Game asset canvas" aria-busy={loading}>
          <div className="asset-grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, transform: `translateY(${firstRow * rowHeight}px)` }}>
            {Array.from({ length: Math.max(0, end - start) }, (_, offset) => {
              const position = start + offset;
              const asset = assets[(baseIndex + position) % assets.length];
              if (!asset) return null;
              const isMatch = activeQuery && (baseIndex + position) % assets.length < matches;
              return <button key={`${activeQuery}-${position}-${asset.id}`} className={`asset-tile tone-${asset.id % 5} ${asset.kind} ${isMatch ? "is-match" : ""}`} aria-label={`View ${asset.title}, ${asset.pack}`} onClick={() => openAsset(asset)}>
                <AssetImage asset={asset}/>
                <span className="tile-type">{asset.kind === "model" ? (asset.isPack ? "3D PACK" : "3D MODEL") : asset.isPack ? "ASSET PACK" : asset.kind === "texture" ? "TEXTURE" : asset.format}</span>
                <span className="tile-reveal"><span><strong>{asset.title}</strong><small>{asset.provider}</small></span><MoveUpRight size={17}/></span>
                {isMatch && <span className="match-mark" aria-label="Search match"/>}
              </button>;
            })}
          </div>
        </div>
      )}
      {loaded && total === 0 && !error && <p className="catalog-error">The catalog is empty. Check back when more assets are available.</p>}

      <footer className="floating-footer">
        <div className="footer-note"><span className="footer-symbol">∞</span><span>{loop > 1 && !cursor ? `Loop ${loop} · rediscover the collection` : "An endless supply of starting points"}</span></div>
        <div className="footer-right"><span className="provider-credit">Powered by <a href="https://polyhaven.com" target="_blank" rel="noreferrer">Poly Haven</a></span><span className="scroll-label">{loading && loaded ? <LoaderCircle size={14} className="spin"/> : <ArrowDown size={14}/>} KEEP EXPLORING</span></div>
      </footer>

      <Sheet open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <SheetContent className="asset-sheet" onCloseAutoFocus={(e) => { e.preventDefault(); if (previousFocus.current?.isConnected) previousFocus.current.focus(); else input.current?.focus(); }}>
          {selected && <>
            <span className="eyebrow">A PIECE OF YOUR NEXT GAME</span>
            <div className={`detail-preview ${selected.kind}`}><AssetImage key={selected.id} asset={selected} large/></div>
            <div className="detail-heading"><span className="asset-format">{selected.format}</span><span className="cc0-badge">{selected.licenseId ?? "CC0-1.0"}</span></div>
            <SheetTitle className="detail-title">{selected.title}</SheetTitle>
            <SheetDescription className="detail-description">{selected.pack}{selected.isPack ? ` · complete pack${selected.assetCount ? ` · ${selected.assetCount.toLocaleString()} assets listed by creator` : ""}` : ""}{selected.polycount ? ` · ${selected.polycount.toLocaleString()} polygons` : ""}</SheetDescription>
            <dl className="asset-facts"><div><dt>Made by</dt><dd>{selected.creator}</dd></div><div><dt>Collection</dt><dd>{selected.provider}</dd></div>{selected.width && selected.height ? <div><dt>{selected.kind === "texture" ? "Original size" : "Image size"}</dt><dd>{selected.width.toLocaleString()} × {selected.height.toLocaleString()} px</dd></div> : null}<div><dt>License</dt><dd><a href={selected.licenseUrl} target="_blank" rel="noreferrer">{selected.licenseId ?? "CC0-1.0"} <ArrowUpRight size={13}/></a></dd></div></dl>
            <p className="license-explanation">{selected.attributionRequired ? "Free for personal and commercial projects. Credit the artist when using this asset." : "Free for personal and commercial projects. No attribution required."}{selected.attributionRequired && <span className="attribution-text">{selected.attribution}</span>}</p>
            <div className="asset-tags">{selected.tags.slice(0, 10).map((tag) => <button key={tag} onClick={() => { setSelected(null); setQuery(tag); }}>{tag}</button>)}</div>
            {selected.kind === "model" && !selected.isPack && <label className="model-format-label">Model format<NativeSelect value={modelFormat} aria-label="Model download format" onChange={(event) => { fileRequest.current += 1; setModelFormat(event.target.value); setTextureFiles(null); setFilesError(""); setFilesBusy(false); }}>{(selected.modelFormats ?? ["gltf", "blend", "fbx", "usd"]).map((format) => <NativeSelectOption key={format} value={format}>{format === "blend" ? "Blender" : format.toUpperCase()}</NativeSelectOption>)}</NativeSelect></label>}
            <div className="detail-actions">{selected.kind === "texture" || selected.kind === "model" ? <button className="primary-link" onClick={() => void resolveFiles()} disabled={filesBusy}>{filesBusy ? "Finding original files…" : selected.kind === "model" ? "Get model files" : "Get original files"}{filesBusy ? <LoaderCircle className="spin" size={18}/> : <ArrowDown size={18}/>}</button> : <a className="primary-link" href={selected.downloadUrl ?? selected.imageUrl} target="_blank" rel="noreferrer">{selected.isPack ? "Download asset pack" : `Open original ${selected.format}`}<ArrowUpRight size={18}/></a>}<a className="secondary-link" href={selected.sourceUrl} target="_blank" rel="noreferrer">Visit the source<ArrowUpRight size={16}/></a><button className="copy-button" onClick={() => void copyUrl()}>{copied ? <Check size={16}/> : <Copy size={16}/>} {copied ? "Image URL copied" : selected.kind === "model" || selected.isPack ? "Copy preview URL" : "Copy image URL"}</button>{copyError && <p role="status">{copyError}</p>}</div>
            {filesError && <p className="source-note" role="alert">{filesError}</p>}
            {textureFiles && <div className="texture-file-list" aria-label="Original asset downloads">{textureFiles.length ? textureFiles.map((file) => <a key={file.path ?? file.url} href={file.url} target="_blank" rel="noreferrer"><span>{file.path ?? file.role.replaceAll("_", " ")}<small>{file.format.toUpperCase()} · {file.resolution}{file.bytes ? ` · ${(file.bytes / 1048576).toFixed(1)} MB` : ""}</small></span><ArrowUpRight size={16}/></a>) : <p>Visit the source for available downloads.</p>}</div>}
            <p className="source-note">{selected.kind === "model" ? selected.isPack ? "This preview represents a complete 3D asset pack. Download and extract the original ZIP to access the models." : "Download the model and all listed resources, keeping their relative paths. glTF needs its .bin and texture files. The source can bundle them as a ZIP. 1k describes texture resolution, not mesh detail." : selected.kind === "texture" ? "Preview images may show a rendered material, photograph, or texture pack. Original files come from the source; photographic textures may need tiling." : selected.isPack ? "This preview represents a complete asset pack. The original ZIP contains the creator’s game assets." : "Original files may contain an icon, a single sprite, animation frames, a tileset, or a background."}</p>
          </>}
        </SheetContent>
      </Sheet>

      <Dialog open={about} onOpenChange={setAbout}><DialogContent className="about-dialog"><span className="eyebrow">THE OPEN ASSET CANVAS</span><DialogTitle className="about-title">Small pixels.<br/>Endless possibilities.</DialogTitle><DialogDescription className="about-description">Royalty-free sprites, textures, and 3D models for whatever you’re making.</DialogDescription><div className="about-body"><p>Start typing anywhere. Search uses related terms and typo correction; the closest matches move to the top left. Press Escape to clear your search.</p><p>Images load directly from their original hosts. CC0 assets need no attribution; CC BY assets require credit to their creators. Each asset includes its source, exact license, and any credit text.</p><div className="source-links"><a href="https://github.com/sparklinlabs/superpowers-asset-packs" target="_blank" rel="noreferrer"><span>Superpowers asset packs<small>Pixel-boy & Sparklin Labs · CC0</small></span><ArrowUpRight size={18}/></a><a href="https://polyhaven.com" target="_blank" rel="noreferrer"><span>Poly Haven<small>PBR textures & 3D models · CC0</small></span><ArrowUpRight size={18}/></a><a href="https://game-icons.net" target="_blank" rel="noreferrer"><span>Game-icons.net<small>Individual artists credited per icon · CC BY 3.0 / CC0</small></span><ArrowUpRight size={18}/></a><a href="https://ambientcg.com" target="_blank" rel="noreferrer"><span>ambientCG<small>Lennart Demes · CC0</small></span><ArrowUpRight size={18}/></a><a href="https://texture.ninja" target="_blank" rel="noreferrer"><span>Texture Ninja<small>Joost Vanhoutte · CC0</small></span><ArrowUpRight size={18}/></a><a href="https://kenney.nl/assets" target="_blank" rel="noreferrer"><span>Kenney<small>Game-ready sprite, texture & 3D packs · CC0</small></span><ArrowUpRight size={18}/></a><a href="/agents"><span>Agent skill & API<small>Find textures, models, and original files</small></span><ArrowUpRight size={18}/></a></div><p className="about-footnote">This is a curated catalog. After the last asset, the canvas loops. Original hosts control image availability.</p></div></DialogContent></Dialog>
    </main>
  );
}
