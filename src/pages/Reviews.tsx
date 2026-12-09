
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";

import type { Product as ProductType } from "../types/product";
import { getProducts } from "../services/productService";
import {
  getProductReviews,
  createProductReview,
  reportProductReview,
  type ApiReview,
} from "../services/reviewService";
import { getCurrentUser } from "../utils/auth";

import "../styles/Reviews.css";

type Review = {
  id: string;
  productId: number;
  productName: string;
  userName: string;
  rating: number;
  text: string;
  date: string;
};

function mapApiReview(
  review: ApiReview,
  productId: number,
  productName: string
): Review {
  return {
    id: String(review.id),
    productId,
    productName,
    userName: review.userName,
    rating: review.rating,
    text: review.comment,
    date: review.createdAt,
  };
}

export default function Reviews() {
  const location = useLocation();
  const currentUser = getCurrentUser();

  const initialProductId = (
    location.state as { productId?: number } | null
  )?.productId;

  const [products, setProducts] = useState<ProductType[]>([]);

  const [selectedProductId, setSelectedProductId] = useState<
    number | ""
  >(initialProductId ?? "");

  const [reviews, setReviews] = useState<Review[]>([]);

  const [rating, setRating] = useState<number | null>(null);
  const [reviewText, setReviewText] = useState("");

  const [filterRating, setFilterRating] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest");

  const [loading, setLoading] = useState(true);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reportingReviewId, setReportingReviewId] = useState<string | null>(null);
  const [reportedReviewIds, setReportedReviewIds] = useState<string[]>([]);
  const [reportFeedback, setReportFeedback] = useState<{
    reviewId: string;
    text: string;
    isError: boolean;
  } | null>(null);

  const [error, setError] = useState("");
  const [reviewsLoadError, setReviewsLoadError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Load products.
  useEffect(() => {
    let cancelled = false;

    getProducts()
      .then((data) => {
        if (cancelled) return;

        setProducts(data);

        if (
          initialProductId &&
          data.some((item) => item.id === initialProductId)
        ) {
          setSelectedProductId(initialProductId);
        } else if (data.length > 0) {
          setSelectedProductId(data[0].id);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Unable to load products. Please try again later.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialProductId]);

  const selectedProduct = products.find(
    (product) => product.id === selectedProductId
  );
  const reviewProductId = selectedProduct?.id;
  const reviewProductName = selectedProduct?.name;

  // Load reviews for the selected product.
  useEffect(() => {
    if (reviewProductId === undefined || reviewProductName === undefined) {
      return;
    }

    let cancelled = false;

    Promise.resolve()
      .then(() => {
        if (cancelled) return undefined;

        setReviewsLoading(true);
        setReviewsLoadError("");
        setReviews([]);
        return getProductReviews(reviewProductId);
      })
      .then((data) => {
        if (cancelled || !data) return;

        setReviews(
          data.map((review) =>
            mapApiReview(
              review,
              reviewProductId,
              reviewProductName
            )
          )
        );
      })
      .catch((requestError: unknown) => {
        if (cancelled) return;

        setReviews([]);
        setReviewsLoadError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load reviews."
        );
      })
      .finally(() => {
        if (!cancelled) {
          setReviewsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reviewProductId, reviewProductName]);

  const productReviews = useMemo(
    () =>
      selectedProduct &&
      reviews.every((review) => review.productId === selectedProduct.id)
        ? reviews
        : [],
    [selectedProduct, reviews]
  );

  const ratedReviews = productReviews.filter(
    (review) => review.rating !== null
  );

  const averageRating =
    ratedReviews.length > 0
      ? ratedReviews.reduce(
          (sum, review) => sum + review.rating,
          0
        ) / ratedReviews.length
      : 0;

  const visibleReviews = useMemo(() => {
    let result = [...productReviews];

    if (filterRating !== "all") {
      result = result.filter(
        (review) => review.rating === Number(filterRating)
      );
    }

    result.sort((a, b) => {
      if (sortOrder === "oldest") {
        return (
          new Date(a.date).getTime() -
          new Date(b.date).getTime()
        );
      }

      if (sortOrder === "highest") {
        return b.rating - a.rating;
      }

      if (sortOrder === "lowest") {
        return a.rating - b.rating;
      }

      return (
        new Date(b.date).getTime() -
        new Date(a.date).getTime()
      );
    });

    return result;
  }, [productReviews, filterRating, sortOrder]);

  const handleReportReview = async (review: Review) => {
    if (!currentUser || currentUser.role !== "customer") {
      setReportFeedback({
        reviewId: review.id,
        text: "Please sign in as a customer to report a review.",
        isError: true,
      });
      return;
    }

    if (reportedReviewIds.includes(review.id)) return;

    if (!window.confirm("Are you sure you want to report this review?")) {
      return;
    }

    setReportingReviewId(review.id);
    setReportFeedback(null);

    try {
      await reportProductReview(Number(review.id));
      setReportedReviewIds((previous) => [...previous, review.id]);
      setReportFeedback({
        reviewId: review.id,
        text: "Review reported. Thank you for your feedback.",
        isError: false,
      });
    } catch (requestError: unknown) {
      setReportFeedback({
        reviewId: review.id,
        text:
          requestError instanceof Error
            ? requestError.message
            : "Could not report this review.",
        isError: true,
      });
    } finally {
      setReportingReviewId(null);
    }
  };

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setError("");
    setSuccessMessage("");

    if (!currentUser) {
      setError("Please sign in to write a review.");
      return;
    }

    if (currentUser.role !== "customer") {
      setError("Only customers can write reviews.");
      return;
    }

    if (!selectedProduct) {
      setError("Please select a product.");
      return;
    }

    if (rating === null || rating < 1 || rating > 5) {
      setError("Please select a rating from 1 to 5 stars.");
      return;
    }

    if (!reviewText.trim()) {
      setError("Please enter your review.");
      return;
    }

    try {
      setSubmitting(true);

      await createProductReview(
        selectedProduct.id,
        rating,
        reviewText.trim()
      );

      // Reload reviews from the backend.
      const updatedReviews = await getProductReviews(
        selectedProduct.id
      );

      setReviews(
        updatedReviews.map((review) =>
          mapApiReview(
            review,
            selectedProduct.id,
            selectedProduct.name
          )
        )
      );

      setReviewText("");
      setRating(null);
      setError("");
      setSuccessMessage("Your review has been added.");
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not submit your review."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <main className="reviews-page">Loading...</main>;
  }

  if (error && products.length === 0) {
    return (
      <main className="reviews-page">
        <p className="reviews-error">{error}</p>
      </main>
    );
  }

  return (
    <main className="reviews-page">
      <div className="reviews-container">
        <h1 className="reviews-heading">REVIEWS</h1>

        <div className="reviews-layout">
          <section className="reviews-list-section">
            <div className="reviews-list-header">
              <div>
                <h2>CUSTOMER REVIEWS</h2>
                <p className="reviews-subtitle">
                  Opinions and experiences from our customers
                </p>
              </div>

              <div className="reviews-summary">
                <span className="reviews-average">
                  {ratedReviews.length > 0
                    ? averageRating.toFixed(1)
                    : "—"}
                </span>

                <div>
                  <div className="reviews-summary-stars">
                    {ratedReviews.length > 0
                      ? "★".repeat(Math.round(averageRating)) +
                        "☆".repeat(5 - Math.round(averageRating))
                      : "☆☆☆☆☆"}
                  </div>

                  <span>
                    {productReviews.length}{" "}
                    {productReviews.length === 1
                      ? "review"
                      : "reviews"}
                  </span>
                </div>
              </div>
            </div>

            <div className="reviews-controls">
              <label>
                <span>RATING</span>

                <select
                  value={filterRating}
                  onChange={(event) =>
                    setFilterRating(event.target.value)
                  }
                >
                  <option value="all">All ratings</option>
                  <option value="5">5 stars</option>
                  <option value="4">4 stars</option>
                  <option value="3">3 stars</option>
                  <option value="2">2 stars</option>
                  <option value="1">1 star</option>
                </select>
              </label>

              <label>
                <span>SORT BY</span>

                <select
                  value={sortOrder}
                  onChange={(event) =>
                    setSortOrder(event.target.value)
                  }
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="highest">Highest rating</option>
                  <option value="lowest">Lowest rating</option>
                </select>
              </label>
            </div>

            <div className="reviews-list">
              {reviewsLoading ? (
                <p>Loading reviews...</p>
              ) : reviewsLoadError ? (
                <p className="reviews-error">
                  {reviewsLoadError}
                </p>
              ) : visibleReviews.length > 0 ? (
                visibleReviews.map((review) => (
                  <article
                    className="review-card"
                    key={review.id}
                  >
                    <div className="review-card-header">
                      <div>
                        <h3>{review.userName}</h3>

                        <span className="review-date">
                          {new Date(
                            review.date
                          ).toLocaleDateString()}
                        </span>
                      </div>

                      <span className="review-rating">
                        {"★".repeat(review.rating)}
                        {"☆".repeat(5 - review.rating)}
                      </span>
                    </div>

                    <p className="review-text">
                      {review.text}
                    </p>

                    <div className="review-card-footer">
                      <span className="review-product-name">
                        {review.productName}
                      </span>

                      {currentUser?.role === "customer" && (
                        <button
                          type="button"
                          className="review-report-button"
                          onClick={() => void handleReportReview(review)}
                          disabled={
                            reportingReviewId !== null ||
                            reportedReviewIds.includes(review.id)
                          }
                        >
                          {reportingReviewId === review.id
                            ? "REPORTING..."
                            : reportedReviewIds.includes(review.id)
                              ? "REPORTED"
                              : "REPORT REVIEW"}
                        </button>
                      )}
                    </div>

                    {reportFeedback?.reviewId === review.id && (
                      <p
                        className={`review-report-feedback${
                          reportFeedback.isError ? " is-error" : " is-success"
                        }`}
                        role="status"
                      >
                        {reportFeedback.text}
                      </p>
                    )}
                  </article>
                ))
              ) : (
                <div className="reviews-empty">
                  <h3>NO REVIEWS YET</h3>
                  <p>
                    Be the first to share your experience
                    with this guitar.
                  </p>
                </div>
              )}
            </div>
          </section>

          <aside className="reviews-sidebar">
            <section className="reviews-product">
              <h2>PRODUCT INFORMATION</h2>

              <label className="reviews-product-select">
                <span>SELECT PRODUCT</span>

                <select
                  value={selectedProductId}
                  onChange={(event) => {
                    setSelectedProductId(
                      event.target.value
                        ? Number(event.target.value)
                        : ""
                    );
                    setError("");
                    setSuccessMessage("");
                  }}
                >
                  {products.map((product) => (
                    <option
                      key={product.id}
                      value={product.id}
                    >
                      {product.name}
                    </option>
                  ))}
                </select>
              </label>

              {selectedProduct && (
                <div className="reviews-product-details">
                  {selectedProduct.images?.[0] && (
                    <img
                      src={selectedProduct.images[0]}
                      alt={selectedProduct.name}
                    />
                  )}

                  <h3>{selectedProduct.name}</h3>

                  <p>
                    {typeof selectedProduct.price === "number"
                      ? `${(selectedProduct.price / 100).toLocaleString(
                          "en-EU"
                        )} €`
                      : selectedProduct.price}
                  </p>

                  <Link
                    to={`/product/${selectedProduct.id}`}
                    className="reviews-product-link"
                  >
                    VIEW PRODUCT
                  </Link>
                </div>
              )}
            </section>

            <section className="reviews-form-section">
              <h2>WRITE A REVIEW</h2>

              {!currentUser ? (
                <div className="reviews-login-message">
                  <p>
                    You need to sign in to leave a review.
                  </p>
                  <Link to="/login">SIGN IN</Link>
                </div>
              ) : currentUser.role !== "customer" ? (
                <div className="reviews-login-message">
                  <p>
                    Only customers can leave product reviews.
                  </p>
                </div>
              ) : (
                <form
                  className="reviews-form"
                  onSubmit={handleSubmit}
                >
                  <p className="reviews-purchase-notice">
                    Only customers with a shipped order can review this product.
                    You can submit one review per product.
                  </p>

                  <label className="reviews-rating-label">
                    RATING <span>(REQUIRED)</span>
                  </label>

                  <div className="reviews-rating-picker">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        type="button"
                        key={value}
                        className={
                          value <= (rating || 0) ? "active" : ""
                        }
                        onClick={() => setRating(value)}
                        aria-label={`Rate ${value} out of 5`}
                        aria-pressed={rating === value}
                      >
                        ★
                      </button>
                    ))}
                  </div>

                  <label htmlFor="review-text">
                    YOUR REVIEW
                  </label>

                  <textarea
                    id="review-text"
                    value={reviewText}
                    onChange={(event) =>
                      setReviewText(event.target.value)
                    }
                    placeholder="Share your experience with this guitar..."
                    rows={6}
                    required
                    maxLength={2000}
                  />

                  {error && (
                    <p className="reviews-error">{error}</p>
                  )}

                  {successMessage && (
                    <p className="reviews-success">
                      {successMessage}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="reviews-submit-button"
                    disabled={
                      !selectedProduct ||
                      rating === null ||
                      !reviewText.trim() ||
                      submitting
                    }
                  >
                    {submitting
                      ? "SUBMITTING..."
                      : "SUBMIT REVIEW"}
                  </button>
                </form>
              )}
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
