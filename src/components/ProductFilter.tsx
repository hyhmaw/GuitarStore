
import { useState } from "react";
import type { Product } from "../types/product";
import type { ReactNode } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import "../styles/ProductFilter.css";

export type FilterValues = {
  categories: number[];
  shapes: string[];
  colors: string[];
  availability: string[];
  minPrice: string;
  maxPrice: string;
};

type ProductFiltersProps = {
  products: Product[];
  onFiltersChange: (filters: FilterValues) => void;
};

export default function ProductFilters({
  products,
  onFiltersChange,
}: ProductFiltersProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [openSections, setOpenSections] = useState<string[]>([]);

  const [selectedCategories, setSelectedCategories] = useState<number[]>([]);
  const [selectedShapes, setSelectedShapes] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedAvailability, setSelectedAvailability] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  const categories = Array.from(
    new Map(
      products.map((product) => [
        product.categoryId,
        {
          id: product.categoryId,
          name: product.category?.name ?? `Category ${product.categoryId}`,
        },
      ])
    ).values()
  ).sort((a, b) => a.name.localeCompare(b.name));

  const shapes = [
    ...new Set(
      products
        .map((product) => product.specifications?.bodyShape)
        .filter((value): value is string => Boolean(value))
    ),
  ].sort();

  const colors = [
    ...new Set(
      products
        .map((product) => product.specifications?.color)
        .filter((value): value is string => Boolean(value))
    ),
  ].sort();

  const notifyFilters = (
    categories: number[],
    shapes: string[],
    colors: string[],
    availability: string[],
    min: string,
    max: string
  ) => {
    onFiltersChange({
      categories,
      shapes,
      colors,
      availability,
      minPrice: min,
      maxPrice: max,
    });
  };

  const toggleSection = (section: string) => {
    setOpenSections((prev) =>
      prev.includes(section)
        ? prev.filter((item) => item !== section)
        : [...prev, section]
    );
  };

  const toggleValue = <T,>(
    value: T,
    selected: T[],
    setSelected: (value: T[]) => void,
    key: "categories" | "shapes" | "colors" | "availability"
  ) => {
    const next = selected.includes(value)
      ? selected.filter((item) => item !== value)
      : [...selected, value];

    setSelected(next);

    notifyFilters(
      key === "categories" ? (next as number[]) : selectedCategories,
      key === "shapes" ? (next as string[]) : selectedShapes,
      key === "colors" ? (next as string[]) : selectedColors,
      key === "availability" ? (next as string[]) : selectedAvailability,
      minPrice,
      maxPrice
    );
  };

  const clearFilters = () => {
    setSelectedCategories([]);
    setSelectedShapes([]);
    setSelectedColors([]);
    setSelectedAvailability([]);
    setMinPrice("");
    setMaxPrice("");

    onFiltersChange({
      categories: [],
      shapes: [],
      colors: [],
      availability: [],
      minPrice: "",
      maxPrice: "",
    });
  };

  const renderOptions = <T,>(
    options: { value: T; label: string }[],
    selected: T[],
    setSelected: (value: T[]) => void,
    key: "categories" | "shapes" | "colors" | "availability"
  ) => (
    <div className="filter-options">
      {options.map((option) => (
        <label className="filter-option" key={String(option.value)}>
          <input
            type="checkbox"
            checked={selected.includes(option.value)}
            onChange={() =>
              toggleValue(option.value, selected, setSelected, key)
            }
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );

  const renderSection = (
    title: string,
    key: string,
    content: ReactNode
  ) => (
    <div className="filter-section">
      <button
        className="filter-section-button"
        type="button"
        onClick={() => toggleSection(key)}
      >
        <span>{title}</span>
        <ChevronDown
          size={16}
          className={
            openSections.includes(key)
              ? "filter-chevron open"
              : "filter-chevron"
          }
        />
      </button>

      {openSections.includes(key) && (
        <div className="filter-section-content">{content}</div>
      )}
    </div>
  );

  return (
    <div className="product-filters">
      <button
        className={`filters-toggle ${isOpen ? "active" : ""}`}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
      >
        <SlidersHorizontal size={15} strokeWidth={1.5} />
        <span>FILTERS</span>
        <ChevronDown
          size={15}
          className={isOpen ? "filter-chevron open" : "filter-chevron"}
        />
      </button>

      {isOpen && (
        <div className="filters-dropdown">
          <div className="filters-dropdown-header">
            <span>FILTERS</span>
            <button type="button" onClick={clearFilters}>
              CLEAR ALL
            </button>
          </div>

          {renderSection(
            "CATEGORY",
            "category",
            renderOptions(
              categories.map((category) => ({
                value: category.id,
                label: category.name,
              })),
              selectedCategories,
              setSelectedCategories,
              "categories"
            )
          )}

          {renderSection(
            "PRICE",
            "price",
            <div className="price-inputs">
              <input
                type="number"
                min="0"
                placeholder="MIN"
                value={minPrice}
                onChange={(e) => {
                  const value = e.target.value;
                  setMinPrice(value);
                  notifyFilters(
                    selectedCategories,
                    selectedShapes,
                    selectedColors,
                    selectedAvailability,
                    value,
                    maxPrice
                  );
                }}
              />
              <span>—</span>
              <input
                type="number"
                min="0"
                placeholder="MAX"
                value={maxPrice}
                onChange={(e) => {
                  const value = e.target.value;
                  setMaxPrice(value);
                  notifyFilters(
                    selectedCategories,
                    selectedShapes,
                    selectedColors,
                    selectedAvailability,
                    minPrice,
                    value
                  );
                }}
              />
            </div>
          )}

          {shapes.length > 0 &&
            renderSection(
              "BODY SHAPE",
              "shape",
              renderOptions(
                shapes.map((shape) => ({ value: shape, label: shape })),
                selectedShapes,
                setSelectedShapes,
                "shapes"
              )
            )}

          {colors.length > 0 &&
            renderSection(
              "COLOR",
              "color",
              renderOptions(
                colors.map((color) => ({ value: color, label: color })),
                selectedColors,
                setSelectedColors,
                "colors"
              )
            )}

          {renderSection(
            "AVAILABILITY",
            "availability",
            renderOptions(
              [
                { value: "In stock", label: "In stock" },
                { value: "Out of stock", label: "Out of stock" },
              ],
              selectedAvailability,
              setSelectedAvailability,
              "availability"
            )
          )}
        </div>
      )}
    </div>
  );
}
