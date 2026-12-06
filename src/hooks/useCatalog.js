import { useCallback, useMemo } from 'react';
import { useGetBrandsQuery, useGetProductsQuery } from '../services/productService';

const EMPTY = [];

export default function useCatalog() {
  const productsQuery = useGetProductsQuery();
  const brandsQuery = useGetBrandsQuery();
  const products = productsQuery.data ?? EMPTY;
  const brands = brandsQuery.data ?? EMPTY;
  const isError = productsQuery.isError || brandsQuery.isError;
  const isLoading = !isError && (!productsQuery.data || !brandsQuery.data);

  const refetch = useCallback(() => {
    productsQuery.refetch();
    brandsQuery.refetch();
  }, [productsQuery, brandsQuery]);

  return useMemo(() => {
    function getProducts() {
      return products;
    }

    function getProductById(id) {
      return products.find((product) => product.id === id) || null;
    }

    function getBrands() {
      return brands;
    }

    function getBrandName(brandId) {
      return brands.find((brand) => brand.id === brandId)?.name || 'Khác';
    }

    /**
     * Gợi ý sản phẩm liên quan: cùng thương hiệu +3, cùng danh mục +2,
     * mỗi tag chung +1; hòa điểm thì ưu tiên đánh giá cao hơn.
     */
    function getRelatedProducts(productId, limit = 4) {
      const product = getProductById(productId);
      if (!product) return [];

      const scoreOf = (candidate) => {
        let points = 0;
        if (candidate.brandId === product.brandId) points += 3;
        if (candidate.category === product.category) points += 2;
        points += candidate.tags.filter((tag) => product.tags.includes(tag)).length;
        return points;
      };

      return products
        .filter((candidate) => candidate.id !== productId)
        .map((candidate) => ({ candidate, points: scoreOf(candidate) }))
        .filter(({ points }) => points > 0)
        .sort(
          (a, b) =>
            b.points - a.points || (b.candidate.rating ?? 0) - (a.candidate.rating ?? 0),
        )
        .slice(0, limit)
        .map(({ candidate }) => candidate);
    }

    return {
      getProducts,
      getProductById,
      getBrands,
      getBrandName,
      getRelatedProducts,
      isLoading,
      isError,
      refetch,
    };
  }, [products, brands, isLoading, isError, refetch]);
}
