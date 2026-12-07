
export type ProductCategory = {
  id: number;
  name: string;
};

export type ProductSpecifications = Record<string, string>;

export type Product = {
  id: number;
  name: string;
  description: string;
  price: number;
  stockQuantity: number;
  isLimited: boolean;
  specifications: ProductSpecifications | null;
  categoryId: number;
  category?: ProductCategory;
  images: string[];
  tags?: string[];
  createdAt?: string;
  updatedAt?: string;
};
