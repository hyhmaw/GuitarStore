
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Package,
  ShoppingBag,
  MessageSquare,
  LogOut,
  ClipboardList,
  Plus,
  Pencil,
  Trash2,
  X,
  RefreshCw,
  Upload,
  EyeOff,
  ArrowUp,
} from "lucide-react";

import { getCurrentUser, logoutUser } from "../utils/auth";
import type { Product } from "../types/product";

import {
  getManagerProducts,
  createManagerProduct,
  updateManagerProduct,
  deleteManagerProduct,
  uploadManagerProductImage,
  deleteManagerProductImage,
  getManagerOrders,
  updateManagerOrderStatus,
  getReportedReviews,
  hideManagerReview,
} from "../services/manager.ts";

import type {
  ManagerOrder,
  ManagerReview,
  ManagerProductInput,
} from "../services/manager.ts";

import "../styles/Dashboard.css";

type Section = "products" | "orders" | "reviews";

type ProductForm = {
  name: string;
  description: string;
  price: string;
  stockQuantity: string;
  isLimited: boolean;
  specifications: string;
};

type UploadedImage = {
  productId: number;
  imageId: number;
  imageUrl: string;
};

const emptyProductForm: ProductForm = {
  name: "",
  description: "",
  price: "",
  stockQuantity: "0",
  isLimited: false,
  specifications: "",
};

const currencyFormatter = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
});

function formatMoney(cents: number) {
  return currencyFormatter.format(cents / 100);
}

function centsToInput(cents: number) {
  const whole = Math.floor(cents / 100);
  const fraction = String(cents % 100).padStart(2, "0");

  return `${whole}.${fraction}`;
}

function parseMoneyToCents(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  const match = normalized.match(/^(\d+)(?:\.(\d{1,2}))?$/);

  if (!match) return null;

  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? "").padEnd(2, "0"));

  const result = whole * 100 + fraction;

  if (!Number.isSafeInteger(result) || result < 0) {
    return null;
  }

  return result;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read the selected image."));
      }
    };

    reader.onerror = () => reject(new Error("Image reading failed."));
    reader.readAsDataURL(file);
  });
}

function parseSpecifications(
  value: string
): Record<string, string> | null {
  if (!value.trim()) return null;

  const parsed: unknown = JSON.parse(value);

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    Array.isArray(parsed)
  ) {
    throw new Error("Specifications must be a JSON object.");
  }

  const result: Record<string, string> = {};

  for (const [key, item] of Object.entries(parsed)) {
    if (
      typeof item !== "string" &&
      typeof item !== "number" &&
      typeof item !== "boolean"
    ) {
      throw new Error("Specification values must be text or numbers.");
    }

    result[key] = String(item);
  }

  return result;
}

function getProductForm(product: Product): ProductForm {
  return {
    name: product.name,
    description: product.description,
    price: centsToInput(product.price),
    stockQuantity: String(product.stockQuantity),
    isLimited: product.isLimited,
    specifications: product.specifications
      ? JSON.stringify(product.specifications, null, 2)
      : "",
  };
}

export default function Manager() {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();

  const [activeSection, setActiveSection] =
    useState<Section>("products");

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<ManagerOrder[]>([]);
  const [reviews, setReviews] = useState<ManagerReview[]>([]);
  
  const [showScrollTop, setShowScrollTop] = useState(false);
 const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingProductId, setEditingProductId] =
    useState<number | null>(null);

  const [showProductForm, setShowProductForm] = useState(false);
  const [productForm, setProductForm] =
    useState<ProductForm>(emptyProductForm);

  const [uploadedImages, setUploadedImages] =
    useState<UploadedImage[]>([]);

  const managerCategoryId = currentUser?.managedCategoryId ?? null;

  const managerCategoryName =
    products.find((product) => product.category?.name)
      ?.category?.name ??
    (managerCategoryId !== null
      ? `Category #${managerCategoryId}`
      : "Not assigned");

  const handleLogout = () => {
    logoutUser();
    navigate("/login", { replace: true });
  };

  const loadProducts = async () => {
    const response = await getManagerProducts();
    setProducts(response.items);
  };

  const loadOrders = async () => {
    const response = await getManagerOrders();
    setOrders(response.items);
  };

  const loadReviews = async () => {
    const response = await getReportedReviews();
    setReviews(response.items);
  };

  const loadCurrentSection = useCallback(async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      if (activeSection === "products") {
        await loadProducts();
      } else if (activeSection === "orders") {
        await loadOrders();
      } else {
        await loadReviews();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load data."
      );
    } finally {
      setLoading(false);
    }
  }, [activeSection]);

useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 400);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

useEffect(() => {
  let cancelled = false;

  const load = async () => {
    if (cancelled) return;

    await loadCurrentSection();
  };

  void load();

  return () => {
    cancelled = true;
  };
}, [loadCurrentSection]);

  const resetProductForm = () => {
    setProductForm(emptyProductForm);
    setEditingProductId(null);
    setShowProductForm(false);
  };

  const handleProductSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    const price = parseMoneyToCents(productForm.price);
    const stockQuantity = Number(productForm.stockQuantity);

    if (price === null) {
      setError("Enter a valid price with up to two decimal places.");
      return;
    }

    if (
      !Number.isInteger(stockQuantity) ||
      stockQuantity < 0
    ) {
      setError("Stock quantity must be a non-negative integer.");
      return;
    }

    if (!productForm.name.trim() || !productForm.description.trim()) {
      setError("Product name and description are required.");
      return;
    }

    let specifications: Record<string, string> | null;

    try {
      specifications = parseSpecifications(
        productForm.specifications
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Invalid product specifications."
      );
      return;
    }

    const payload: ManagerProductInput = {
      name: productForm.name.trim(),
      description: productForm.description.trim(),
      price,
      stockQuantity,
      isLimited: productForm.isLimited,
      specifications,
    };

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      if (editingProductId !== null) {
        await updateManagerProduct(editingProductId, payload);
        setSuccess("Product successfully updated.");
      } else {
        await createManagerProduct(payload);
        setSuccess("Product successfully created.");
      }

      resetProductForm();
      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save product."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleProductEdit = (product: Product) => {
    setProductForm(getProductForm(product));
    setEditingProductId(product.id);
    setShowProductForm(true);
    setError("");
    setSuccess("");
  };

  const handleProductDelete = async (id: number) => {
    if (!window.confirm("Are you sure you want to delete this product?")) {
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      await deleteManagerProduct(id);
      setSuccess("Product successfully deleted.");
      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete product."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (
    productId: number,
    file: File
  ) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPEG, PNG, WebP and GIF images are supported.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must not exceed 5 MB.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const data = await readFileAsDataUrl(file);

      const response = await uploadManagerProductImage(
        productId,
        file.name,
        file.type,
        data
      );

      setUploadedImages((previous) => [
        ...previous,
        {
          productId,
          imageId: response.item.id,
          imageUrl: response.item.imageUrl,
        },
      ]);

      setSuccess("Image successfully uploaded.");
      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Image upload failed."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleImageDelete = async (
    productId: number,
    imageId: number
  ) => {
    if (!window.confirm("Delete this image?")) return;

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      await deleteManagerProductImage(productId, imageId);

      setUploadedImages((previous) =>
        previous.filter((image) => image.imageId !== imageId)
      );

      setSuccess("Image successfully deleted.");
      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete image."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleOrderStatus = async (
    order: ManagerOrder,
    status: "packed" | "shipped"
  ) => {
    const action =
      status === "packed" ? "mark this order as packed" : "mark this order as shipped";

    if (!window.confirm(`Are you sure you want to ${action}?`)) {
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      await updateManagerOrderStatus(order.id, status);
      setSuccess(`Order #${order.id} status updated.`);
      await loadOrders();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update order."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleHideReview = async (review: ManagerReview) => {
    if (!window.confirm("Are you sure you want to hide this review?")) {
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      await hideManagerReview(review.id);
      setSuccess("Review successfully hidden.");
      await loadReviews();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to hide review."
      );
    } finally {
      setLoading(false);
    }
  };

  const renderSectionButton = (
    section: Section,
    label: string,
    description: string,
    Icon: typeof Package
  ) => (
    <button
      type="button"
      className={`dashboard-card dashboard-card-button ${
        activeSection === section ? "active" : ""
      }`}
      onClick={() => {
        setActiveSection(section);
        setError("");
        setSuccess("");
      }}
    >
      <span className="dashboard-card-icon">
        <Icon size={25} />
      </span>

      <span className="dashboard-card-title">{label}</span>

      <span className="dashboard-card-description">
        {description}
      </span>

      <span className="dashboard-card-status">
        {activeSection === section ? "Selected" : "Open section"}
      </span>
    </button>
  );

  return (
    <main className="dashboard-page">
      <div className="dashboard-container">
        <header className="dashboard-header">
          <div>
            <span className="dashboard-eyebrow">YŌJŪ GUITARS</span>
            <h1>Manager Dashboard</h1>
            <p>Manage products, orders and customer reviews.</p>
          </div>

          <button
            className="dashboard-logout"
            onClick={handleLogout}
          >
            <LogOut size={17} />
            Log Out
          </button>
        </header>

        <div className="dashboard-welcome">
          <div className="dashboard-welcome-icon">
            <ClipboardList size={28} />
          </div>

          <div>
            <h2>Welcome, {currentUser?.name || "Manager"}</h2>
            <p>
              Assigned category: <strong>{managerCategoryName}</strong>
            </p>
          </div>
        </div>

        <section className="dashboard-section">
          <h2>Management</h2>

          <div className="dashboard-grid">
            {renderSectionButton(
              "products",
              "Products",
              "Create and edit products, upload images and update stock.",
              Package
            )}

            {renderSectionButton(
              "orders",
              "Orders",
              "View orders and update their fulfillment status.",
              ShoppingBag
            )}

            {renderSectionButton(
              "reviews",
              "Reported Reviews",
              "Review customer complaints and hide inappropriate reviews.",
              MessageSquare
            )}
          </div>
        </section>

        <section className="dashboard-workspace">
          <div className="dashboard-workspace-header">
            <div>
              <span className="dashboard-eyebrow">MANAGEMENT</span>
              <h2>
                {activeSection === "products" && "Products"}
                {activeSection === "orders" && "Orders"}
                {activeSection === "reviews" && "Reported Reviews"}
              </h2>
            </div>

            <button
              type="button"
              className="dashboard-secondary-button"
              onClick={() => void loadCurrentSection()}
              disabled={loading}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          {error && (
            <div className="dashboard-message dashboard-error">
              {error}
            </div>
          )}

          {success && (
            <div className="dashboard-message dashboard-success">
              {success}
            </div>
          )}

          {loading && (
            <p className="dashboard-loading">Loading...</p>
          )}

          {!loading && activeSection === "products" && (
            <div className="dashboard-content">
              <div className="dashboard-toolbar">
                <p>
                  Products in your assigned category: {products.length}
                </p>

                <button
                  type="button"
                  className="dashboard-primary-button"
                  onClick={() => {
                    resetProductForm();
                    setShowProductForm(true);
                  }}
                >
                  <Plus size={16} />
                  Add product
                </button>
              </div>

              {showProductForm && (
                <form
                  className="dashboard-form"
                  onSubmit={handleProductSubmit}
                >
                  <h3>
                    {editingProductId !== null
                      ? "Edit product"
                      : "Create product"}
                  </h3>

                  <div className="dashboard-form-grid">
                    <input
                      type="text"
                      value={productForm.name}
                      onChange={(event) =>
                        setProductForm((previous) => ({
                          ...previous,
                          name: event.target.value,
                        }))
                      }
                      placeholder="Product name"
                      required
                    />

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={productForm.price}
                      onChange={(event) =>
                        setProductForm((previous) => ({
                          ...previous,
                          price: event.target.value,
                        }))
                      }
                      placeholder="Price (EUR)"
                      required
                    />

                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={productForm.stockQuantity}
                      onChange={(event) =>
                        setProductForm((previous) => ({
                          ...previous,
                          stockQuantity: event.target.value,
                        }))
                      }
                      placeholder="Stock quantity"
                      required
                    />

                    <label className="dashboard-checkbox">
                      <input
                        type="checkbox"
                        checked={productForm.isLimited}
                        onChange={(event) =>
                          setProductForm((previous) => ({
                            ...previous,
                            isLimited: event.target.checked,
                          }))
                        }
                      />
                      Limited edition
                    </label>
                  </div>

                  <textarea
                    className="dashboard-textarea"
                    value={productForm.description}
                    onChange={(event) =>
                      setProductForm((previous) => ({
                        ...previous,
                        description: event.target.value,
                      }))
                    }
                    placeholder="Product description"
                    rows={4}
                    required
                  />

                  <label className="dashboard-field-label">
                    Specifications (JSON)
                  </label>

                  <textarea
                    className="dashboard-textarea dashboard-specifications"
                    value={productForm.specifications}
                    onChange={(event) =>
                      setProductForm((previous) => ({
                        ...previous,
                        specifications: event.target.value,
                      }))
                    }
                    placeholder={'{\n  "Body": "Mahogany",\n  "Strings": "6"\n}'}
                    rows={5}
                  />

                  <div className="dashboard-form-actions">
                    <button
                      type="submit"
                      className="dashboard-primary-button"
                      disabled={loading}
                    >
                      {editingProductId !== null ? (
                        <Pencil size={16} />
                      ) : (
                        <Plus size={16} />
                      )}
                      {editingProductId !== null
                        ? "Save changes"
                        : "Create product"}
                    </button>

                    <button
                      type="button"
                      className="dashboard-secondary-button"
                      onClick={resetProductForm}
                    >
                      <X size={16} />
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="dashboard-product-list">
                {products.map((product) => {
                  const uploadedForProduct = uploadedImages.filter(
                    (image) => image.productId === product.id
                  );

                  return (
                    <article
                      className="dashboard-product-item"
                      key={product.id}
                    >
                      <div className="dashboard-product-main">
                        {product.images?.[0] ? (
                          <img
                            className="dashboard-product-image"
                            src={product.images[0]}
                            alt={product.name}
                          />
                        ) : (
                          <div className="dashboard-product-image dashboard-no-image">
                            <Package size={25} />
                          </div>
                        )}

                        <div className="dashboard-product-info">
                          <h3>{product.name}</h3>
                          <p>{product.category?.name || managerCategoryName}</p>
                          <strong>{formatMoney(product.price)}</strong>
                          <span>
                            Stock: {product.stockQuantity}
                            {product.isLimited ? " · Limited edition" : ""}
                          </span>
                        </div>

                        <div className="dashboard-actions">
                          <button
                            type="button"
                            className="dashboard-icon-button"
                            title="Edit product"
                            onClick={() => handleProductEdit(product)}
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            type="button"
                            className="dashboard-icon-button danger"
                            title="Delete product"
                            onClick={() =>
                              void handleProductDelete(product.id)
                            }
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </div>

                      {product.images?.length > 0 && (
                        <div className="dashboard-image-list">
                          {product.images.map((url, index) => {
                            const uploaded = uploadedForProduct.find(
                              (image) => image.imageUrl === url
                            );

                            return (
                              <div
                                className="dashboard-image-item"
                                key={`${product.id}-${url}-${index}`}
                              >
                                <img src={url} alt={`${product.name} ${index + 1}`} />

                                {uploaded && (
                                  <button
                                    type="button"
                                    className="dashboard-image-delete"
                                    title="Delete image"
                                    onClick={() =>
                                      void handleImageDelete(
                                        product.id,
                                        uploaded.imageId
                                      )
                                    }
                                  >
                                    <X size={14} />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <label className="dashboard-upload-button">
                        <Upload size={16} />
                        Upload image
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={(event) => {
                            const file = event.target.files?.[0];

                            if (file) {
                              void handleImageUpload(product.id, file);
                            }

                            event.target.value = "";
                          }}
                        />
                      </label>
                    </article>
                  );
                })}

                {products.length === 0 && (
                  <p className="dashboard-empty">
                    No products in your assigned category.
                  </p>
                )}
              </div>
            </div>
          )}

          {!loading && activeSection === "orders" && (
            <div className="dashboard-content">
              {orders.map((order) => (
                <article className="dashboard-order-card" key={order.id}>
                  <div className="dashboard-order-header">
                    <div>
                      <h3>Order #{order.id}</h3>
                      <span>
                        {new Date(order.createdAt).toLocaleString("uk-UA")}
                      </span>
                    </div>

                    <span className={`dashboard-order-status status-${order.status}`}>
                      {order.status}
                    </span>
                  </div>

                  <div className="dashboard-order-customer">
                    <p>
                      <strong>{order.customerName}</strong>
                    </p>
                    <p>{order.customerEmail}</p>
                    <p>{order.deliveryAddress}</p>
                  </div>

                  <div className="dashboard-order-items">
                    {order.items.map((item) => (
                      <div key={item.id}>
                        <span>
                          {item.productName} × {item.quantity}
                        </span>
                        <strong>
                          {formatMoney(item.priceAtPurchase * item.quantity)}
                        </strong>
                      </div>
                    ))}
                  </div>

                  <div className="dashboard-order-footer">
                    <strong>
                      Order total: {formatMoney(order.totalPrice)}
                    </strong>

                    {["accepted", "assembled"].includes(order.status) && (
                      <button
                        type="button"
                        className="dashboard-primary-button"
                        onClick={() =>
                          void handleOrderStatus(order, "packed")
                        }
                      >
                        Mark as packed
                      </button>
                    )}

                    {order.status === "packed" && (
                      <button
                        type="button"
                        className="dashboard-primary-button"
                        onClick={() =>
                          void handleOrderStatus(order, "shipped")
                        }
                      >
                        Mark as shipped
                      </button>
                    )}
                  </div>
                </article>
              ))}

              {orders.length === 0 && (
                <p className="dashboard-empty">
                  No orders found for your category.
                </p>
              )}
            </div>
          )}

          {!loading && activeSection === "reviews" && (
            <div className="dashboard-content">
              {reviews.map((review) => (
                <article className="dashboard-review-card" key={review.id}>
                  <div className="dashboard-review-header">
                    <div>
                      <h3>{review.productName}</h3>
                      <span>
                        {review.customerName} ·{" "}
                        {new Date(review.createdAt).toLocaleDateString("uk-UA")}
                      </span>
                    </div>

                    <span className="dashboard-review-rating">
                      {review.rating}/5
                    </span>
                  </div>

                  <p className="dashboard-review-comment">
                    {review.comment || "No comment provided."}
                  </p>

                  <div className="dashboard-review-footer">
                    <span
                      className={
                        review.isHidden
                          ? "dashboard-review-hidden"
                          : "dashboard-review-reported"
                      }
                    >
                      {review.isHidden ? "Hidden" : "Reported"}
                    </span>

                    {!review.isHidden && (
                      <button
                        type="button"
                        className="dashboard-secondary-button"
                        onClick={() => void handleHideReview(review)}
                      >
                        <EyeOff size={16} />
                        Hide review
                      </button>
                    )}
                  </div>
                </article>
              ))}

              {reviews.length === 0 && (
                <p className="dashboard-empty">
                  No reported reviews found.
                </p>
              )}
            </div>
          )}
          {showScrollTop && (
                  <button
                    className="catalog-scroll-top"
                    type="button"
                    aria-label="Back to top"
                    onClick={scrollToTop}
                  >
                    <ArrowUp />
                  </button>
                )}
        </section>
      </div>
    </main>
  );
}
