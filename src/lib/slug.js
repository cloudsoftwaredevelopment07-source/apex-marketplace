import { foldText } from "./search";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isProductId(value) {
  return UUID.test(value || "");
}

export function productSlug(product) {
  if (product?.slug) return product.slug;
  const base = foldText(product?.title)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "producto";
  const suffix = String(product?.id || "").slice(0, 8);
  return suffix ? `${base}-${suffix}` : base;
}

export function productPath(product) {
  return `/p/${productSlug(product)}`;
}
