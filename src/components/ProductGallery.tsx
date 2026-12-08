
import { useState } from "react";
import ImageGalleryModal from "./ImageGalleryModal";
import "../styles/ImageGallery.css";

type ProductGalleryProps = {
  images: string[];
  productName: string;
};

export default function ProductGallery({
  images,
  productName,
}: ProductGalleryProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const openGallery = (index: number) => {
    setActiveIndex(index);
    setIsOpen(true);
  };

  return (
    <>
      <div className="product-gallery">
        <button
          className="product-main-image"
          type="button"
          onClick={() => images.length > 0 && openGallery(0)}
          disabled={images.length === 0}
          aria-label="Enlarge product image"
        >
          {images.length > 0 ? (
            <img src={images[0]} alt={productName} />
          ) : (
            <span className="product-no-image">NO IMAGE AVAILABLE</span>
          )}
        </button>

        <button
          className="product-gallery-button"
          type="button"
          onClick={() => openGallery(0)}
          disabled={images.length === 0}
        >
          IMAGE GALLERY
        </button>

        <div className="product-additional-images">
          {images.slice(1).map((image, index) => (
            <button
              className="product-additional-image"
              key={`${image}-${index}`}
              type="button"
              onClick={() => openGallery(index + 1)}
              aria-label={`Enlarge product image ${index + 2}`}
            >
              <img
                src={image}
                alt={`${productName} view ${index + 2}`}
              />
            </button>
          ))}
        </div>
      </div>

      {isOpen && (
        <ImageGalleryModal
          images={images}
          productName={productName}
          activeIndex={activeIndex}
          onChange={setActiveIndex}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
}
