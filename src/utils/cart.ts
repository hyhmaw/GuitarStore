
import type { Product } from "../types/product";

export type CartItem = {
  product: Product;
  quantity: number;
};

const CART_KEY = "yoju_cart";

export function getCart(): CartItem[] {
  try {
    const parsed = JSON.parse(
      localStorage.getItem(CART_KEY) || "[]"
    );

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item): item is CartItem =>
        item &&
        item.product &&
        typeof item.product.id === "number" &&
        typeof item.quantity === "number" &&
        Number.isFinite(item.quantity) &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

export function setCart(cart: CartItem[]): void {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  notifyCartUpdated();
}

export function addToCart(product: Product): boolean {
  if (product.stockQuantity <= 0) return false;

  const cart = getCart();

  const existingItem = cart.find(
    (item) => item.product.id === product.id
  );

  if (existingItem) {
    if (existingItem.quantity >= product.stockQuantity) {
      return false;
    }

    existingItem.quantity += 1;
    existingItem.product = product;
  } else {
    cart.push({ product, quantity: 1 });
  }

  setCart(cart);
  return true;
}

export function updateCartQuantity(
  productId: number,
  quantity: number
): void {
  const cart = getCart();

  const updatedCart = cart
    .map((item) => {
      if (item.product.id !== productId) return item;

      if (
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        item.product.stockQuantity <= 0
      ) {
        return null;
      }

      return {
        ...item,
        quantity: Math.min(
          Math.floor(quantity),
          item.product.stockQuantity
        ),
      };
    })
    .filter((item): item is CartItem => item !== null);

  setCart(updatedCart);
}

export function removeFromCart(productId: number): void {
  const cart = getCart().filter(
    (item) => item.product.id !== productId
  );

  setCart(cart);
}

export function clearCart(): void {
  localStorage.removeItem(CART_KEY);
  notifyCartUpdated();
}

function notifyCartUpdated(): void {
  window.dispatchEvent(new Event("cartUpdated"));
}
