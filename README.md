# Spritefield

An endless, searchable canvas of royalty-free game sprites, icons, textures, and 3D models. Type anywhere to move the closest matches to the top left, or filter by asset type. Previews load directly from their original hosts.

[Live site](https://spritefield-metzd.devanmetz.chatgpt.site) · [API guide](https://spritefield-metzd.devanmetz.chatgpt.site/agents) · [OpenAPI](https://spritefield-metzd.devanmetz.chatgpt.site/openapi.json) · [Agent skill](public/skills/spritefield-textures/SKILL.md)

## What is included

- 12,730 catalog entries: 5,570 sprite/icon entries, 6,589 texture entries, and 571 model entries. This includes 203 complete packs, each indexed once.
- 521 individual Poly Haven models and 50 Kenney model packs, with original previews and downloads.
- Sources: Superpowers, Game-icons.net, Poly Haven, ambientCG, Texture Ninja, and Kenney.
- Weighted SQLite FTS5 search, related terms, typo tolerance, and clearly labeled discovery fallback.
- A virtualized grid, lazy image loading, cursor pagination, and continuous scrolling. Once the catalog ends, the canvas loops through the collection again.
- A texture API that returns source/license information and resolves original images, archives, or individual PBR maps.
- A model API that returns glTF, Blender, FBX, or USD files and their companion resources, or complete pack archives.
- Five browser WebMCP tools: `search_assets`, `find_textures`, `get_texture_maps`, `find_models`, and `get_model_files`.

The catalog is a reviewed snapshot, not a claim to index every free asset online. Some records are sprite sheets or tilesets. Material previews are not necessarily usable texture maps; resolve original files before using them. Texture Ninja photographs are not guaranteed to tile seamlessly.

## Run locally

Use Node.js 22.13 or newer. Windows, macOS, and Linux are supported. No API key, paid search service, or remote database is needed for local development.

```sh
git clone https://github.com/DevanMetz/spritefield.git
cd spritefield
npm run install:ci
npm run build
```

On a fresh checkout, initialize the local database by applying these migrations in order, once:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_tricky_toxin.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_asset_search.sql
npm run dev
```

Open the URL printed by the development server, normally `http://localhost:5173`. The first catalog request seeds the bundled metadata into local D1. Later requests use the indexed database. Keep `.wrangler/state` between runs and apply only new migrations when the schema changes.

```sh
npm run typecheck
npm run build
```

`npm start` previews the compiled Cloudflare Worker. All generated output, database state, local credentials, and work files are ignored by Git.

## Asset APIs and agent skill

```sh
curl "https://spritefield-metzd.devanmetz.chatgpt.site/api/textures?q=weathered%20wood&limit=5"
curl "https://spritefield-metzd.devanmetz.chatgpt.site/api/textures/polyhaven-wooden_floor_02?resolution=1k&format=jpg"
curl "https://spritefield-metzd.devanmetz.chatgpt.site/api/models?q=wooden%20chair&limit=5"
curl "https://spritefield-metzd.devanmetz.chatgpt.site/api/models/polyhaven-model-armchair_01?resolution=1k&format=gltf"
```

The hosted site and API are public and have no application API key. Hosting protections can still challenge automated requests; use the browser WebMCP tools if that occurs. A self-hosted copy can have a different access policy.

Search returns exact IDs to pass to the detail endpoint. Follow `nextCursor` using the same query. `search.mode: discovery` means browsing suggestions, not literal matches. Original maps include their actual format, size, resolution, and map role; other providers return original images or archives. See [the full schema](public/openapi.json) for limits and errors.

For models, download the main file and every companion resource, preserving the returned relative `path`. glTF generally needs its .bin and texture files. Model resolution selects texture size, not mesh complexity. Kenney entries are complete ZIP packs; `isPack` distinguishes these from individual models, and `assetCount` preserves the creator's advertised count. Internal archive formats have not been independently verified.

To install the skill, put [SKILL.md](public/skills/spritefield-textures/SKILL.md) in a `spritefield-textures` folder in your agent's skills directory. In Codex, invoke `$spritefield-textures` and describe the texture you need.

## Architecture and catalog updates

The app uses React, TypeScript, Vinext/Vite, Tailwind CSS, and a Cloudflare Worker with D1. Metadata lives in [data/catalog.json](data/catalog.json); images stay on the providers' servers. SQL migrations live in [drizzle/](drizzle/). [lib/catalog.ts](lib/catalog.ts) seeds and searches the database; [lib/texture-api.ts](lib/texture-api.ts) resolves original texture files.

Run `npm run catalog:refresh` to refresh Poly Haven metadata while preserving the other reviewed provider snapshots. It requires network access and changes the catalog revision. Review the resulting catalog before committing it. The other providers are currently pinned snapshots; their provenance and verification notes are in [data/sources.json](data/sources.json). There is no background crawler.

Run `npm run catalog:refresh-models` to refresh Poly Haven models. It checks each original file manifest and preview before updating the catalog, preserving all other entries. If verification fails, it leaves the catalog unchanged and writes details to ignored `work/` files.

Run `npm run api:generate` after changing the schema generator in [scripts/write-openapi.mjs](scripts/write-openapi.mjs). Schema changes require a new migration via `npm run db:generate`; do not edit migrations already applied to a database.

## Hosting

Production runs on Sites. `.openai/hosting.json` contains the existing Spritefield project ID and the logical `DB` binding; it contains no credentials. For an independent Sites deployment, register your own Site and replace that project ID, retaining the database binding. Local builds do not deploy or modify the production database.

The build emits a Cloudflare Worker in `dist/server/index.js` plus browser assets. Sites applies the bundled D1 migrations when publishing. GitHub Actions checks types and builds each push and pull request; GitHub pushes do not automatically deploy the site.

## Licenses and attribution

Spritefield code is available under the [MIT License](LICENSE). Third-party software notices are preserved in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

**The code license does not relicense indexed artwork or third-party metadata.** Each asset retains its original license and creator credit. This snapshot has 8,675 CC0 records and 4,055 CC BY 3.0 records. CC BY assets require attribution. The API and asset details carry the license, source URL, creator, and attribution text where required. See [ASSET_LICENSES.md](ASSET_LICENSES.md).

## Contributing

Open an issue or pull request with a concrete change. Run the type check and production build before submitting. For catalog additions, include original HTTPS URLs, creator and source information, explicit license evidence, and appropriate attribution. Avoid duplicate previews, alternate resolutions counted as new assets, and assets with unclear reuse rights. Do not commit credentials, downloaded artwork, or local database files.
