export const CATEGORIES = [
  { value: "ropa", label: "Ropa" },
  { value: "calzado", label: "Calzado" },
  { value: "accesorios", label: "Accesorios" },
  { value: "electronica", label: "Electrónica" },
  { value: "hogar", label: "Hogar" },
  { value: "otros", label: "Otros" },
];

export const COMMISSION_RATE = 0.15;
export const CART_KEY = "apex_cart";
export const MAX_MEDIA = 10;

export function money(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

export function categoryLabel(value) {
  return CATEGORIES.find((c) => c.value === value)?.label || value || "—";
}
