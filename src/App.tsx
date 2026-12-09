
import { useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import type { ReactNode } from "react";

import PageMeta from "./components/PageMeta";
import Layout from "./components/Layout";

import Cart from "./pages/Cart";
import Home from "./pages/Home";
import About from "./pages/About";
import Contacts from "./pages/Contacts";
import NotFound from "./pages/NotFound";
import Catalog from "./pages/Catalog";
import LimitedCatalog from "./pages/LimitedCatalog";
import Product from "./pages/Product";
import Auth from "./pages/Auth";
import Account from "./pages/Account";
import Checkout from "./pages/Checkout";
import Reviews from "./pages/Reviews";
import Admin from "./pages/Admin";
import Manager from "./pages/Manager";
import ResetPassword from "./pages/ResetPassword";
import { getAuthenticatedUser } from "./utils/auth";

import { getCurrentUser } from "./utils/auth";

import "./App.css";

type UserRole = "administrator" | "manager" | "customer";

function getRoleHome(role?: string) {
  switch (role) {
    case "administrator":
      return "/admin";
    case "manager":
      return "/manager";
    default:
      return "/account";
  }
}

function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: ReactNode;
  allowedRoles?: UserRole[];
}) {
  const user = getCurrentUser();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role as UserRole)) {
    return <Navigate to={getRoleHome(user.role)} replace />;
  }

  return children;
}

function GuestRoute({ children }: { children: ReactNode }) {
  const user = getCurrentUser();

  if (user) {
    return <Navigate to={getRoleHome(user.role)} replace />;
  }

  return children;
}

export default function App() {
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("theme") === "dark";
  });

const [authChecked, setAuthChecked] = useState(false);

useEffect(() => {
  let cancelled = false;

  const checkAuth = async () => {
    try {
      await getAuthenticatedUser();
    } finally {
      if (!cancelled) {
        setAuthChecked(true);
      }
    }
  };

  checkAuth();

  return () => {
    cancelled = true;
  };
}, []);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode
      ? "dark"
      : "light";

    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  const toggleTheme = () => {
    setDarkMode((prev) => !prev);
  };

  if (!authChecked) {
  return (
    <div className="app-loading">
      <p>LOADING...</p>
    </div>
  );
}

  return (
    <div className={`app ${darkMode ? "dark-mode" : ""}`}>
      <PageMeta />

      <Routes>
        <Route
          element={
            <Layout
              darkMode={darkMode}
              onToggleTheme={toggleTheme}
            />
          }
        >
          {/* MAIN PAGES */}
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/limited" element={<LimitedCatalog />} />
          <Route path="/product/:id" element={<Product />} />
          <Route path="/reviews" element={<Reviews />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />

          {/* AUTHENTICATION */}
          <Route
            path="/register"
            element={
              <GuestRoute>
                <Auth />
              </GuestRoute>
            }
          />

          <Route
            path="/login"
            element={
              <GuestRoute>
                <Auth />
              </GuestRoute>
            }
          />

          {/* PASSWORD RECOVERY */}
          <Route
            path="/reset-password"
            element={<ResetPassword />}
          />

          {/* CUSTOMER */}
          <Route
            path="/account"
            element={
              <ProtectedRoute allowedRoles={["customer"]}>
                <Account />
              </ProtectedRoute>
            }
          />

          {/* MANAGER */}
          <Route
            path="/manager"
            element={
              <ProtectedRoute allowedRoles={["manager"]}>
                <Manager />
              </ProtectedRoute>
            }
          />

          {/* ADMINISTRATOR */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={["administrator"]}>
                <Admin />
              </ProtectedRoute>
            }
          />

          {/* 404 */}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </div>
  );
}
