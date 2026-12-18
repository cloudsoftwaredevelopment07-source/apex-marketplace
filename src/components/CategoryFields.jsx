import { CATEGORIES } from "../constants";

export function CategorySelect({ value, onChange, id }) {
  return (
    <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
      {CATEGORIES.map((category) => (
        <option key={category.value} value={category.value}>{category.label}</option>
      ))}
    </select>
  );
}

export function CategoryFilter({ value, onChange }) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)} aria-label="Categoría">
      <option value="">Todas las categorías</option>
      {CATEGORIES.map((category) => (
        <option key={category.value} value={category.value}>{category.label}</option>
      ))}
    </select>
  );
}
