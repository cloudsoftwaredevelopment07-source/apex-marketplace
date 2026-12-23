export const CATEGORIES = [
  { value: "ropa", label: "Ropa" },
  { value: "calzado", label: "Calzado" },
  { value: "accesorios", label: "Accesorios" },
  { value: "electronica", label: "Electrónica" },
  { value: "hogar", label: "Hogar" },
  { value: "otros", label: "Otros" },
];

export const CART_KEY = "apex_cart";
export const MAX_PHOTOS = 6;
export const MAX_VIDEO_SECONDS = 30;
export const MIN_VIDEO_SECONDS = 1;

export function money(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

export function formatCents(cents) {
  const amount = Number(cents || 0);
  const sign = amount < 0 ? "-" : "";
  const absolute = Math.abs(amount);
  const dollars = Math.trunc(absolute / 100);
  const remainder = String(absolute % 100).padStart(2, "0");
  return `${sign}$${dollars}.${remainder}`;
}

export function categoryLabel(value) {
  return CATEGORIES.find((c) => c.value === value)?.label || value || "—";
}
