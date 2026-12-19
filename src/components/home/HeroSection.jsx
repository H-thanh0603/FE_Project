import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import formatPrice from '../../utils/formatPrice';
import { getProductBadge } from '../../utils/productLabels';

export default function HeroSection({ hero, product }) {
  const colorways = product?.colorways?.length
    ? product.colorways
    : [{
        name: 'Mặc định',
        image: product?.image || '',
        swatch: 'red',
        description: product?.description || '',
      }];
  const [selectedName, setSelectedName] = useState(colorways[0].name);
  const [fading, setFading] = useState(false);
  const fadeTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(fadeTimerRef.current), []);

  if (!product) return null;

  const selectedColorway =
    colorways.find((colorway) => colorway.name === selectedName) || colorways[0];
  const badge = getProductBadge(product);
  const oldPrice = Number(product.oldPrice);
  const hasOldPrice = Number.isFinite(oldPrice) && oldPrice > product.price;

  const switchColor = (colorway) => {
    if (colorway.name === selectedColorway.name) return;

    clearTimeout(fadeTimerRef.current);
    setFading(true);
    fadeTimerRef.current = setTimeout(() => {
      setSelectedName(colorway.name);
      setFading(false);
    }, 200);
  };

  const accentClass = (accent) =>
    accent === true ? 'hero-stat-value--red' : accent === 'lime' ? 'hero-stat-value--lime' : '';

  return (
    <section className="container">
      <div className="hero">
        <div>
          <span className="hero-eyebrow">{hero.eyebrow}</span>
          <h1 className="hero-title">
            {hero.titleLines.map((line, index) => (
              <span
                key={line}
                className={index === hero.highlightLine ? 'highlight' : undefined}
                style={{ display: 'block' }}
              >
                {line}
              </span>
            ))}
          </h1>
          <p className="hero-description">{hero.description}</p>

          <div className="hero-actions">
            <Link to="/products" className="btn btn--red">
              {hero.primaryCta}
            </Link>
            <a href="#tech" className="btn btn--outline">
              <span className="icon" aria-hidden="true">arrow_downward</span>
              {hero.secondaryCta}
            </a>
          </div>

          <div className="hero-stats">
            {hero.stats.map((stat) => (
              <div key={stat.label} className="hero-stat">
                <div className={`hero-stat-value ${accentClass(stat.accent)}`}>{stat.value}</div>
                <div className="hero-stat-label">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="hero-showcase">
          <Link
            to={`/products/${product.id}?color=${encodeURIComponent(selectedColorway.name)}`}
            className="hero-showcase-frame"
            style={fading ? { opacity: 0.5 } : undefined}
            aria-label={`Xem chi tiết ${product.name} - ${selectedColorway.name}`}
          >
            {badge && (
              <span className="hero-flag hero-flag--left">{badge.label}</span>
            )}
            <span className="hero-flag hero-flag--right">{product.sku}</span>
            <img
              src={selectedColorway.image || product.image}
              alt={`${product.name} - ${selectedColorway.name}`}
            />
            <div className="hero-float-card">
              <div className="hero-float-info">
                <span className={`hero-float-dot hero-float-dot--${selectedColorway.swatch || 'red'}`} />
                <div>
                  <div className="hero-float-name">
                    {product.name}
                    <span className="hero-float-color">{selectedColorway.name}</span>
                  </div>
                  <div className="hero-float-sub">
                    {selectedColorway.description || product.description}
                  </div>
                </div>
              </div>
              <div className="hero-float-price">
                {formatPrice(product.price)}
                {hasOldPrice && (
                  <span className="hero-float-old">{formatPrice(oldPrice)}</span>
                )}
              </div>
            </div>
          </Link>

          <div className="colorway-row">
            <span className="colorway-label">Phối màu sẵn có:</span>
            {colorways.map((colorway) => (
              <button
                key={colorway.name}
                type="button"
                className={`colorway-btn${selectedColorway.name === colorway.name ? ' selected' : ''}`}
                aria-pressed={selectedColorway.name === colorway.name}
                onClick={() => switchColor(colorway)}
              >
                <span className={`colorway-dot colorway-dot--${colorway.swatch || 'red'}`} />
                {colorway.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
