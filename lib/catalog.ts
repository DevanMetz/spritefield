import { env } from "cloudflare:workers";
import catalog from "@/data/catalog.json";
import type { Asset, CatalogPage } from "./asset";
import { decodeCursor, encodeCursor, toFtsQuery } from "./search";
import { createVocabulary, resolveSearch } from "./search-terms";

let initialized: Promise<void> | undefined;
const vocabulary = createVocabulary(catalog.assets as Asset[]);

function database(): D1Database {
  const binding = (env as unknown as { DB?: D1Database }).DB;
  if (!binding) throw new Error("Catalog database is unavailable");
  return binding;
}

async function seedCatalog(db: D1Database): Promise<void> {
  const existing = await db.prepare("SELECT value FROM catalog_state WHERE key = 'revision'").first<{ value: string }>();
  if (existing?.value === catalog.revision) return;
  // Only trusted, bundled metadata is seeded. Schema changes live in migrations.
  const rows = catalog.assets as Asset[];
  for (let offset = 0; offset < rows.length; offset += 500) {
    // One JSON-bound statement per chunk avoids thousands of D1 subrequests.
    await db.prepare(`INSERT INTO assets (id, slug, name, tags, pack, creator, kind, payload)
      SELECT json_extract(asset.value, '$.id'), json_extract(asset.value, '$.slug'),
      json_extract(asset.value, '$.title'), (SELECT group_concat(tag.value, ' ') FROM json_each(asset.value, '$.tags') tag),
      json_extract(asset.value, '$.pack'), json_extract(asset.value, '$.creator'),
      json_extract(asset.value, '$.kind'), asset.value FROM json_each(?) asset WHERE 1
      ON CONFLICT(id) DO UPDATE SET slug=excluded.slug, name=excluded.name, tags=excluded.tags,
      pack=excluded.pack, creator=excluded.creator, kind=excluded.kind, payload=excluded.payload`)
      .bind(JSON.stringify(rows.slice(offset, offset + 500))).run();
  }
  await db.prepare("DELETE FROM assets WHERE id NOT IN (SELECT value FROM json_each(?))").bind(JSON.stringify(rows.map((asset) => asset.id))).run();
  await db.prepare("PRAGMA optimize").run();
  await db.prepare("INSERT INTO catalog_state (key, value) VALUES ('revision', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(catalog.revision).run();
}

export async function searchCatalog(query: string, kind: string, cursorValue: string | null, options: { limit?: number; matchingOnly?: boolean } = {}): Promise<CatalogPage> {
  const db = database();
  initialized ??= seedCatalog(db).catch((error) => { initialized = undefined; throw error; });
  await initialized;
  const search = resolveSearch(query, vocabulary);
  const expression = toFtsQuery(search.expanded);
  const directExpression = toFtsQuery(search.direct);
  const cursorKind = options.matchingOnly ? `${kind}:matches` : kind;
  const cursor = decodeCursor(cursorValue, query, cursorKind);
  const filter = kind === "all" ? "" : " AND a.kind = ?";
  const filterArgs = kind === "all" ? [] : [kind];
  const count = await db.prepare(`SELECT count(*) AS total FROM assets a WHERE 1=1${filter}`).bind(...filterArgs).first<{ total: number }>();
  const matchCount = expression ? await db.prepare(`SELECT count(*) AS total FROM assets_fts JOIN assets a ON a.id=assets_fts.rowid WHERE assets_fts MATCH ?${filter}`).bind(expression, ...filterArgs).first<{ total: number }>() : null;
  const limit = options.limit ?? 96;
  type Row = { id: number; payload: string; score?: number; phase: "match" | "rest" };
  const rows: Row[] = [];
  if (expression && cursor?.phase !== "rest") {
    const ranked = await db.prepare(`WITH direct_matches AS MATERIALIZED (SELECT rowid FROM assets_fts WHERE assets_fts MATCH ?), full_matches AS MATERIALIZED (SELECT rowid FROM assets_fts WHERE assets_fts MATCH ?), ranked AS MATERIALIZED (SELECT a.id, a.payload, bm25(assets_fts, 12.0, 4.0, 2.0, 1.0) + CASE WHEN lower(a.name) = ? THEN -4000 WHEN (' ' || lower(a.name) || ' ') LIKE ? THEN -3000 WHEN a.id IN (SELECT rowid FROM full_matches) THEN -2000 WHEN a.id IN (SELECT rowid FROM direct_matches) THEN -1000 ELSE 0 END AS score FROM assets_fts JOIN assets a ON a.id=assets_fts.rowid WHERE assets_fts MATCH ?${filter}) SELECT id, payload, score FROM ranked ${cursor ? "WHERE (score > ? OR (score = ? AND id > ?))" : ""} ORDER BY score ASC, id ASC LIMIT ?`).bind(directExpression, directExpression.replaceAll(" OR ", " AND "), search.direct, `% ${search.direct} %`, expression, ...filterArgs, ...(cursor ? [cursor.rank, cursor.rank, cursor.id] : []), limit + 1).all<Row>();
    rows.push(...ranked.results.map((row) => ({ ...row, phase: "match" as const })));
  }
  if (rows.length <= limit && !(options.matchingOnly && (matchCount?.total ?? 0) > 0)) {
    const rest = await db.prepare(`SELECT a.id, a.payload FROM assets a WHERE a.id > ?${filter} ${expression ? "AND a.id NOT IN (SELECT rowid FROM assets_fts WHERE assets_fts MATCH ?)" : ""} ORDER BY a.id ASC LIMIT ?`).bind(cursor?.phase === "rest" ? cursor.id : 0, ...filterArgs, ...(expression ? [expression] : []), limit + 1 - rows.length).all<Row>();
    rows.push(...rest.results.map((row) => ({ ...row, phase: "rest" as const })));
  }
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    assets: page.map((row) => JSON.parse(row.payload) as Asset),
    total: count?.total ?? 0,
    matches: matchCount?.total ?? 0,
    nextCursor: hasMore && last ? encodeCursor({ phase: last.phase, rank: last.score ?? 0, id: last.id, query, kind: cursorKind }) : null,
    revision: catalog.revision,
    search: { mode: query && !(matchCount?.total) ? "discovery" : "ranked", relatedTerms: search.relatedTerms },
  };
}

export async function getTextureAsset(id: string): Promise<Asset | null> {
  return getAsset(id, "texture");
}

export async function getAsset(id: string, kind: Asset["kind"]): Promise<Asset | null> {
  const db = database();
  initialized ??= seedCatalog(db).catch((error) => { initialized = undefined; throw error; });
  await initialized;
  const row = await db.prepare("SELECT payload FROM assets WHERE slug = ? AND kind = ?").bind(id, kind).first<{ payload: string }>();
  return row ? JSON.parse(row.payload) as Asset : null;
}
