
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import ProductCard from "../components/ProductCard";
import type { Product } from "../types/product";
import { getProducts } from "../services/productService";
import "../styles/LimitedCatalog.css";
import ProductFilters, {
  type FilterValues,
} from "../components/ProductFilter";

type SortOption = "default" | "price-asc" | "price-desc";

const MAIN_CATALOG_LIMIT = 12;
const PRODUCTS_PER_PAGE = 12;

export default function LimitedCatalog() {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortOption>("default");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [page, setPage] = useState(1);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const [filters, setFilters] = useState<FilterValues>({
    categories: [],
    shapes: [],
    colors: [],
    availability: [],
    minPrice: "",
    maxPrice: "",
  });

  const limitedSectionRef = useRef<HTMLElement>(null);

  // Загрузка товаров
  useEffect(() => {
    getProducts()
      .then(setProducts)
      .catch(() =>
        setError("Unable to load products. Please try again later.")
      )
      .finally(() => setLoading(false));
  }, []);

  // Отслеживание прокрутки страницы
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

  // Возврат в начало страницы
  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Исключаем аксессуары, сохраняя порядок сервера
  const guitarProducts = useMemo(
    () =>
      products.filter((product) =>
        /guitar|bass/i.test(product.category?.name ?? "")
      ),
    [products]
  );

  // Все товары после первых 12 относятся к Limited
  const limitedBaseProducts = useMemo(
    () => guitarProducts.slice(MAIN_CATALOG_LIMIT),
    [guitarProducts]
  );

  // Поиск, фильтрация и сортировка
  const limitedProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    const filtered = limitedBaseProducts.filter((product) => {
      const matchesSearch =
        product.name.toLowerCase().includes(normalizedSearch) ||
        product.description.toLowerCase().includes(normalizedSearch);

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
  }, [limitedBaseProducts, search, sort, filters]);

  // Пагинация
  const totalPages = Math.ceil(
    limitedProducts.length / PRODUCTS_PER_PAGE
  );

  const currentPage = Math.min(
    page,
    Math.max(1, totalPages)
  );

  const paginatedProducts = useMemo(() => {
    const startIndex = (currentPage - 1) * PRODUCTS_PER_PAGE;

    return limitedProducts.slice(
      startIndex,
      startIndex + PRODUCTS_PER_PAGE
    );
  }, [limitedProducts, currentPage]);

  // Переход между страницами
  const changePage = (nextPage: number) => {
    if (
      nextPage < 1 ||
      nextPage > totalPages ||
      nextPage === currentPage
    ) {
      return;
    }

    setPage(nextPage);

    requestAnimationFrame(() => {
      limitedSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  };

  // Сброс страницы при изменении фильтров
  const handleFiltersChange = (nextFilters: FilterValues) => {
    setFilters(nextFilters);
    setPage(1);
  };

  // Сброс страницы при изменении поиска
  const handleSearchChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    setSearch(event.target.value);
    setPage(1);
  };

  // Сброс страницы при изменении сортировки
  const handleSortChange = (value: SortOption) => {
    setSort(value);
    setPage(1);
  };

  return (
    <main className="limited-page">
      <h1 className="catalog-heading">ALL GUITARS</h1>

      <section
        className="limited-tools"
        aria-label="Product search and filters"
      >
        <ProductFilters
          products={limitedBaseProducts}
          onFiltersChange={handleFiltersChange}
        />

        <input
          className="limited-search"
          type="search"
          placeholder="SEARCH PRODUCTS"
          value={search}
          onChange={handleSearchChange}
          aria-label="Search limited guitars"
        />

        <label className="limited-sort-label">
          SORT BY
          <select
            className="limited-sort"
            value={sort}
            onChange={(event) =>
              handleSortChange(event.target.value as SortOption)
            }
          >
            <option value="default">Default</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select>
        </label>
      </section>

      <section
        className="limited-products-section"
        ref={limitedSectionRef}
      >
        {loading ? (
          <p className="catalog-message">Loading products...</p>
        ) : error ? (
          <p className="catalog-message">{error}</p>
        ) : paginatedProducts.length > 0 ? (
          <>
            <div className="limited-page-grid">
              {paginatedProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <nav
                className="catalog-pagination"
                aria-label="Product pages"
              >
                <button
                  className="catalog-page-arrow"
                  type="button"
                  aria-label="Previous page"
                  disabled={currentPage === 1}
                  onClick={() => changePage(currentPage - 1)}
                >
                  <ChevronLeft />
                </button>

                {Array.from(
                  { length: totalPages },
                  (_, index) => index + 1
                ).map((pageNumber) => (
                  <button
                    key={pageNumber}
                    className={`catalog-page-number ${
                      currentPage === pageNumber ? "active" : ""
                    }`}
                    type="button"
                    aria-current={
                      currentPage === pageNumber
                        ? "page"
                        : undefined
                    }
                    onClick={() => changePage(pageNumber)}
                  >
                    {pageNumber}
                  </button>
                ))}

                <button
                  className="catalog-page-arrow"
                  type="button"
                  aria-label="Next page"
                  disabled={currentPage === totalPages}
                  onClick={() => changePage(currentPage + 1)}
                >
                  <ChevronRight />
                </button>
              </nav>
            )}

            <p className="catalog-page-info">
              Showing {(currentPage - 1) * PRODUCTS_PER_PAGE + 1}–
              {Math.min(
                currentPage * PRODUCTS_PER_PAGE,
                limitedProducts.length
              )}{" "}
              of {limitedProducts.length} products
            </p>
          </>
        ) : (
          <p className="catalog-message">
            No limited models available. Try changing your filters.
          </p>
        )}
      </section>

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
    </main>
  );
}
