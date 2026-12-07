
import { Outlet, useLocation } from "react-router-dom";
import Header from "./Header";
import Footer from "./Footer";

type LayoutProps = {
  darkMode: boolean;
  onToggleTheme: () => void;
};

export default function Layout({
  darkMode,
  onToggleTheme,
}: LayoutProps) {
  const { pathname } = useLocation();

  const transparentHeader =
    pathname === "/" || pathname === "/about";

  return (
    <>
      <Header
        transparent={transparentHeader}
        darkMode={darkMode}
        onToggleTheme={onToggleTheme}
      />

      <Outlet />

      <Footer />
    </>
  );
}
