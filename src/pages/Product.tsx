
import { useEffect, useState } from "react";
import {
  Link,
  useLocation,
  useParams,
  useNavigate,
} from "react-router-dom";

import ProductSkeleton from "../components/ProductSkeleton";
import ProductGallery from "../components/ProductGallery";
import CartNotification, {
  type CartNotificationProduct,
} from "../components/CartNotification";

import type { Product as ProductType } from "../types/product";
import { getProductById } from "../services/productService";
import { addToCart } from "../utils/cart";

import "../styles/Product.css";

export default function Product() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [requestState, setRequestState] = useState<{
    id: number;
    loading: boolean;
    product: ProductType | null;
    error: string;
  }>(() => ({
    id: Number(id),
    loading: Boolean(id),
    product: null,
    error: "",
  }));

  const [cartErrorState, setCartErrorState] = useState<{
    id: number;
    message: string;
  } | null>(null);

  const [notificationState, setNotificationState] = useState<{
    id: number;
    product: CartNotificationProduct;
  } | null>(null);

  const productId = Number(id);

  const isValidId =
    Boolean(id) &&
    Number.isInteger(productId) &&
    productId > 0;

  const requestIsCurrent = requestState.id === productId;

  const loading = !requestIsCurrent || requestState.loading;
  const product = requestIsCurrent ? requestState.product : null;
  const error = requestIsCurrent ? requestState.error : "";

  const cartError =
    cartErrorState?.id === productId
      ? cartErrorState.message
      : "";

  const notification =
    notificationState?.id === productId
      ? notificationState.product
      : null;

  const from = (
    location.state as { from?: string } | null
  )?.from;

  const backPath = from === "/limited"
    ? "/limited"
    : "/catalog";

  useEffect(() => {
    if (!isValidId) return;

    let cancelled = false;

    getProductById(productId)
      .then((data) => {
        if (!cancelled) {
          setRequestState({
            id: productId,
            loading: false,
            product: data,
            error: "",
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRequestState({
            id: productId,
            loading: false,
            product: null,
            error: "Unable to load product. Please try again later.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [productId, isValidId]);

  const handleAddToCart = () => {
    if (!product || product.stockQuantity <= 0) return;

    setCartErrorState(null);
    setNotificationState(null);

    const added = addToCart(product);

    if (!added) {
      setCartErrorState({
        id: product.id,
        message:
          "You have reached the maximum available quantity of this product.",
      });
      return;
    }

    setNotificationState({
      id: product.id,
      product: {
        name: product.name,
        price: product.price,
        image: product.images[0] ?? "",
      },
    });
  };

  if (!isValidId) {
    return (
      <main className="product-page">
        <p>Product not found.</p>
        <Link to={backPath}>BACK TO CATALOG</Link>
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
        <Link to={backPath}>BACK TO CATALOG</Link>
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
        <ProductGallery
          images={product.images}
          productName={product.name}
        />

        <div className="product-info">
          <h1>{product.name}</h1>

          <p className="product-price">
            {(product.price / 100).toLocaleString("de-DE", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })} €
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

          {cartError && (
            <p className="product-stock-error" role="alert">
              {cartError}
            </p>
          )}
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
        onClose={() => setNotificationState(null)}
        onCheckout={() => navigate("/checkout")}
        onViewCart={() => navigate("/cart")}
        onContinueShopping={() => setNotificationState(null)}
      />
    </main>
  );
}
