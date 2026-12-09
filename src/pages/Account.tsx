
import {
  useState,
  useEffect,
  useRef,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  UserRound,
  Camera,
  Pencil,
  LogOut,
  Package,
  Guitar,
  X,
  Save,
  CreditCard,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  getCustomerOrders,
  cancelOrder,
  type CustomerOrder,
} from "../services/orderService";

import {
  getCurrentUser,
  updateCurrentUser,
  logoutUser,
  addPaymentCard,
  removePaymentCard,
} from "../utils/auth";

import type { User, SavedCard } from "../utils/auth";

import { getProducts } from "../services/productService";
import type { Product } from "../types/product";

import "../styles/Account.css";

export default function Account() {
  const navigate = useNavigate();

  const [user, setUser] = useState<User | null>(() => getCurrentUser());
  const [editing, setEditing] = useState(false);

  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [avatar, setAvatar] = useState<string | null>(
    user?.avatar || null
  );

  const [message, setMessage] = useState("");

  const [addingCard, setAddingCard] = useState(false);
  const [cardHolder, setCardHolder] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardError, setCardError] = useState("");

  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState("");
  const [cancellingOrderId, setCancellingOrderId] = useState<number | null>(
    null
  );
  const [orderActionMessage, setOrderActionMessage] = useState<{
    orderId: number;
    text: string;
    isError: boolean;
  } | null>(null);

  const ordersSliderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isMounted = true;

    const loadOrders = async () => {
      try {
        setOrdersLoading(true);
        setOrdersError("");

        const data = await getCustomerOrders();

        if (isMounted) {
          setOrders(data);
        }
      } catch (error) {
        if (isMounted) {
          setOrdersError(
            error instanceof Error
              ? error.message
              : "Could not load your orders."
          );
        }
      } finally {
        if (isMounted) {
          setOrdersLoading(false);
        }
      }
    };

    loadOrders();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadProducts = async () => {
      try {
        const data = await getProducts();

        if (isMounted) {
          setProducts(data);
        }
      } catch (error) {
        // Order history remains available even if the catalog cannot be loaded.
        console.error("Could not load catalog products for order history:", error);
      }
    };

    loadProducts();

    return () => {
      isMounted = false;
    };
  }, []);

  const formatOrderPrice = (price: number) =>
    (price / 100).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + " €";

  const formatOrderDate = (date: string) =>
    new Date(date).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

  const getOrderStatus = (status: string) => {
    const statuses: Record<string, string> = {
      accepted: "Accepted",
      packed: "Packed",
      assembled: "Assembled",
      shipped: "Shipped",
      cancelled: "Cancelled",
    };

    return statuses[status] || status;
  };

  const getProductImage = (product?: Product): string => {
    const firstImage = product?.images?.[0] as unknown;

    if (typeof firstImage === "string") {
      return firstImage;
    }

    if (firstImage && typeof firstImage === "object") {
      const imageData = firstImage as Record<string, unknown>;
      const possibleUrl =
        imageData.url ??
        imageData.imageUrl ??
        imageData.image_url ??
        imageData.src ??
        imageData.path;

      if (typeof possibleUrl === "string") {
        return possibleUrl;
      }
    }

    return "";
  };

  const scrollOrders = (direction: "left" | "right") => {
    const slider = ordersSliderRef.current;

    if (!slider) return;

    const card = slider.querySelector<HTMLElement>(
      ".account-order-card"
    );

    if (!card) return;

    const styles = window.getComputedStyle(slider);
    const gap = parseFloat(styles.columnGap) || 20;
    const distance = card.offsetWidth + gap;

    slider.scrollBy({
      left: direction === "right" ? distance : -distance,
      behavior: "smooth",
    });
  };

  if (!user) {
    return null;
  }

  const cards = user.cards || [];

  const collectionMap = new Map<
  number,
  {
    productId: number;
    productName: string;
    quantity: number;
  }
>();

orders
  .filter((order) => order.status === "shipped")
  .forEach((order) => {
    order.items.forEach((item) => {
      const productId = Number(item.productId);
      const existing = collectionMap.get(productId);

      if (existing) {
        existing.quantity += item.quantity;
      } else {
        collectionMap.set(productId, {
          productId,
          productName: item.productName,
          quantity: item.quantity,
        });
      }
    });
  });

const collectionItems = Array.from(collectionMap.values());

