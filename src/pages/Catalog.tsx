
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { TouchEvent, TransitionEvent } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  ArrowUp,
} from "lucide-react";
import ProductCard from "../components/ProductCard";
import type { Product } from "../types/product";
import { getProducts } from "../services/productService";
import "../styles/Catalog.css";
import ProductFilters, {
  type FilterValues,
} from "../components/ProductFilter";

type SortOption = "default" | "price-asc" | "price-desc";

const ELECTRIC_GUITARS_CATEGORY_ID = 1;
const PRODUCTS_PER_PAGE = 12;

export default function Catalog() {
  const [filters, setFilters] = useState<FilterValues>({
    categories: [],
    shapes: [],
    colors: [],
    availability: [],
    minPrice: "",
    maxPrice: "",
  });

  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortOption>("default");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [page, setPage] = useState(1);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const [flagshipIndex, setFlagshipIndex] = useState(0);
  const [visibleCount, setVisibleCount] = useState(4);
  const [sliderTransition, setSliderTransition] = useState(true);
  const [sliderOffset, setSliderOffset] = useState(0);

  const sliderTrackRef = useRef<HTMLDivElement>(null);
  const limitedSectionRef = useRef<HTMLElement>(null);
  const touchStartX = useRef(0);
  const isResetting = useRef(false);

  // Количество видимых карточек флагманского слайдера
  useEffect(() => {
    const updateVisibleCount = () => {
      if (window.innerWidth <= 600) {
        setVisibleCount(1);
      } else if (window.innerWidth <= 900) {
        setVisibleCount(2);
      } else {
        setVisibleCount(4);
      }
    };

    updateVisibleCount();
    window.addEventListener("resize", updateVisibleCount);

    return () => {
      window.removeEventListener("resize", updateVisibleCount);
    };
  }, []);

  // Загрузка товаров
  useEffect(() => {
    getProducts()
      .then(setProducts)
      .catch(() =>
        setError("Unable to load products. Please try again later.")
      )
      .finally(() => setLoading(false));
  }, []);

  // Кнопка возврата наверх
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

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // В каталоге показываем все гитары и басы, исключая аксессуары.
  // Категории приходят с сервера вместе с товаром.
  const guitarProducts = useMemo(
    () =>
      products.filter((product) =>
        /guitar|bass/i.test(product.category?.name ?? "")
      ),
    [products]
  );

  // Электрогитары используются отдельно в слайдере флагманских моделей.
  const electricGuitars = useMemo(
    () =>
      guitarProducts.filter(
        (product) => product.categoryId === ELECTRIC_GUITARS_CATEGORY_ID
      ),
    [guitarProducts]
  );

  // Флагманские модели
  const flagshipProducts = useMemo(
    () => electricGuitars.filter((product) => !product.isLimited),
    [electricGuitars]
  );

  // Количество копий с каждой стороны слайдера
  const cloneCount = visibleCount;

  // Бесконечная лента с копиями товаров
  const extendedFlagshipProducts = useMemo(() => {
    const count = flagshipProducts.length;

    if (count <= 1) {
      return flagshipProducts;
    }

    const lastClones = Array.from(
      { length: cloneCount },
      (_, index) => {
        const productIndex =
          ((count - cloneCount + index) % count + count) % count;

        return flagshipProducts[productIndex];
      }
    );

    const firstClones = Array.from(
      { length: cloneCount },
      (_, index) => flagshipProducts[index % count]
    );

    return [
      ...lastClones,
      ...flagshipProducts,
      ...firstClones,
    ];
  }, [flagshipProducts, cloneCount]);

  const currentSliderIndex =
    flagshipProducts.length > 1
      ? flagshipIndex + cloneCount
      : 0;

  // Расчёт смещения слайдера
  useLayoutEffect(() => {
    const track = sliderTrackRef.current;

    if (!track) return;

    const updateOffset = () => {
      const slide = track.querySelector(
        ".flagship-slide"
      ) as HTMLElement | null;

      if (!slide) {
        setSliderOffset(0);
        return;
      }

      const gap =
        parseFloat(getComputedStyle(track).columnGap) || 0;

      const slideWidth = slide.getBoundingClientRect().width;

      setSliderOffset(
        currentSliderIndex * (slideWidth + gap)
      );
    };

    const animationFrame = requestAnimationFrame(updateOffset);
    const observer = new ResizeObserver(updateOffset);

    observer.observe(track);

    const firstSlide = track.querySelector(".flagship-slide");

    if (firstSlide) {
      observer.observe(firstSlide);
    }

    return () => {
      cancelAnimationFrame(animationFrame);
      observer.disconnect();
    };
  }, [currentSliderIndex, extendedFlagshipProducts]);

  // Переключение флагманских моделей
  const moveFlagship = (direction: "prev" | "next") => {
    if (flagshipProducts.length <= 1 || isResetting.current) {
      return;
    }

    setSliderTransition(true);

    setFlagshipIndex((current) =>
      direction === "next" ? current + 1 : current - 1
    );
  };

  // Бесшовный переход между последней и первой карточкой
  const handleSliderTransitionEnd = (
    event: TransitionEvent<HTMLDivElement>
  ) => {
    if (
      event.target !== event.currentTarget ||
      flagshipProducts.length <= 1 ||
      isResetting.current
    ) {
      return;
    }

    if (
      flagshipIndex >= flagshipProducts.length ||
      flagshipIndex < 0
    ) {
      isResetting.current = true;

      setSliderTransition(false);

      setFlagshipIndex(
        flagshipIndex < 0
          ? flagshipProducts.length - 1
          : 0
      );

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setSliderTransition(true);
          isResetting.current = false;
        });
      });
    }
  };

  // Свайп слайдера
  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = event.touches[0].clientX;
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const difference =
      touchStartX.current - event.changedTouches[0].clientX;

    if (Math.abs(difference) < 40) return;

    moveFlagship(difference > 0 ? "next" : "prev");
  };

  // Фильтрация всех гитар и басов каталога.
  const catalogProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    const filtered = guitarProducts.filter((product) => {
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
  }, [guitarProducts, search, sort, filters]);

  // Пагинация каталога
  const totalPages = Math.ceil(
    catalogProducts.length / PRODUCTS_PER_PAGE
  );

  const currentPage = Math.min(page, Math.max(1, totalPages));

  const paginatedProducts = useMemo(() => {
    const startIndex = (currentPage - 1) * PRODUCTS_PER_PAGE;

    return catalogProducts.slice(
      startIndex,
      startIndex + PRODUCTS_PER_PAGE
    );
  }, [catalogProducts, currentPage]);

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

  // При изменении фильтров, поиска или сортировки возвращаемся на первую страницу
  const handleFiltersChange = (nextFilters: FilterValues) => {
    setFilters(nextFilters);
    setPage(1);
  };

  const handleSearchChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    setSearch(event.target.value);
    setPage(1);
  };

  const handleSortChange = (value: SortOption) => {
    setSort(value);
    setPage(1);
  };

  return (
    <main className="catalog-page">
      {/* Флагманские модели — только на первой странице */}
      {currentPage === 1 && (
        <section className="flagship-section">
          <h1 className="catalog-heading">FLAGSHIP MODELS</h1>

          {loading ? (
            <p className="catalog-message">Loading products...</p>
          ) : error ? (
            <p className="catalog-message">{error}</p>
          ) : flagshipProducts.length > 0 ? (
            <div
              className="flagship-slider"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              {flagshipProducts.length > 1 && (
                <button
                  className="flagship-arrow flagship-arrow-left"
                  type="button"
                  aria-label="Previous products"
                  onClick={() => moveFlagship("prev")}
                >
                  <ChevronLeft />
                </button>
              )}

              <div className="flagship-slider-window">
                <div
                  ref={sliderTrackRef}
                  className="flagship-slider-track"
                  onTransitionEnd={handleSliderTransitionEnd}
                  style={{
                    transform: `translateX(-${sliderOffset}px)`,
                    transition: sliderTransition
                      ? "transform 0.5s ease"
                      : "none",
                  }}
                >
                  {extendedFlagshipProducts.map((product, index) => (
                    <div
                      className="flagship-slide"
                      key={`${product.id}-${index}`}
                    >
                      <ProductCard product={product} />
                    </div>
                  ))}
                </div>
              </div>

              {flagshipProducts.length > 1 && (
                <button
                  className="flagship-arrow flagship-arrow-right"
                  type="button"
                  aria-label="Next products"
                  onClick={() => moveFlagship("next")}
                >
                  <ChevronRight />
                </button>
              )}
            </div>
          ) : (
            <p className="catalog-message">
              No flagship models available.
            </p>
          )}

          <div className="catalog-more">
            <div className="catalog-more-desktop">
              MORE
              <span className="catalog-chevron" aria-hidden="true" />
            </div>

            <Link className="catalog-more-mobile" to="/limited">
              MORE
              <span className="catalog-chevron" aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}

      {/* Поиск и фильтры */}
      <section
        className="catalog-toolbar"
        aria-label="Product search and filters"
      >
        <ProductFilters
          products={guitarProducts}
          onFiltersChange={handleFiltersChange}
        />

        <input
          className="catalog-search"
          type="search"
          placeholder="SEARCH PRODUCTS"
          value={search}
          onChange={handleSearchChange}
        />

        <label className="catalog-sort-label">
          SORT BY
          <select
            className="catalog-sort"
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

      <details className="catalog-mobile-filters">
        <summary>FILTERS</summary>

        <label>
          SORT BY
          <select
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
      </details>

      {/* Все гитары и басы */}
      <section
        className="limited-section"
        id="limited"
        ref={limitedSectionRef}
      >
        <h2 className="catalog-heading">ALL GUITARS</h2>

        {loading ? (
          <p className="catalog-message">Loading products...</p>
        ) : error ? (
          <p className="catalog-message">{error}</p>
        ) : paginatedProducts.length > 0 ? (
          <>
            <div className="limited-grid">
              {paginatedProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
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
                      currentPage === pageNumber ? "page" : undefined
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
                catalogProducts.length
              )}{" "}
              of {catalogProducts.length} products
            </p>
          </>
        ) : (
          <p className="catalog-message">
            No guitars found. Try changing your filters.
          </p>
        )}
      </section>

      {/* Возврат в начало страницы */}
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
