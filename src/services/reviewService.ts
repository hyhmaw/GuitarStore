
import { getAuthToken } from "../utils/auth";

const API_URL = "http://localhost:3000";

export type ApiReview = {
  id: number | string;
  rating: number;
  comment: string;
  createdAt: string;
  userName: string;
};

type ReviewsResponse = {
  items: ApiReview[];
};

type ReviewResponse = {
  item: ApiReview;
  message?: string;
};

async function parseResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    throw new Error("Server returned an invalid response.");
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data as T;
}

export async function getProductReviews(
  productId: number
): Promise<ApiReview[]> {
  const response = await fetch(
    `${API_URL}/products/${productId}/reviews`,
    {
      headers: {
        Accept: "application/json",
      },
    }
  );

  const data = await parseResponse<ReviewsResponse>(response);

  return data.items;
}

export async function createProductReview(
  productId: number,
  rating: number,
  comment: string
): Promise<ApiReview> {
  const token = getAuthToken();

  if (!token) {
    throw new Error("Please sign in to write a review.");
  }

  const response = await fetch(
    `${API_URL}/products/${productId}/reviews`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        rating,
        comment,
      }),
    }
  );

  const data = await parseResponse<ReviewResponse>(response);

  return data.item;
}


export async function reportProductReview(
  reviewId: number
): Promise<void> {
  const token = getAuthToken();

  if (!token) {
    throw new Error("Please sign in to report a review.");
  }

  const response = await fetch(`${API_URL}/reviews/${reviewId}/report`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  await parseResponse<{ message: string }>(response);
}
