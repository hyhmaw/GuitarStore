
import logo from "../img/logo.png";
import whiteLogo from "../img/logo-white.png";

import {
  Menu,
  Moon,
  Sun,
  UserRound,
  X,
  ShoppingBag,
} from "lucide-react";

import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

import { getCart } from "../utils/cart";

import "../styles/Header.css";
import SideMenu from "./MobileNav";

type HeaderProps = {
  transparent?: boolean;
  darkMode: boolean;
  onToggleTheme: () => void;
};

export default function Header({
  transparent = false,
  darkMode,
  onToggleTheme,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    const updateCartCount = () => {
      const cart = getCart();

      const total = cart.reduce(
        (sum, item) => sum + item.quantity,
        0
      );

      setCartCount(total);
    };

    updateCartCount();

    window.addEventListener("cartUpdated", updateCartCount);
    window.addEventListener("storage", updateCartCount);

    return () => {
      window.removeEventListener("cartUpdated", updateCartCount);
      window.removeEventListener("storage", updateCartCount);
    };
  }, []);

  return (
    <header
      className={`header ${
        transparent ? "header-transparent" : "header-white"
      }`}
    >
      <button
      aria-controls="mobile-navigation"
        className="header-menu-button"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label={menuOpen ? "Close menu" : "Open menu"}
        aria-expanded={menuOpen}
      >
        {menuOpen ? <X /> : <Menu />}
      </button>

      <Link to="/" className="header-logo" aria-label="YŌJŪ Guitars home">
        <img
          src={transparent || darkMode ? whiteLogo : logo}
          alt="YŌJŪ Guitars Logo"
          className="header-logo-image"
        />
      </Link>

      <div className="header-actions">
        <button
          className="header-theme-button"
          onClick={onToggleTheme}
          aria-label={darkMode ? "Switch to light theme" : "Switch to dark theme"}
        >
          {darkMode ? <Sun /> : <Moon />}
        </button>

        <Link to="/account" aria-label="Personal cabinet">
          <UserRound />
        </Link>

        <Link
          to="/cart"
          className="header-cart-link"
          aria-label={`Shopping cart${cartCount > 0 ? `, ${cartCount} items` : ""}`}
        >
          <ShoppingBag />

          {cartCount > 0 && (
            <span className="header-cart-count">
              {cartCount > 99 ? "99+" : cartCount}
            </span>
          )}
        </Link>
      </div>

      <SideMenu
      aria-controls="mobile-navigation"
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
      />
    </header>
  );
}