const collectionCount = collectionItems.reduce(
  (sum, item) => sum + item.quantity,
  0
);

  const handleAvatarChange = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Please select an image file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Image size must not exceed 5 MB.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setAvatar(reader.result as string);
      setMessage("");
    };

    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    if (!name.trim()) {
      setMessage("Name cannot be empty.");
      return;
    }

    const updatedUser = updateCurrentUser({
      name: name.trim(),
      phone: phone.trim(),
      avatar: avatar || undefined,
    });

    if (!updatedUser) {
      navigate("/login", { replace: true });
      return;
    }

    setUser(updatedUser);
    setEditing(false);
    setMessage("Profile updated successfully.");
  };

  const handleCancel = () => {
    setName(user.name);
    setPhone(user.phone || "");
    setAvatar(user.avatar || null);
    setEditing(false);
    setMessage("");
  };

  const handleLogout = () => {
    logoutUser();
    navigate("/login", { replace: true });
  };

  const handleCardNumberChange = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 19);

    setCardNumber(digits.replace(/(\d{4})(?=\d)/g, "$1 "));
    setCardError("");
  };

  const handleExpiryChange = (value: string) => {
    let digits = value.replace(/\D/g, "").slice(0, 4);

    if (digits.length > 2) {
      digits = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    }

    setCardExpiry(digits);
    setCardError("");
  };

  const getCardBrand = (number: string) => {
    if (/^4/.test(number)) return "VISA";

    if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(number)) {
      return "MASTERCARD";
    }

    if (/^3[47]/.test(number)) return "AMEX";
    if (/^6(?:011|5)/.test(number)) return "DISCOVER";

    return "BANK CARD";
  };

  const handleAddCard = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCardError("");

    const digits = cardNumber.replace(/\D/g, "");

    if (!cardHolder.trim()) {
      setCardError("Please enter the cardholder name.");
      return;
    }

    if (!/^\d{13,19}$/.test(digits)) {
      setCardError("Please enter a valid card number.");
      return;
    }

    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry)) {
      setCardError("Please enter a valid expiry date (MM/YY).");
      return;
    }

    const [month, year] = cardExpiry.split("/").map(Number);
    const now = new Date();
    const currentYear = now.getFullYear() % 100;
    const currentMonth = now.getMonth() + 1;

    if (
      year < currentYear ||
      (year === currentYear && month < currentMonth)
    ) {
      setCardError("This card has expired.");
      return;
    }

    const updatedUser = addPaymentCard({
      holder: cardHolder.trim(),
      last4: digits.slice(-4),
      expiry: cardExpiry,
      brand: getCardBrand(digits),
    });

    if (!updatedUser) {
      navigate("/login", { replace: true });
      return;
    }

    setUser(updatedUser);
    setAddingCard(false);
    setCardHolder("");
    setCardNumber("");
    setCardExpiry("");
    setCardError("");
  };

  const handleRemoveCard = (cardId: string) => {
    const updatedUser = removePaymentCard(cardId);

    if (!updatedUser) {
      navigate("/login", { replace: true });
      return;
    }

    setUser(updatedUser);
  };

  const handleRetryOrders = async () => {
    try {
      setOrdersLoading(true);
      setOrdersError("");

      const data = await getCustomerOrders();
      setOrders(data);
    } catch (error) {
      setOrdersError(
        error instanceof Error
          ? error.message
          : "Could not load your orders."
      );
    } finally {
      setOrdersLoading(false);
    }
  };

  const handleCancelOrder = async (order: CustomerOrder) => {
    const canBeCancelled = ["accepted", "packed", "assembled"].includes(
      order.status
    );

    if (!canBeCancelled || cancellingOrderId !== null) return;

    const confirmed = window.confirm(
      `Are you sure you want to cancel order YOJU-${String(order.id).padStart(6, "0")}?`
    );

    if (!confirmed) return;

    setCancellingOrderId(order.id);
    setOrderActionMessage(null);

    try {
      await cancelOrder(order.id);

      setOrders((currentOrders) =>
        currentOrders.map((currentOrder) =>
          currentOrder.id === order.id
            ? { ...currentOrder, status: "cancelled" }
            : currentOrder
        )
      );

      setOrderActionMessage({
        orderId: order.id,
        text: "Order cancelled successfully.",
        isError: false,
      });
    } catch (error) {
      setOrderActionMessage({
        orderId: order.id,
        text:
          error instanceof Error
            ? error.message
            : "Could not cancel this order.",
        isError: true,
      });
    } finally {
      setCancellingOrderId(null);
    }
  };

  return (
    <main className="account-page">
      <div className="account-container">
        <div className="account-heading">
          <div>
            <span className="account-eyebrow">YŌJŪ GUITARS</span>
            <h1>MY ACCOUNT</h1>
          </div>

          <button
            className="account-logout"
            type="button"
            onClick={handleLogout}
          >
            <LogOut />
            LOG OUT
          </button>
        </div>

        {/* PROFILE */}

        <section className="account-profile">
          <div className="account-section-heading">
            <h2>MY PROFILE</h2>

            {!editing ? (
              <button
                className="account-edit-button"
                type="button"
                onClick={() => {
                  setEditing(true);
                  setMessage("");
                }}
              >
                <Pencil />
                EDIT PROFILE
              </button>
            ) : (
              <div className="account-edit-actions">
                <button
                  className="account-cancel-button"
                  type="button"
                  onClick={handleCancel}
                >
                  <X />
                  CANCEL
                </button>

                <button
                  className="account-save-button"
                  type="button"
                  onClick={handleSave}
                >
                  <Save />
                  SAVE
                </button>
              </div>
            )}
          </div>

          <div className="account-profile-content">
            <div className="account-avatar-wrapper">
              <div className="account-avatar">
                {avatar ? (
                  <img src={avatar} alt="Profile avatar" />
                ) : (
                  <UserRound />
                )}
              </div>

              {editing && (
                <label
                  htmlFor="account-avatar-input"
                  className="account-avatar-upload"
                  title="Change avatar"
                >
                  <Camera />
                </label>
              )}

              <input
                id="account-avatar-input"
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                hidden
                disabled={!editing}
              />
            </div>

            <div className="account-profile-fields">
              <div className="account-field">
                <label>NAME</label>

                {editing ? (
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                  />
                ) : (
                  <p>{user.name}</p>
                )}
              </div>

              <div className="account-field">
                <label>EMAIL</label>
                <p>{user.email}</p>
              </div>

              <div className="account-field">
                <label>PHONE</label>

                {editing ? (
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+380"
                  />
                ) : (
                  <p>{user.phone || "Not specified"}</p>
                )}
              </div>
            </div>
          </div>

          {message && (
            <p className="account-message">{message}</p>
          )}
        </section>

        {/* PAYMENT METHODS */}

        <section className="account-payment">
          <div className="account-section-heading">
            <h2>MY PAYMENT METHODS</h2>
            <span>{cards.length} SAVED CARDS</span>
          </div>

          {cards.length === 0 && !addingCard && (
            <div className="account-empty">
              <CreditCard />
              <h3>NO SAVED CARDS</h3>
              <p>
                Your saved payment methods will appear here.
              </p>

              <button
                type="button"
                onClick={() => setAddingCard(true)}
              >
                <Plus />
                ADD NEW CARD
              </button>
            </div>
          )}

          {cards.length > 0 && (
            <div className="account-cards">
              {cards.map((card: SavedCard) => (
                <div className="account-payment-card" key={card.id}>
                  <div className="account-payment-card-top">
                    <CreditCard />
                    <span>{card.brand}</span>
                  </div>

                  <p className="account-card-number">
                    •••• •••• •••• {card.last4}
                  </p>

                  <div className="account-payment-card-bottom">
                    <div>
                      <span>CARDHOLDER</span>
                      <p>{card.holder}</p>
                    </div>

                    <div>
                      <span>EXPIRES</span>
                      <p>{card.expiry}</p>
                    </div>

                    <button
                      type="button"
                      className="account-remove-card"
                      onClick={() => handleRemoveCard(card.id)}
                      aria-label="Remove card"
                      title="Remove card"
                    >
                      <Trash2 />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {cards.length > 0 && !addingCard && (
            <button
              className="account-add-card-button"
              type="button"
              onClick={() => setAddingCard(true)}
            >
              <Plus />
              ADD NEW CARD
            </button>
          )}

          {addingCard && (
            <form
              className="account-card-form"
              onSubmit={handleAddCard}
              noValidate
            >
              <div className="account-card-form-heading">
                <h3>ADD NEW CARD</h3>

                <button
                  type="button"
                  onClick={() => {
                    setAddingCard(false);
                    setCardError("");
                  }}
                  aria-label="Close form"
                >
                  <X />
                </button>
              </div>

              <div className="account-card-form-fields">
                <div className="account-field">
                  <label htmlFor="card-holder">
                    CARDHOLDER NAME
                  </label>
                  <input
                    id="card-holder"
                    type="text"
                    placeholder="Name on card"
                    autoComplete="cc-name"
                    value={cardHolder}
                    onChange={(e) => {
                      setCardHolder(e.target.value);
                      setCardError("");
                    }}
                  />
                </div>

                <div className="account-field">
                  <label htmlFor="card-number">CARD NUMBER</label>
                  <input
                    id="card-number"
                    type="text"
                    inputMode="numeric"
                    placeholder="0000 0000 0000 0000"
                    autoComplete="off"
                    maxLength={23}
                    value={cardNumber}
                    onChange={(e) =>
                      handleCardNumberChange(e.target.value)
                    }
                  />
                </div>

                <div className="account-field account-card-expiry">
                  <label htmlFor="card-expiry">EXPIRY DATE</label>
                  <input
                    id="card-expiry"
                    type="text"
                    placeholder="MM/YY"
                    autoComplete="off"
                    maxLength={5}
                    value={cardExpiry}
                    onChange={(e) =>
                      handleExpiryChange(e.target.value)
                    }
                  />
                </div>
              </div>

              {cardError && (
                <p className="account-card-error">{cardError}</p>
              )}

              <p className="account-card-security-note">
                This demo stores only the card brand, last four digits
                and expiry date. Full card details are not saved.
              </p>

              <button
                className="account-save-card-button"
                type="submit"
              >
                <Save />
                SAVE CARD
              </button>
            </form>
          )}
        </section>

        {/* COLLECTION */}

<section className="account-collection">
  <div className="account-section-heading">
    <h2>MY COLLECTION</h2>
    <span>
      {collectionCount} {collectionCount === 1 ? "INSTRUMENT" : "INSTRUMENTS"}
    </span>
  </div>

  {ordersLoading ? (
    <div className="account-empty">
      <Guitar />
      <h3>LOADING COLLECTION</h3>
      <p>Checking your shipped orders.</p>
    </div>
    ) : ordersError ? (
  <div className="account-empty">
    <Guitar />
    <h3>UNABLE TO LOAD COLLECTION</h3>
    <p>{ordersError}</p>
    <button type="button" onClick={handleRetryOrders}>
      TRY AGAIN
    </button>
  </div>
  ) : collectionItems.length === 0 ? (
    <div className="account-empty">
      <Guitar />
      <h3>YOUR COLLECTION IS EMPTY</h3>
      <p>
        Your purchased guitars will appear here after your order has been shipped.
      </p>
      <button
        type="button"
        onClick={() => navigate("/catalog")}
      >
        EXPLORE COLLECTION
      </button>
    </div>
  ) : (
    <div className="account-order-products">
      {collectionItems.map((item) => {
        const product = products.find(
          (p) => Number(p.id) === item.productId
        );

        const productImage = getProductImage(product);

        return (
          <Link
            to={`/product/${item.productId}`}
            className="account-order-product-card"
            key={item.productId}
          >
            <div className="account-order-product-image">
              {productImage ? (
                <img
                  src={productImage}
                  alt={product?.name || item.productName}
                  loading="lazy"
                />
              ) : (
                <Guitar />
              )}
            </div>

            <div className="account-order-product-details">
              <p className="account-order-product-name">
                {product?.name || item.productName}
              </p>

              <span className="account-order-product-quantity">
                OWNED: {item.quantity}
              </span>

              <span className="account-order-product-link">
                VIEW PRODUCT →
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  )}
</section>

        {/* ORDER HISTORY SLIDER */}

        <section className="account-orders">
          <div className="account-section-heading">
            <h2>ORDER HISTORY</h2>
            <span>
              {orders.length}{" "}
              {orders.length === 1 ? "ORDER" : "ORDERS"}
            </span>
          </div>

          {ordersLoading ? (
            <div className="account-empty">
              <Package />
              <h3>LOADING ORDERS</h3>
              <p>
                Please wait while we load your order history.
              </p>
            </div>
          ) : ordersError ? (
            <div className="account-empty">
              <Package />
              <h3>UNABLE TO LOAD ORDERS</h3>
              <p>{ordersError}</p>

              <button
                type="button"
                onClick={handleRetryOrders}
              >
                TRY AGAIN
              </button>
            </div>
          ) : orders.length === 0 ? (
            <div className="account-empty">
              <Package />
              <h3>NO ORDERS YET</h3>
              <p>
                Your orders and their status will be displayed here.
              </p>

              <button
                type="button"
                onClick={() => navigate("/catalog")}
              >
                START SHOPPING
              </button>
            </div>
          ) : (
            <div className="account-orders-slider">
              {orders.length > 1 && (
                <div className="account-orders-slider-controls">
                  <button
                    type="button"
                    onClick={() => scrollOrders("left")}
                    aria-label="Previous orders"
                  >
                    <ChevronLeft />
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollOrders("right")}
                    aria-label="Next orders"
                  >
                    <ChevronRight />
                  </button>
                </div>
              )}

              <div
                className="account-orders-list"
                ref={ordersSliderRef}
              >
                {orders.map((order) => (
                  <article
                    className="account-order-card"
                    key={order.id}
                  >
                    <div className="account-order-header">
                      <div>
                        <span className="account-order-label">
                          ORDER NUMBER
                        </span>

                        <h3>
                          YOJU-{String(order.id).padStart(6, "0")}
                        </h3>
                      </div>

                      <span
                        className={`account-order-status account-order-status-${order.status}`}
                      >
                        {getOrderStatus(order.status)}
                      </span>
                    </div>

                    <div className="account-order-info">
                      <div>
                        <span>ORDER DATE</span>
                        <p>{formatOrderDate(order.createdAt)}</p>
                      </div>

                      <div>
                        <span>ITEMS</span>
                        <p>
                          {order.items.reduce(
                            (sum, item) => sum + item.quantity,
                            0
                          )}
                        </p>
                      </div>

                      <div>
                        <span>TOTAL</span>
                        <p className="account-order-total">
                          {formatOrderPrice(order.totalPrice)}
                        </p>
                      </div>
                    </div>

                    <div className="account-order-delivery">
                      <span>DELIVERY ADDRESS</span>
                      <p>{order.deliveryAddress}</p>
                    </div>

                    <div className="account-order-items">
                      <h4>ORDER ITEMS</h4>

                      <div className="account-order-products">
                        {order.items.map((item) => {
                          const product = products.find(
                            (catalogProduct) =>
                              Number(catalogProduct.id) === Number(item.productId)
                          );
                          const productImage = getProductImage(product);

                          return (
                           <Link
  to={`/product/${item.productId}`}
  className="account-order-product-card"
  key={item.id}
  aria-label={`View ${product?.name || item.productName}`}
>
  <div className="account-order-product-image">
    {productImage ? (
      <img
        src={productImage}
        alt={product?.name || item.productName}
        loading="lazy"
      />
    ) : (
      <Guitar />
    )}
  </div>

  <div className="account-order-product-details">
    <p className="account-order-product-name">
      {product?.name || item.productName}
    </p>

    <span className="account-order-product-quantity">
      QTY: {item.quantity}
    </span>

    <div className="account-order-product-pricing">
      <span>
        {formatOrderPrice(item.priceAtPurchase)} × {item.quantity}
      </span>
      <strong>
        {formatOrderPrice(item.priceAtPurchase * item.quantity)}
      </strong>
    </div>

    <span className="account-order-product-link">
      VIEW PRODUCT →
    </span>
  </div>
</Link>
                          );
                        })}
                      </div>
                    </div>

                    {["accepted", "packed", "assembled"].includes(order.status) && (
                      <button
                        type="button"
                        className="account-cancel-order-button"
                        onClick={() => handleCancelOrder(order)}
                        disabled={cancellingOrderId !== null}
                      >
                        <X />
                        {cancellingOrderId === order.id
                          ? "CANCELLING..."
                          : "CANCEL ORDER"}
                      </button>
                    )}

                    {orderActionMessage?.orderId === order.id && (
                      <p
                        className={`account-order-action-message${
                          orderActionMessage.isError
                            ? " is-error"
                            : " is-success"
                        }`}
                        role="status"
                      >
                        {orderActionMessage.text}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
