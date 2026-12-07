
import ProductSkeleton from "../components/ProductSkeleton";
import { useEffect, useState } from "react";
import {
  Link,
  useLocation,
  useParams,
  useNavigate,
} from "react-router-dom";

import type { Product as ProductType } from "../types/product";
import { getProductById } from "../services/productService";
import { addToCart } from "../utils/cart";

import CartNotification, {
  type CartNotificationProduct,
} from "../components/CartNotification";

import "../styles/Product.css";

export default function Product() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [product, setProduct] = useState<ProductType | null>(null);
 const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState("");

  const [notification, setNotification] =
    useState<CartNotificationProduct | null>(null);

  const productId = Number(id);

  const isValidId =
    Boolean(id) && Number.isInteger(productId) && productId > 0;

  const from = (location.state as { from?: string } | null)?.from;
  const backPath = from === "/limited" ? "/limited" : "/catalog";

  
useEffect(() => {
  if (!isValidId) return;

  let cancelled = false;

  getProductById(productId)
    .then((data) => {
      if (!cancelled) {
        setProduct(data);
        setError("");
      }
    })
    .catch(() => {
      if (!cancelled) {
        setError("Unable to load product. Please try again later.");
      }
    })
    .finally(() => {
      if (!cancelled) {
        setLoading(false);
      }
    });

  return () => {
    cancelled = true;
  };
}, [productId, isValidId]);


  const handleAddToCart = () => {
    if (!product || product.stockQuantity <= 0) return;

    addToCart(product);

    setNotification({
      name: product.name,
      price: product.price,
      image: product.images[0] ?? "",
    });
  };

  if (!isValidId) {
    return (
      <main className="product-page">
        <p>Product not found.</p>
        <Link to="/catalog">BACK TO CATALOG</Link>
      </main>
    );
  }

  if (loading) {
    return <ProductSkeleton />;
  }

  if (error || !product) {
    return (
      <main className="product-page">
        <p>{error || "Product not found."}</p>
        <Link to="/catalog">BACK TO CATALOG</Link>
      </main>
    );
  }

  return (
    <main className="product-page">
      <nav className="product-navigation">
        <Link to={backPath} className="product-back-link">
          ← BACK TO CATALOG
        </Link>

        <div className="product-navigation-right">
          {product.isLimited && (
            <span className="product-limited-stock">
              {product.stockQuantity > 0
                ? `${product.stockQuantity} LEFT`
                : "SOLD OUT"}
            </span>
          )}

          <Link
            to="/reviews"
            state={{ productId: product.id }}
            className="product-reviews-link"
          >
            REVIEWS →
          </Link>
        </div>
      </nav>

      <section className="product-main">
        <div className="product-gallery">
          <div className="product-main-image">
            {product.images.length > 0 && (
              <img src={product.images[0]} alt={product.name} />
            )}
          </div>

          <button className="product-gallery-button" type="button">
            IMAGE GALLERY
          </button>

          <div className="product-additional-images">
            {product.images.slice(1).map((image, index) => (
              <img
                key={index}
                src={image}
                alt={`${product.name} view ${index + 2}`}
              />
            ))}
          </div>
        </div>

        <div className="product-info">
          <h1>{product.name}</h1>

          <p className="product-price">
            {(product.price / 100).toLocaleString("uk-UA")} ₴
          </p>

          {product.isLimited && (
            <span className="product-limited-label">
              LIMITED EDITION
            </span>
          )}

          <p className="product-description">
            {product.description}
          </p>

          <p className="product-stock">
            {product.stockQuantity > 0
              ? `IN STOCK: ${product.stockQuantity}`
              : "OUT OF STOCK"}
          </p>

          <button
            className="product-add-button"
            type="button"
            onClick={handleAddToCart}
            disabled={product.stockQuantity <= 0}
          >
            {product.stockQuantity > 0
              ? "ADD TO CART"
              : "OUT OF STOCK"}
          </button>
        </div>
      </section>

      {product.specifications &&
        Object.keys(product.specifications).length > 0 && (
          <section className="product-specifications">
            <h2>SPECIFICATIONS</h2>

            <dl>
              {Object.entries(product.specifications).map(
                ([key, value]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>{value}</dd>
                  </div>
                )
              )}
            </dl>
          </section>
        )}

      <CartNotification
        product={notification}
        onClose={() => setNotification(null)}
        onCheckout={() => navigate("/checkout")}
        onViewCart={() => navigate("/cart")}
        onContinueShopping={() => setNotification(null)}
      />
    </main>
  );
}
