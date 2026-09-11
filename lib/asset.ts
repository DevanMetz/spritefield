export type Asset = {
  id: number;
  slug: string;
  title: string;
  kind: "sprite" | "texture" | "model";
  imageUrl: string;
  sourceUrl: string;
  licenseUrl: string;
  creator: string;
  provider: string;
  pack: string;
  tags: string[];
  width?: number;
  height?: number;
  format: string;
  licenseId?: string;
  attributionRequired?: boolean;
  attribution?: string;
  downloadUrl?: string;
  providerAssetId?: string;
  modelFormats?: string[];
  polycount?: number;
  isPack?: boolean;
  assetCount?: number;
};

export type CatalogPage = {
  assets: Asset[];
  total: number;
  matches: number;
  nextCursor: string | null;
  revision: string;
  search: { mode: "ranked" | "discovery"; relatedTerms: string[] };
};
