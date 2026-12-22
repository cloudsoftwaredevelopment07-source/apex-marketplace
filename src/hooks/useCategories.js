import { useEffect, useState } from "react";
import { CATEGORIES } from "../constants";
import { listCategories } from "../lib/api";

const FALLBACK = CATEGORIES.map((category) => ({
  id: null,
  value: category.value,
  label: category.label,
}));

export function useCategories() {
  const [categories, setCategories] = useState(FALLBACK);

  useEffect(() => {
    let active = true;
    listCategories()
      .then((rows) => {
        if (active && rows.length) setCategories(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return categories;
}
