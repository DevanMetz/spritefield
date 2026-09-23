# Contributing to Spritefield

Spritefield combines a searchable asset catalog, a browser UI, and APIs for retrieving assets from their original providers. Focused code, documentation, accessibility, and catalog improvements are welcome.

## Run locally

Use Node.js 22.13 or newer. Follow the [local setup instructions](README.md#run-locally), including the D1 migrations for a fresh checkout. Before sending a pull request, run:

```sh
npm run typecheck
npm run build
```

Run `npm run lint` when changing application code. Include a screenshot for visible UI changes and describe how you checked API behavior when changing an endpoint.

## Catalog and licensing

For catalog additions, provide original HTTPS URLs, creator and source information, explicit license evidence, and the required attribution. Check [ASSET_LICENSES.md](ASSET_LICENSES.md) before changing records. Do not count alternate resolutions or duplicate previews as new assets, and do not add assets with unclear reuse rights. The MIT code license does not apply to the indexed artwork.

Keep pull requests focused and explain the user-facing change and checks run. Do not commit downloaded artwork, credentials, local database files, or generated builds.
