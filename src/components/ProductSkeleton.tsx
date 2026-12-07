
import "../styles/ProductSkeleton.css";

export default function ProductSkeleton() {
  return (
    <main className="product-page product-skeleton">
      <nav className="product-skeleton-navigation">
        <div className="skeleton-block skeleton-back" />
        <div className="skeleton-block skeleton-reviews" />
      </nav>

      <section className="product-skeleton-main">
        <div className="product-skeleton-gallery">
          <div className="skeleton-block skeleton-main-image" />

          <div className="skeleton-block skeleton-gallery-button" />

          <div className="product-skeleton-thumbnails">
            <div className="skeleton-block" />
            <div className="skeleton-block" />
            <div className="skeleton-block" />
            <div className="skeleton-block" />
          </div>
        </div>

        <div className="product-skeleton-info">
          <div className="skeleton-block skeleton-title" />
          <div className="skeleton-block skeleton-price" />
          <div className="skeleton-block skeleton-description" />
          <div className="skeleton-block skeleton-description short" />
          <div className="skeleton-block skeleton-description medium" />
          <div className="skeleton-block skeleton-add-button" />
        </div>
      </section>

      <section className="product-skeleton-specifications">
        <div className="skeleton-block skeleton-specifications-title" />

        {[1, 2, 3, 4].map((item) => (
          <div className="skeleton-specification-row" key={item}>
            <div className="skeleton-block" />
            <div className="skeleton-block" />
          </div>
        ))}
      </section>
    </main>
  );
}
