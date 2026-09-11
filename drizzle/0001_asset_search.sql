CREATE VIRTUAL TABLE assets_fts USING fts5(name, tags, pack, creator, content='assets', content_rowid='id', tokenize='porter unicode61');
--> statement-breakpoint
CREATE TRIGGER assets_search_insert AFTER INSERT ON assets BEGIN
  INSERT INTO assets_fts(rowid, name, tags, pack, creator) VALUES (new.id, new.name, new.tags, new.pack, new.creator);
END;
--> statement-breakpoint
CREATE TRIGGER assets_search_delete AFTER DELETE ON assets BEGIN
  INSERT INTO assets_fts(assets_fts, rowid, name, tags, pack, creator) VALUES ('delete', old.id, old.name, old.tags, old.pack, old.creator);
END;
--> statement-breakpoint
CREATE TRIGGER assets_search_update AFTER UPDATE ON assets BEGIN
  INSERT INTO assets_fts(assets_fts, rowid, name, tags, pack, creator) VALUES ('delete', old.id, old.name, old.tags, old.pack, old.creator);
  INSERT INTO assets_fts(rowid, name, tags, pack, creator) VALUES (new.id, new.name, new.tags, new.pack, new.creator);
END;
