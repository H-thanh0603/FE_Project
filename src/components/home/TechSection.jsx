import { useEffect, useRef, useState } from 'react';

/** Chuyển chuỗi "top: 28%; left: 28%" thành object style cho React */
function styleFrom(position) {
  return position.split(';').reduce((styles, rule) => {
    const [property, value] = rule.split(':').map((part) => part.trim());
    if (property && value) {
      styles[property] = value;
    }
    return styles;
  }, {});
}

export default function TechSection({ tech }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const sectionRef = useRef(null);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!sectionRef.current?.contains(event.target)) setActiveIndex(null);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setActiveIndex(null);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <section className="section section--subtle" id="tech" ref={sectionRef} aria-labelledby="tech-title">
      <div className="container">
        <div className="tech-intro">
          <div className="eyebrow">{tech.eyebrow}</div>
          <h2 className="section-title" id="tech-title">{tech.title}</h2>
          <p className="section-desc">{tech.description}</p>
        </div>

        <div className="tech-panel">
          <div className="tech-grid">
            <div className="tech-visual">
              <img src={tech.image} alt={tech.title} loading="lazy" />
              {tech.hotspots.map((spot, index) => {
                const isOpen = activeIndex === index;
                return (
                  <button
                    key={spot.title}
                    type="button"
                    className="hotspot"
                    style={styleFrom(spot.position)}
                    aria-expanded={isOpen}
                    aria-controls={`tech-hotspot-tip-${spot.order}`}
                    aria-label={`${spot.title}: ${spot.description}`}
                    onClick={() => setActiveIndex((current) => (current === index ? null : index))}
                    onBlur={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget)) {
                        setActiveIndex((current) => (current === index ? null : current));
                      }
                    }}
                  >
                    <span className={`hotspot-ping${spot.accent === 'lime' ? ' hotspot-ping--lime' : ''}`} />
                    <span className={`hotspot-dot${spot.accent === 'lime' ? ' hotspot-dot--lime' : ''}`}>
                      {spot.order}
                    </span>
                    <span className="hotspot-tip" id={`tech-hotspot-tip-${spot.order}`}>
                      <span className="hotspot-tip-title">{spot.title}</span>
                      <span className="hotspot-tip-desc">{spot.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="tech-specs">
              {tech.specs.map((spec) => (
                <div key={spec.title} className="tech-spec">
                  <div className="tech-spec-head">
                    <span className="icon" aria-hidden="true">{spec.icon}</span>
                    <span className="tech-spec-title">{spec.title}</span>
                  </div>
                  <p className="tech-spec-desc">{spec.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
