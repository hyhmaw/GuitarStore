
import { getAuthToken } from "../utils/auth";
import type { Product } from "../types/product";

const API_URL = "http://localhost:3000";

export type ManagerProductInput = {
  name: string;
  description: string;
  price: number; // В центах
  stockQuantity: number;
  isLimited: boolean;
  specifications: Record<string, string> | null;
};

export type ManagerOrderItem = {
  id: number;
  productId: number;
  productName: string;
  quantity: number;
  priceAtPurchase: number; // В центах
};

export type ManagerOrder = {
  id: number;
  status: string;
  deliveryAddress: string;
  totalPrice: number; // В центах
  createdAt: string;
  customerName: string;
  customerEmail: string;
  items: ManagerOrderItem[];
};

export type ManagerReview = {
  id: number;
  rating: number;
  comment: string;
  hasComplaint: boolean;
  isHidden: boolean;
  createdAt: string;
  customerName: string;
  productId: number;
  productName: string;
};

type ManagerProductsResponse = {
  items: Product[];
};

type ManagerOrdersResponse = {
  items: ManagerOrder[];
};

type ManagerReviewsResponse = {
  items: ManagerReview[];
};

async function managerRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();

  if (!token) {
    throw new Error("You are not authorized. Please log in again.");
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body
        ? { "Content-Type": "application/json" }
        : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message ||
        data.error ||
        `Request failed: ${response.status}`
    );
  }

  return data as T;
}

// PRODUCTS

export async function getManagerProducts(): Promise<ManagerProductsResponse> {
  return managerRequest<ManagerProductsResponse>(
    "/manager/products"
  );
}

export async function createManagerProduct(
  product: ManagerProductInput
) {
  return managerRequest<{ message: string; id: number }>(
    "/manager/products",
    {
      method: "POST",
      body: JSON.stringify(product),
    }
  );
}

export async function updateManagerProduct(
  id: number,
  product: ManagerProductInput
) {
  return managerRequest<{ message: string }>(
    `/manager/products/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(product),
    }
  );
}

export async function deleteManagerProduct(id: number) {
  return managerRequest<{ message: string }>(
    `/manager/products/${id}`,
    {
      method: "DELETE",
    }
  );
}

// PRODUCT IMAGES

export async function uploadManagerProductImage(
  productId: number,
  fileName: string,
  mimeType: string,
  data: string
) {
  return managerRequest<{
    message: string;
    item: {
      id: number;
      imageUrl: string;
      sortOrder: number;
    };
  }>(`/manager/products/${productId}/images`, {
    method: "POST",
    body: JSON.stringify({
      fileName,
      mimeType,
      data,
    }),
  });
}

export async function deleteManagerProductImage(
  productId: number,
  imageId: number
) {
  return managerRequest<{ message: string }>(
    `/manager/products/${productId}/images/${imageId}`,
    {
      method: "DELETE",
    }
  );
}

// ORDERS

export async function getManagerOrders(): Promise<ManagerOrdersResponse> {
  return managerRequest<ManagerOrdersResponse>(
    "/manager/orders"
  );
}

export async function updateManagerOrderStatus(
  id: number,
  status: "packed" | "shipped"
) {
  return managerRequest<{ message: string; status: string }>(
    `/manager/orders/${id}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
}

// REPORTED REVIEWS

export async function getReportedReviews(): Promise<ManagerReviewsResponse> {
  return managerRequest<ManagerReviewsResponse>(
    "/manager/reviews/reported"
  );
}

export async function hideManagerReview(id: number) {
  return managerRequest<{ message: string }>(
    `/manager/reviews/${id}/hide`,
    {
      method: "PATCH",
    }
  );
}
