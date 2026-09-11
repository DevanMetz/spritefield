import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const assets = sqliteTable("assets", {
  id: integer("id").primaryKey(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  tags: text("tags").notNull(),
  pack: text("pack").notNull(),
  creator: text("creator").notNull(),
  kind: text("kind", { enum: ["sprite", "texture"] }).notNull(),
  payload: text("payload").notNull(),
}, (table) => [
  uniqueIndex("idx_assets_slug").on(table.slug),
  index("idx_assets_kind_id").on(table.kind, table.id),
]);

export const catalogState = sqliteTable("catalog_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
