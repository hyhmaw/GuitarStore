
const API_URL = "http://localhost:3000";

async function recoveryRequest(
  endpoint: string,
  body: Record<string, string>
): Promise<{ message: string }> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });

  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    const responseText = await response.text();
    console.error("Expected JSON, received:", responseText);

    throw new Error(
      "Server returned an invalid response. Check the backend endpoint."
    );
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data;
}

export function requestPasswordReset(email: string) {
  return recoveryRequest("/auth/forgot-password", { email });
}

export function resetPassword(token: string, password: string) {
  return recoveryRequest("/auth/reset-password", { token, password });
}
