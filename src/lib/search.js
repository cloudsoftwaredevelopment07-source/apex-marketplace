export function foldText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

function levenshtein(left, right) {
  if (left === right) return 0;
  if (!left.length) return right.length;
  if (!right.length) return left.length;
  const prev = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let diagonal = prev[0];
    prev[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const nextDiagonal = prev[j];
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diagonal + cost);
      diagonal = nextDiagonal;
    }
  }
  return prev[right.length];
}

function tokenMatches(haystack, words, token) {
  if (haystack.includes(token)) return true;
  const limit = token.length <= 4 ? 1 : 2;
  return words.some((word) => (
    Math.abs(word.length - token.length) <= limit && levenshtein(word, token) <= limit
  ));
}

export function productMatchesQuery(product, query) {
  const tokens = foldText(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const haystack = foldText(`${product.title || ""} ${product.description || ""} ${product.category || ""}`);
  const words = haystack.split(/[^a-z0-9]+/).filter(Boolean);
  return tokens.every((token) => tokenMatches(haystack, words, token));
}

export function sortProducts(products, sort) {
  const rows = [...products];
  if (sort === "price-asc") rows.sort((a, b) => Number(a.price) - Number(b.price));
  else if (sort === "price-desc") rows.sort((a, b) => Number(b.price) - Number(a.price));
  else rows.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
  return rows;
}
