
import { useCallback, useEffect } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import "../styles/ImageGallery.css";

type ImageGalleryModalProps = {
  images: string[];
  productName: string;
  activeIndex: number;
  onChange: (index: number) => void;
  onClose: () => void;
};

export default function ImageGalleryModal({
  images,
  productName,
  activeIndex,
  onChange,
  onClose,
}: ImageGalleryModalProps) {
  const hasMultipleImages = images.length > 1;

  const showPrevious = useCallback(() => {
    onChange((activeIndex - 1 + images.length) % images.length);
  }, [activeIndex, images.length, onChange]);

  const showNext = useCallback(() => {
    onChange((activeIndex + 1) % images.length);
  }, [activeIndex, images.length, onChange]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft" && hasMultipleImages) showPrevious();
      if (event.key === "ArrowRight" && hasMultipleImages) showNext();
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [hasMultipleImages, onClose, showNext, showPrevious]);

  if (images.length === 0) return null;

  return (
    <div
      className="image-gallery-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="image-gallery-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`${productName} image gallery`}
      >
        <button
          className="image-gallery-close"
          type="button"
          onClick={onClose}
          aria-label="Close gallery"
        >
          <X size={25} />
        </button>

        <div className="image-gallery-viewer">
          {hasMultipleImages && (
            <button
              className="image-gallery-arrow image-gallery-arrow-left"
              type="button"
              onClick={showPrevious}
              aria-label="Previous image"
            >
              <ChevronLeft size={30} />
            </button>
          )}

          <img
            className="image-gallery-large-image"
            src={images[activeIndex]}
            alt={`${productName} — image ${activeIndex + 1}`}
          />

          {hasMultipleImages && (
            <button
              className="image-gallery-arrow image-gallery-arrow-right"
              type="button"
              onClick={showNext}
              aria-label="Next image"
            >
              <ChevronRight size={30} />
            </button>
          )}
        </div>

        <div className="image-gallery-counter">
          {activeIndex + 1} / {images.length}
        </div>

        {hasMultipleImages && (
          <div className="image-gallery-thumbnails">
            {images.map((image, index) => (
              <button
                key={`${image}-${index}`}
                type="button"
                className={`image-gallery-thumbnail ${
                  index === activeIndex ? "active" : ""
                }`}
                onClick={() => onChange(index)}
                aria-label={`Show image ${index + 1}`}
                aria-current={index === activeIndex ? "true" : undefined}
              >
                <img src={image} alt="" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
