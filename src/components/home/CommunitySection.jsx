export default function CommunitySection({ community }) {
  return (
    <section className="section section--subtle">
      <div className="container">
        <div className="section-head">
          <div>
            <div className="eyebrow">{community.eyebrow}</div>
            <h2 className="section-title">{community.title}</h2>
          </div>
          <p className="section-desc community-note">{community.description}</p>
        </div>

        <div className="community-grid">
          {community.posts.map((post) => (
            <figure key={post.author} className="community-post">
              <img src={post.image} alt={post.product} loading="lazy" />
              <figcaption className="community-overlay">
                <span className="community-author">{post.author}</span>
                <span className="community-product">{post.product}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
