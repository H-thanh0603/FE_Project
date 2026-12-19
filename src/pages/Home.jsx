import { useRef } from 'react';
import HeroSection from '../components/home/HeroSection';
import CategorySection from '../components/home/CategorySection';
import HotProductSection from '../components/home/HotProductSection';
import FeaturedProducts from '../components/home/FeaturedProducts';
import TechSection from '../components/home/TechSection';
import TrustBadges from '../components/home/TrustBadges';
import CommunitySection from '../components/home/CommunitySection';
import NewsletterSection from '../components/home/NewsletterSection';
import RecentlyViewed from '../components/product/RecentlyViewed';
import Loading from '../components/common/Loading/Loading';
import useCatalog from '../hooks/useCatalog';
import useDocumentTitle from '../hooks/useDocumentTitle';
import useScrollReveal from '../hooks/useScrollReveal';
import {
  useGetHomepageQuery,
  useGetHotProductQuery,
} from '../services/homepageService';
import '../components/home/home.css';

function HomeContent({ homepage, heroProduct, products, hotProduct }) {
  const pageRef = useRef(null);
  useScrollReveal(pageRef, 'section');

  return (
    <div className="page-home" ref={pageRef}>
      <HeroSection hero={homepage.hero} product={heroProduct} />
      <CategorySection categories={homepage.categories} />
      <HotProductSection content={homepage.hotProduct} hot={hotProduct} />
      <FeaturedProducts featured={homepage.featured} products={products} />
      <RecentlyViewed />
      <TechSection tech={homepage.tech} />
      <TrustBadges badges={homepage.trustBadges} />
      <CommunitySection community={homepage.community} />
      <NewsletterSection newsletter={homepage.newsletter} />
    </div>
  );
}

export default function Home() {
  useDocumentTitle('Trang chủ — Giày Thể Thao Cao Cấp');
  const homepageQuery = useGetHomepageQuery();
  const hotProductQuery = useGetHotProductQuery();
  const { getProducts, isLoading: catalogLoading, isError: catalogError, refetch: refetchCatalog } = useCatalog();

  const isLoading = homepageQuery.isLoading || catalogLoading || hotProductQuery.isLoading;
  const isError = homepageQuery.isError || catalogError || hotProductQuery.isError;

  const retryAll = () => {
    if (homepageQuery.isError) homepageQuery.refetch();
    if (hotProductQuery.isError) hotProductQuery.refetch();
    refetchCatalog();
  };

  if (isLoading) {
    return <Loading fullPage message="Đang tải trang chủ..." />;
  }

  if (isError) {
    return (
      <div className="container">
        <div className="page">
          <div className="empty-state" role="alert">
            <span className="icon" aria-hidden="true">error</span>
            <p>Không tải được dữ liệu trang chủ từ fake API.</p>
            <button type="button" className="btn btn--dark" onClick={retryAll}>
              Thử lại
            </button>
          </div>
        </div>
      </div>
    );
  }

  const homepage = homepageQuery.data;
  const products = getProducts();
  const heroProduct =
    products.find((product) => product.id === homepage.hero.productId) || products[0] || null;

  if (!heroProduct) {
    return (
      <div className="container">
        <div className="page">
          <div className="empty-state">
            <span className="icon" aria-hidden="true">inventory_2</span>
            <p>Chưa có sản phẩm nào để hiển thị trang chủ.</p>
            <button type="button" className="btn btn--dark" onClick={retryAll}>
              Thử lại
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <HomeContent
      homepage={homepage}
      heroProduct={heroProduct}
      products={products}
      hotProduct={hotProductQuery.data}
    />
  );
}
