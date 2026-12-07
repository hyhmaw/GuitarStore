
import { useEffect, useMemo, useState } from "react";
import ProductCard from "../components/ProductCard";
import type { Product } from "../types/product";
import { getProducts } from "../services/productService";
import "../styles/LimitedCatalog.css";
import ProductFilters, {
  type FilterValues,
} from "../components/ProductFilter";

type SortOption = "default" | "price-asc" | "price-desc";

export default function LimitedCatalog() {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortOption>("default");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

const [filters, setFilters] = useState<FilterValues>({
  categories: [],
  shapes: [],
  colors: [],
  availability: [],
  minPrice: "",
  maxPrice: "",
});

  useEffect(() => {
    getProducts()
      .then(setProducts)
      .catch(() =>
        setError("Unable to load products. Please try again later.")
      )
      .finally(() => setLoading(false));
  }, []);

 const limitedProducts = useMemo(() => {
  const filtered = products
    .filter((product) => product.isLimited)
      .filter((product) => {
        const matchesSearch = product.name
          .toLowerCase()
          .includes(search.toLowerCase());

        const shape = product.specifications?.bodyShape ?? "";
        const color = product.specifications?.color ?? "";

        const matchesCategory =
  filters.categories.length === 0 ||
  filters.categories.includes(product.categoryId);

        const matchesShape =
          filters.shapes.length === 0 ||
          filters.shapes.includes(shape);

        const matchesColor =
          filters.colors.length === 0 ||
          filters.colors.includes(color);

        const matchesAvailability =
          filters.availability.length === 0 ||
          filters.availability.some((option) =>
            option === "In stock"
              ? product.stockQuantity > 0
              : product.stockQuantity === 0
          );

        const minPrice = filters.minPrice
          ? Number(filters.minPrice) * 100
          : 0;

        const maxPrice = filters.maxPrice
          ? Number(filters.maxPrice) * 100
          : Infinity;

        const matchesPrice =
          product.price >= minPrice &&
          product.price <= maxPrice;

        return (
            matchesCategory &&
  matchesSearch &&
  matchesShape &&
  matchesColor &&
  matchesAvailability &&
  matchesPrice
        );
      });

    if (sort === "price-asc") {
      return [...filtered].sort((a, b) => a.price - b.price);
    }

    if (sort === "price-desc") {
      return [...filtered].sort((a, b) => b.price - a.price);
    }

    return filtered;
  }, [products, search, sort, filters]);

  return (
    <main className="limited-page">
      <h1 className="catalog-heading">LIMITED</h1>

      <section className="limited-tools">
        <ProductFilters
  products={products}
  onFiltersChange={setFilters}
/>

        <input
          className="limited-search"
          type="search"
          placeholder="SEARCH PRODUCTS"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search limited guitars"
        />

        <label className="limited-sort-label">
          SORT BY
          <select
            className="limited-sort"
            value={sort}
            onChange={(event) =>
              setSort(event.target.value as SortOption)
            }
          >
            <option value="default">Default</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select>
        </label>
      </section>

      {loading ? (
        <p className="catalog-message">Loading products...</p>
      ) : error ? (
        <p className="catalog-message">{error}</p>
      ) : limitedProducts.length > 0 ? (
        <div className="limited-page-grid">
          {limitedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <p className="catalog-message">No limited models available.</p>
      )}
    </main>
  );
}
