
import type { Product } from "../types/product";

const API_URL = "http://localhost:3000";

type ProductsResponse = {
  items: Product[];
};

export async function getProducts(): Promise<Product[]> {
  let response: Response;

  try {
    response = await fetch(`${API_URL}/products`);
  } catch {
    throw new Error(
      "Не удалось подключиться к серверу. Проверь, запущен ли backend."
    );
  }

  if (!response.ok) {
    throw new Error(`Failed to load products: ${response.status}`);
  }

  const data: ProductsResponse = await response.json();

  if (!Array.isArray(data.items)) {
    throw new Error("Invalid products response");
  }

  return data.items;
}

export async function getProductById(id: number): Promise<Product> {
  const products = await getProducts();

  const product = products.find((item) => item.id === id);

  if (!product) {
    throw new Error(`Product with ID ${id} not found`);
  }

  return product;
}
