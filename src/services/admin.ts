
import { getAuthToken } from "../utils/auth";

const API_URL = "http://localhost:3000";

export type AdminCategory = {
  id: number;
  name: string;
  productCount: number;
  managerCount: number;
};

export type AdminManager = {
  id: number;
  name: string;
  email: string;
  managedCategoryId: number | null;
  categoryName: string | null;
};

export type SalesReport = {
  ordersCount: number;
  totalRevenue: number;
  daily: {
    date: string;
    orders: number;
    revenue: number;
  }[];
};

async function adminRequest<T>(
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
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || data.error || `Request failed: ${response.status}`
    );
  }

  return data as T;
}

export async function getAdminCategories() {
  return adminRequest<{ categories?: AdminCategory[]; items?: AdminCategory[] }>(
    "/admin/categories"
  );
}

export async function createCategory(name: string) {
  return adminRequest("/admin/categories", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export async function updateCategory(id: number, name: string) {
  return adminRequest(`/admin/categories/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ name }),
  });
}

export async function deleteCategory(id: number) {
  return adminRequest(`/admin/categories/${id}`, {
    method: "DELETE",
  });
}

export async function getAdminManagers() {
  return adminRequest<{ managers?: AdminManager[]; items?: AdminManager[] }>(
    "/admin/managers"
  );
}

export async function createManager(data: {
  name: string;
  email: string;
  password: string;
  categoryId: number;
}) {
  return adminRequest("/admin/managers", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateManager(
  id: number,
  data: {
    name: string;
    email: string;
    categoryId: number;
    password?: string;
  }
) {
  return adminRequest(`/admin/managers/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function deleteManager(id: number) {
  return adminRequest(`/admin/managers/${id}`, {
    method: "DELETE",
  });
}

export async function getSalesReport(
  from: string,
  to: string
) {
  return adminRequest<SalesReport>(
    `/admin/reports/sales?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
  );
}
