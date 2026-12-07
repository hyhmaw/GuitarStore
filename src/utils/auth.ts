
export type SavedCard = {
  id: string;
  holder: string;
  last4: string;
  expiry: string;
  brand: string;
};

export type User = {
  id: string;
  name: string;
  email: string;
  role?: string;
  managedCategoryId?: number | null;
  phone?: string;
  avatar?: string;
  cards?: SavedCard[];
};

const API_URL = "http://localhost:3000";

const AUTH_KEY = "yoju_user";
const TOKEN_KEY = "yoju_token";

type AuthResponse = {
  user: {
    id: number;
    name: string;
    email: string;
    role: string;
    managedCategoryId: number | null;
  };
  token: string;
};

function saveSession(
  response: AuthResponse,
  extraData: Partial<User> = {}
): User {
const user: User = {
  id: String(response.user.id),
  name: response.user.name,
  email: response.user.email,
  role: response.user.role,
  managedCategoryId: response.user.managedCategoryId,
  ...extraData,
};
  localStorage.setItem(AUTH_KEY, JSON.stringify(user));
  localStorage.setItem(TOKEN_KEY, response.token);

  return user;
}

export function getCurrentUser(): User | null {
  try {
    const user = localStorage.getItem(AUTH_KEY);
    return user ? (JSON.parse(user) as User) : null;
  } catch {
    return null;
  }
}

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function isAuthenticated(): boolean {
  return Boolean(getCurrentUser() && getAuthToken());
}

export async function registerUser(
  user: User,
  password: string
): Promise<User> {
  const response = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: user.name,
      email: user.email,
      password,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Registration failed.");
  }

  return saveSession(data as AuthResponse, {
    phone: user.phone,
    avatar: user.avatar,
  });
}

export async function loginUser(
  email: string,
  password: string
): Promise<User> {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      password,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Invalid email or password.");
  }

  return saveSession(data as AuthResponse);
}

export async function getAuthenticatedUser(): Promise<User | null> {
  const token = getAuthToken();

  if (!token) {
    return null;
  }

  try {
    const response = await fetch(`${API_URL}/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      logoutUser();
      return null;
    }

    const data = await response.json();

    const currentUser = getCurrentUser();

    return saveSession(
      {
        user: data.user,
        token,
      },
      {
        managedCategoryId: currentUser?.managedCategoryId,
        phone: currentUser?.phone,
        avatar: currentUser?.avatar,
        cards: currentUser?.cards,
      }
    );
  } catch {
    return getCurrentUser();
  }
}

export function updateCurrentUser(
  updatedData: Partial<User>
): User | null {
  const currentUser = getCurrentUser();

  if (!currentUser) {
    return null;
  }

  const updatedUser: User = {
    ...currentUser,
    ...updatedData,
  };

  localStorage.setItem(AUTH_KEY, JSON.stringify(updatedUser));

  return updatedUser;
}

export function addPaymentCard(
  card: Omit<SavedCard, "id">
): User | null {
  const currentUser = getCurrentUser();

  if (!currentUser) {
    return null;
  }

  const updatedUser: User = {
    ...currentUser,
    cards: [
      ...(currentUser.cards ?? []),
      {
        ...card,
        id: crypto.randomUUID(),
      },
    ],
  };

  localStorage.setItem(AUTH_KEY, JSON.stringify(updatedUser));

  return updatedUser;
}

export function removePaymentCard(cardId: string): User | null {
  const currentUser = getCurrentUser();

  if (!currentUser) {
    return null;
  }

  const updatedUser: User = {
    ...currentUser,
    cards: (currentUser.cards ?? []).filter(
      (card) => card.id !== cardId
    ),
  };

  localStorage.setItem(AUTH_KEY, JSON.stringify(updatedUser));

  return updatedUser;
}

export function logoutUser(): void {
  const token = getAuthToken();

  if (token) {
    fetch(`${API_URL}/auth/logout`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }).catch(() => {});
  }

  localStorage.removeItem(AUTH_KEY);
  localStorage.removeItem(TOKEN_KEY);
}
