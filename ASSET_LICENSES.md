# Indexed asset licenses

Spritefield indexes third-party URLs and metadata. It does not bundle the referenced artwork or claim ownership of it. The repository's MIT license applies to Spritefield software; the assets and provider metadata retain their original terms.

| Source | Records | License | Evidence |
| --- | ---: | --- | --- |
| Superpowers / Pixel-boy / Sparklin Labs | 1,248 | CC0 1.0 | [Pinned license](https://github.com/sparklinlabs/superpowers-asset-packs/blob/e8674a03ab4456802f71f848c4df79eccca23f7a/LICENSE.txt) |
| Poly Haven | 1,380 (859 textures, 521 models) | CC0 1.0 | [License](https://polyhaven.com/license) · [API terms](https://polyhaven.com/our-api) |
| Game-icons.net | 4,178 | 4,055 CC BY 3.0; 123 CC0 1.0 | [Pinned license](https://github.com/game-icons/icons/blob/82d948812bfe3f269ef8f731dcdb07b08160edc4/license.txt) |
| ambientCG | 2,007 | CC0 1.0 | [License](https://docs.ambientcg.com/license/) |
| Texture Ninja / Joost Vanhoutte | 3,714 | CC0 1.0 | [Creator's source](https://joost.gumroad.com/l/1032) · [CC0 terms](https://creativecommons.org/publicdomain/zero/1.0/) |
| Kenney | 203 packs (50 models, 144 sprite/UI, 9 texture) | CC0 1.0 | [License FAQ](https://kenney.nl/support) · [Original assets](https://kenney.nl/assets) |
| Horrd | 3 model packs | CC0 1.0 | [Creator license](https://horrd.com/about/) · [Archive manifest](https://horrd.com/packs/packs.json) |

Counts include the September 11, 2026 snapshot plus three AI-assisted Horrd packs reviewed on December 23, 2026. A pack counts as one entry, not its advertised number of members. See [data/sources.json](data/sources.json) for provenance and verification details.

Every record in [data/catalog.json](data/catalog.json) carries its own creator, source URL, license URL, `licenseId`, and `attributionRequired`. CC BY records also contain attribution text. Preserve that attribution when reusing the artwork, link to the license, and identify modifications as required by the source terms. The API includes this information with each result.

Original-host availability can change. A material preview is not necessarily a texture map; use the original-file endpoint or the provider's page to obtain usable files. Hosting a search index does not change the license or the provider's API and download terms.
