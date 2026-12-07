
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const pageMetadata: Record<
  string,
  { title: string; description: string }
> = {
  "/": {
    title: "YŌJŪ GUITARS | Electric Guitars",
    description:
      "Discover YŌJŪ GUITARS. Explore distinctive electric guitars, modern designs and exclusive instruments created for unique sound.",
  },

  "/catalog": {
    title: "Electric Guitar Catalog | YŌJŪ GUITARS",
    description:
      "Explore the YŌJŪ GUITARS electric guitar catalog. Discover distinctive designs, detailed specifications and instruments for your sound.",
  },

  "/limited": {
    title: "Limited Edition Guitars | YŌJŪ GUITARS",
    description:
      "Explore exclusive limited-edition electric guitars by YŌJŪ GUITARS. Discover unique instruments and distinctive designs.",
  },

  "/about": {
    title: "About Us | YŌJŪ GUITARS",
    description:
      "Discover the philosophy behind YŌJŪ GUITARS, our approach to design and our passion for creating distinctive electric guitars.",
  },

  "/contacts": {
    title: "Contact Us | YŌJŪ GUITARS",
    description:
      "Get in touch with YŌJŪ GUITARS. Contact our team for product inquiries, customer support and assistance with your order.",
  },

  "/reviews": {
    title: "Customer Reviews | YŌJŪ GUITARS",
    description:
      "Read customer reviews and discover experiences with YŌJŪ GUITARS electric guitars and instruments.",
  },

  "/login": {
    title: "Sign In | YŌJŪ GUITARS",
    description:
      "Sign in to your YŌJŪ GUITARS account to manage your profile, orders and personal information.",
  },

  "/register": {
    title: "Create an Account | YŌJŪ GUITARS",
    description:
      "Create your YŌJŪ GUITARS account and enjoy a personalized shopping experience.",
  },

  "/reset-password": {
    title: "Reset Password | YŌJŪ GUITARS",
    description:
      "Reset your YŌJŪ GUITARS account password and regain access to your account.",
  },

  "/account": {
    title: "My Account | YŌJŪ GUITARS",
    description:
      "Manage your YŌJŪ GUITARS account, personal information, saved payment cards and orders.",
  },

  "/cart": {
    title: "Shopping Cart | YŌJŪ GUITARS",
    description:
      "Review your shopping cart and manage the electric guitars selected from the YŌJŪ GUITARS catalog.",
  },

  "/checkout": {
    title: "Checkout | YŌJŪ GUITARS",
    description:
      "Complete your YŌJŪ GUITARS order by providing your contact and delivery information.",
  },

  "/manager": {
    title: "Manager Dashboard | YŌJŪ GUITARS",
    description:
      "Manage assigned products, orders and customer reviews in the YŌJŪ GUITARS manager dashboard.",
  },

  "/admin": {
    title: "Admin Dashboard | YŌJŪ GUITARS",
    description:
      "Manage YŌJŪ GUITARS store settings, categories, managers and sales reports.",
  },
};

export default function PageMeta() {
  const location = useLocation();

  useEffect(() => {
    const isProductPage = location.pathname.startsWith("/product/");

    const metadata = isProductPage
      ? {
          title: "Electric Guitar | YŌJŪ GUITARS",
          description:
            "Discover this electric guitar from YŌJŪ GUITARS. Explore its design, specifications and details.",
        }
      : pageMetadata[location.pathname] ?? {
          title: "Page Not Found | YŌJŪ GUITARS",
          description:
            "The requested page could not be found. Explore the YŌJŪ GUITARS electric guitar catalog and discover our instruments.",
        };

    document.title = metadata.title;

    let description = document.querySelector(
      'meta[name="description"]'
    ) as HTMLMetaElement | null;

    if (!description) {
      description = document.createElement("meta");
      description.name = "description";
      document.head.appendChild(description);
    }

    description.content = metadata.description;
  }, [location.pathname]);

  return null;
}
