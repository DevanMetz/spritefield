CREATE TABLE `assets` (
	`id` integer PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`tags` text NOT NULL,
	`pack` text NOT NULL,
	`creator` text NOT NULL,
	`kind` text NOT NULL,
	`payload` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_assets_slug` ON `assets` (`slug`);--> statement-breakpoint
CREATE INDEX `idx_assets_kind_id` ON `assets` (`kind`,`id`);--> statement-breakpoint
CREATE TABLE `catalog_state` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
