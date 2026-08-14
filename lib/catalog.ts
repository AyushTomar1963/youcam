export type CatalogItem = {
  id: string;
  name: string;
  price: string;
  /** Matches YouCam cloth-v3 garment_category enum — API only */
  category: "upper_body" | "full_body" | "lower_body" | "auto" | "shoes";
  /** User-facing category label (not sent to YouCam) */
  displayCategory: "Shirt" | "Outfit" | "Jacket";
  undertone: "cool" | "warm" | "neutral";
  colorHex: string;
  /** Flat-lay preview under /public/catalog */
  imagePath: string;
  /**
   * Public HTTPS garment URL for YouCam ref_file_url.
   * Every SKU must have a unique garmentImageUrl.
   */
  garmentImageUrl: string;
  blurb: string;
  demoTier: "featured" | "browse";
};

/**
 * Perfect Corp playground samples — one SKU per distinct URL.
 */
const SAMPLE_UPPER =
  "https://plugins-media.makeupar.com/strapi/assets/clothes_03_cccd5d4803.jpeg";
const SAMPLE_FULL =
  "https://plugins-media.makeupar.com/strapi/assets/clothes_reference_full_body_01_5a000d999f.png";

export const CATALOG: CatalogItem[] = [
  {
    id: "demo-upper",
    name: "Everyday Shirt",
    price: "$58",
    category: "upper_body",
    displayCategory: "Shirt",
    undertone: "neutral",
    colorHex: "#6B8CAE",
    imagePath: "/catalog/slate-knit.svg",
    garmentImageUrl: SAMPLE_UPPER,
    blurb: "Upper try-on — cleanest cloth-v3 demo look.",
    demoTier: "featured",
  },
  {
    id: "demo-full",
    name: "Full Outfit",
    price: "$128",
    category: "full_body",
    displayCategory: "Outfit",
    undertone: "warm",
    colorHex: "#C4A06A",
    imagePath: "/catalog/camel-blazer.svg",
    garmentImageUrl: SAMPLE_FULL,
    blurb: "Full-body try-on — distinct garment from the shirt.",
    demoTier: "browse",
  },
];

export function getCatalogItem(id: string): CatalogItem | undefined {
  return CATALOG.find((item) => item.id === id);
}

export function getCatalogByIds(ids: string[]): CatalogItem[] {
  return ids
    .map((id) => getCatalogItem(id))
    .filter((item): item is CatalogItem => Boolean(item));
}
