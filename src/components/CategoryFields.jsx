import { CATEGORIES } from "../constants";

function optionsFrom(categories) {
  if (categories?.length) return categories;
  return CATEGORIES.map((category) => ({ value: category.value, label: category.label }));
}

export function CategorySelect({ value, onChange, id, categories }) {
  return (
    <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
      {optionsFrom(categories).map((category) => (
        <option key={category.value} value={category.value}>{category.label}</option>
      ))}
    </select>
  );
}

export function CategoryFilter({ value, onChange, categories }) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)} aria-label="Categoría">
      <option value="">Todas las categorías</option>
      {optionsFrom(categories).map((category) => (
        <option key={category.value} value={category.value}>{category.label}</option>
      ))}
    </select>
  );
}
