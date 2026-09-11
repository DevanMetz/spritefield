export type SearchCursor = { phase: "match" | "rest"; id: number; rank: number; query: string; kind: string };

export function toFtsQuery(query: string): string {
  const tokens = query.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu)?.slice(0, 40) ?? [];
  return [...new Set(tokens)].map((token) => `"${token}"*`).join(" OR ");
}

export function encodeCursor(cursor: SearchCursor): string {
  return btoa(encodeURIComponent(JSON.stringify(cursor)));
}

export function decodeCursor(value: string | null, query: string, kind: string): SearchCursor | null {
  if (!value) return null;
  if (value.length > 3000) throw new Error("Invalid cursor");
  const cursor = JSON.parse(decodeURIComponent(atob(value))) as SearchCursor;
  if (!["match", "rest"].includes(cursor.phase) || !Number.isSafeInteger(cursor.id) || cursor.id < 0 || !Number.isFinite(cursor.rank) || cursor.query !== query || cursor.kind !== kind) {
    throw new Error("Invalid cursor");
  }
  return cursor;
}
