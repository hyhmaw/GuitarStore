
import { getAuthToken } from "../utils/auth";

const API_URL = "http://localhost:3000";

export type CreateOrderItem = {
  productId: number;
  quantity: number;
};

export type OrderItem = {
  id: number;
  productId: number;
  productName: string;
  quantity: number;
  priceAtPurchase: number;
};

export type CustomerOrder = {
  id: number;
  status: string;
  deliveryAddress: string;
  totalPrice: number;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
};

type OrdersResponse = {
  items: CustomerOrder[];
};

type CreateOrderResponse = {
  message: string;
  orderId: number;
  totalPrice: number;
  status: string;
};

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();

  if (!token) {
    throw new Error("Please sign in to continue.");
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.message || "Something went wrong.");
  }

  return data as T;
}

export async function createOrder(
  items: CreateOrderItem[],
  deliveryAddress: string,
  idempotencyKey: string
): Promise<CreateOrderResponse> {
  return request<CreateOrderResponse>("/customer/orders", {
    method: "POST",
    headers: {
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      items,
      deliveryAddress,
    }),
  });
}

export async function getCustomerOrders(): Promise<CustomerOrder[]> {
  const data = await request<OrdersResponse>("/customer/orders", {
    method: "GET",
  });

  return data.items;
}

export async function cancelOrder(orderId: number): Promise<void> {
  await request(`/customer/orders/${orderId}/cancel`, {
    method: "PATCH",
  });
}
