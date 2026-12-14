export default function matchesProductSearch(product, query, brandName) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;

  return (
    product.name.toLowerCase().includes(normalizedQuery) ||
    brandName.toLowerCase().includes(normalizedQuery)
  );
}
