export type Asset = {
  id: number;
  slug: string;
  title: string;
  kind: "sprite" | "texture";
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
};

export type CatalogPage = {
  assets: Asset[];
  total: number;
  matches: number;
  nextCursor: string | null;
  revision: string;
};
