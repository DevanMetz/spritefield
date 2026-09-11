"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, Check, Copy, Info, LoaderCircle, Search, X, ImageOff, MoveUpRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { Asset, CatalogPage } from "@/lib/asset";

function AssetImage({ asset, large = false }: { asset: Asset; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  return failed ? <span className="image-unavailable"><ImageOff size={22} /><span>Source unavailable</span></span> : (
    // Source images go straight from the original host to the browser.
    // eslint-disable-next-line @next/next/no-img-element
    <img className={`${asset.kind === "sprite" ? "pixel-image" : "texture-image"} ${large ? "large-image" : ""}`} src={asset.imageUrl} alt={large ? asset.title : ""} loading="lazy" decoding="async" onError={() => setFailed(true)} />
  );
}

export default function Spritefield() {
  const [query, setQuery] = useState("");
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
  const [viewport, setViewport] = useState({ width: 1200, height: 900, scroll: 0 });
  const [virtualCount, setVirtualCount] = useState(0);
  const [baseIndex, setBaseIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const busy = useRef(false);
  const previousFocus = useRef<HTMLElement | null>(null);
  const currentView = useRef({ query: activeQuery, assets, matches, total, loading, error });
  useEffect(() => { currentView.current = { query: activeQuery, assets, matches, total, loading, error }; }, [activeQuery, assets, matches, total, loading, error]);

  useEffect(() => {
    type WebTool = { name: string; title: string; description: string; inputSchema: object; annotations: { readOnlyHint: boolean; untrustedContentHint: boolean }; execute: (input: unknown) => Promise<unknown> };
    const context = (document as Document & { modelContext?: { registerTool: (tool: WebTool, options: { signal: AbortSignal }) => void | Promise<void> } }).modelContext;
    if (!context?.registerTool) return;
    const lifecycle = new AbortController();
    try {
      void Promise.resolve(context.registerTool({
        name: "search_assets", title: "Search the asset canvas",
        description: "Search CC0 game sprites and textures, move matching assets to the start of the visible canvas, and return the closest results with their source and license links. An empty query resets the canvas.",
        inputSchema: { type: "object", properties: { query: { type: "string", maxLength: 120 } }, required: ["query"], additionalProperties: false },
        annotations: { readOnlyHint: false, untrustedContentHint: true },
        async execute(value) {
          if (!value || typeof value !== "object" || !("query" in value) || typeof value.query !== "string" || value.query.length > 120 || Object.keys(value).some((key) => key !== "query")) throw new Error("Provide a query string of at most 120 characters.");
          const q = value.query.trim();
          setSelected(null); setAbout(false); setQuery(q);
          window.scrollTo({ top: 0, behavior: "instant" });
          const deadline = Date.now() + 15000;
          while (!lifecycle.signal.aborted && Date.now() < deadline) {
            await new Promise((resolve) => setTimeout(resolve, 80));
            const view = currentView.current;
            if (view.query !== q || view.loading) continue;
            if (view.error) throw new Error(view.error);
            return { query: q, matches: view.matches, total: view.total, results: view.assets.slice(0, q ? Math.min(24, view.matches) : 24).map((asset) => ({ title: asset.title, creator: asset.creator, imageUrl: asset.imageUrl, sourceUrl: asset.sourceUrl, licenseUrl: asset.licenseUrl })) };
          }
          throw new Error("Search did not complete. Please try again.");
        },
      }, { signal: lifecycle.signal })).catch((error) => console.warn("Asset search tool unavailable", error));
    } catch (error) { console.warn("Asset search tool unavailable", error); }
    return () => lifecycle.abort();
  }, []);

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
      const params = new URLSearchParams({ q });
      if (pageCursor) params.set("cursor", pageCursor);
      const response = await fetch(`/api/assets?${params}`, { signal: controller.signal });
      if (!response.ok) throw new Error("The catalog couldn’t load. Your search is still here.");
      const data = await response.json() as CatalogPage;
      if (generation.current !== currentGeneration) return;
      setAssets((previous) => replace ? data.assets : [...previous, ...data.assets]);
      setTotal(data.total);
      setMatches(data.matches);
      setCursor(data.nextCursor);
      setLoaded(true);
      if (replace) { setVirtualCount(data.assets.length); setBaseIndex(0); }
    } catch (e) {
      if (!controller.signal.aborted && generation.current === currentGeneration) setError(e instanceof Error ? e.message : "The catalog couldn’t load.");
    } finally {
      if (generation.current === currentGeneration) { busy.current = false; setLoading(false); }
    }
  }, []);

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
    if (!loaded || loading || error || query.trim() !== activeQuery) return;
    if (end >= assets.length - columns * 3 && cursor) void loadPage(activeQuery, cursor, false, generation.current);
    if (!cursor && assets.length && end >= count - columns * 4) setVirtualCount(count + columns * 24);
    // Rebase the scroll surface before browser layout limits, retaining the same sequence.
    if (!cursor && assets.length && viewport.scroll > 600_000) {
      const skippedRows = Math.floor(400_000 / rowHeight);
      setBaseIndex((index) => index + skippedRows * columns);
      setVirtualCount((value) => Math.max(assets.length, value - skippedRows * columns));
      window.scrollTo({ top: viewport.scroll - skippedRows * rowHeight, behavior: "instant" });
    }
  }, [loaded, loading, error, query, activeQuery, end, assets.length, columns, cursor, count, loadPage, viewport.scroll, rowHeight]);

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
    previousFocus.current = document.activeElement as HTMLElement;
    setSelected(asset); setCopied(false); setCopyError("");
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
          <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} maxLength={120} type="search" autoComplete="off" spellCheck={false} placeholder="Just start typing. Find your next world." aria-label="Search game sprites and textures" />
          {query ? <button className="search-clear" aria-label="Clear search" onClick={() => { setQuery(""); input.current?.focus(); }}><X size={17}/></button> : <kbd aria-hidden="true">/</kbd>}
        </div>
        <div className="header-right"><span className="license-pill">CC0 <span>EVERYTHING</span></span><button className="icon-button" aria-label="About the catalog and licenses" onClick={() => setAbout(true)}><Info size={19}/></button></div>
      </header>

      <div className="canvas-caption">
        <div className="caption-title">{activeQuery ? <><span className="acid">{matches.toLocaleString()}</span> {matches === 1 ? "match" : "matches"} for <span className="query-label">“{activeQuery}”</span></> : <>A little bit of everything<span className="caption-separator">/</span><span>{total ? `${total.toLocaleString()} free assets` : "Opening the catalog"}</span></>}</div>
        <span className="caption-hint">{activeQuery ? "CLOSEST MATCHES FIRST" : "FIND SOMETHING. MAKE SOMETHING."}</span>
      </div>

      <div className="sr-only" role="status" aria-live="polite">{loaded ? `${total} assets. ${activeQuery ? `${matches} matches sorted first.` : "Type anywhere to search."}` : "Loading assets"}</div>
      {activeQuery && loaded && matches === 0 && <div className="no-matches">No matches yet. Try “forest”, “sword”, or “stone”. Keep exploring below.</div>}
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
                <span className="tile-type">{asset.kind === "texture" ? "MATERIAL" : "PNG"}</span>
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
        <div className="footer-right"><span className="provider-credit">Textures by <a href="https://polyhaven.com" target="_blank" rel="noreferrer">Poly Haven</a></span><span className="scroll-label">{loading && loaded ? <LoaderCircle size={14} className="spin"/> : <ArrowDown size={14}/>} KEEP EXPLORING</span></div>
      </footer>

      <Sheet open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <SheetContent className="asset-sheet" onCloseAutoFocus={(e) => { e.preventDefault(); if (previousFocus.current?.isConnected) previousFocus.current.focus(); else input.current?.focus(); }}>
          {selected && <>
            <span className="eyebrow">A PIECE OF YOUR NEXT GAME</span>
            <div className={`detail-preview ${selected.kind}`}><AssetImage key={selected.id} asset={selected} large/></div>
            <div className="detail-heading"><span className="asset-format">{selected.format}</span><span className="cc0-badge">CC0 1.0</span></div>
            <SheetTitle className="detail-title">{selected.title}</SheetTitle>
            <SheetDescription className="detail-description">{selected.pack}</SheetDescription>
            <dl className="asset-facts"><div><dt>Made by</dt><dd>{selected.creator}</dd></div><div><dt>Collection</dt><dd>{selected.provider}</dd></div>{selected.width && selected.height ? <div><dt>{selected.kind === "texture" ? "Maps up to" : "Image size"}</dt><dd>{selected.width.toLocaleString()} × {selected.height.toLocaleString()} px</dd></div> : null}<div><dt>License</dt><dd><a href={selected.licenseUrl} target="_blank" rel="noreferrer">CC0 · Public domain <ArrowUpRight size={13}/></a></dd></div></dl>
            <p className="license-explanation">Free for personal and commercial projects. No attribution required.</p>
            <div className="asset-tags">{selected.tags.slice(0, 10).map((tag) => <button key={tag} onClick={() => { setSelected(null); setQuery(tag); }}>{tag}</button>)}</div>
            <div className="detail-actions"><a className="primary-link" href={selected.sourceUrl} target="_blank" rel="noreferrer">{selected.kind === "texture" ? "Get texture maps" : "Get this asset"}<ArrowUpRight size={18}/></a><a className="secondary-link" href={selected.imageUrl} target="_blank" rel="noreferrer">{selected.kind === "texture" ? "Open material preview" : "Open original PNG"}<ArrowUpRight size={16}/></a><button className="copy-button" onClick={() => void copyUrl()}>{copied ? <Check size={16}/> : <Copy size={16}/>} {copied ? "Image URL copied" : "Copy image URL"}</button>{copyError && <p role="status">{copyError}</p>}</div>
            <p className="source-note">{selected.kind === "texture" ? "The canvas shows a material preview. Get the original texture maps from Poly Haven." : "Original PNGs may contain a single sprite, animation frames, a tileset, or a background."}</p>
          </>}
        </SheetContent>
      </Sheet>

      <Dialog open={about} onOpenChange={setAbout}><DialogContent className="about-dialog"><span className="eyebrow">THE OPEN ASSET CANVAS</span><DialogTitle className="about-title">Small pixels.<br/>Endless possibilities.</DialogTitle><DialogDescription className="about-description">A collection of {total ? total.toLocaleString() : "free"} game assets, ready for whatever you’re making.</DialogDescription><div className="about-body"><p>Start typing anywhere. The closest matches move to the top left; everything else stays in the canvas. Press Escape to clear your search.</p><p>Every indexed asset is released under CC0. Images load directly from their original hosts, and each asset links to its source and license.</p><div className="source-links"><a href="https://github.com/sparklinlabs/superpowers-asset-packs" target="_blank" rel="noreferrer"><span>Superpowers asset packs<small>Pixel-boy & Sparklin Labs</small></span><ArrowUpRight size={18}/></a><a href="https://polyhaven.com" target="_blank" rel="noreferrer"><span>Poly Haven<small>Community-made PBR textures</small></span><ArrowUpRight size={18}/></a></div><p className="about-footnote">This is a curated catalog, not every free asset on the internet. After the last asset, the canvas loops. Original hosts control image availability.</p></div></DialogContent></Dialog>
    </main>
  );
}
