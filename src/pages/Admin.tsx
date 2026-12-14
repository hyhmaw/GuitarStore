
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  Tags,
  ChartNoAxesCombined,
  LogOut,
  ShieldCheck,
  Plus,
  Pencil,
  Trash2,
  X,
  RefreshCw,
  ArrowUp
} from "lucide-react";

import { logoutUser } from "../utils/auth";
import {
  getAdminCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getAdminManagers,
  createManager,
  updateManager,
  deleteManager,
  getSalesReport,
} from "../services/admin";

import type {
  AdminCategory,
  AdminManager,
  SalesReport,
} from "../services/admin";

import "../styles/Dashboard.css";

type Section = "categories" | "managers" | "reports";

const currencyFormatter = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
});


function formatRevenue(value: number) {
  return currencyFormatter.format(value / 100);
}

function getToday() {
  return new Date().toISOString().slice(0, 10);
}

function getMonthStart() {
  const date = new Date();
  date.setDate(1);
  return date.toISOString().slice(0, 10);
}

function getList<T>(
  response: Record<string, unknown>,
  keys: string[]
): T[] {
  for (const key of keys) {
    const value = response[key];

    if (Array.isArray(value)) {
      return value as T[];
    }
  } 
  


  return [];
}

export default function Admin() {
  const navigate = useNavigate();
const [showScrollTop, setShowScrollTop] = useState(false);
 const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };
  const [activeSection, setActiveSection] =
    useState<Section>("categories");

  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [managers, setManagers] = useState<AdminManager[]>([]);
  
  const [report, setReport] = useState<SalesReport | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [categoryName, setCategoryName] = useState("");
  const [editingCategoryId, setEditingCategoryId] =
    useState<number | null>(null);

  const [managerName, setManagerName] = useState("");
  const [managerEmail, setManagerEmail] = useState("");
  const [managerPassword, setManagerPassword] = useState("");
  const [managerCategoryId, setManagerCategoryId] = useState("");
  const [editingManagerId, setEditingManagerId] =
    useState<number | null>(null);

  const [from, setFrom] = useState(getMonthStart);
  const [to, setTo] = useState(getToday);

  const handleLogout = () => {
    logoutUser();
    navigate("/login", { replace: true });
  };

  const loadCategories = useCallback(async () => {
    const response = await getAdminCategories();

    const list = getList<AdminCategory>(
      response as unknown as Record<string, unknown>,
      ["categories", "items"]
    );

    setCategories(list);
  }, []);

  const loadManagers = useCallback(async () => {
    const response = await getAdminManagers();

    const list = getList<AdminManager>(
      response as unknown as Record<string, unknown>,
      ["managers", "items"]
    );

    setManagers(list);
  }, []);

  const loadReport = useCallback(async () => {
    if (!from || !to) return;

    if (from > to) {
      throw new Error("The start date cannot be later than the end date.");
    }

    const data = await getSalesReport(from, to);
    setReport(data);
  }, [from, to]);

  const loadCurrentSection = useCallback(async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      if (activeSection === "categories") {
        await loadCategories();
      }

      if (activeSection === "managers") {
        await Promise.all([loadCategories(), loadManagers()]);
      }

      if (activeSection === "reports") {
        await loadReport();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load data."
      );
    } finally {
      setLoading(false);
    }
  }, [activeSection, loadCategories, loadManagers, loadReport]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadCurrentSection();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [activeSection, loadCurrentSection]);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 400);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);
  useEffect(() => {
    if (activeSection !== "reports") return;

    const timeoutId = window.setTimeout(() => {
      void loadCurrentSection();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [activeSection, from, to, loadCurrentSection]);

  const resetCategoryForm = () => {
    setCategoryName("");
    setEditingCategoryId(null);
  };

  const handleCategorySubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    const name = categoryName.trim();

    if (!name) {
      setError("Enter a category name.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      if (editingCategoryId !== null) {
        await updateCategory(editingCategoryId, name);
        setSuccess("Category successfully updated.");
      } else {
        await createCategory(name);
        setSuccess("Category successfully created.");
      }

      resetCategoryForm();
      await loadCategories();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save category."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryEdit = (category: AdminCategory) => {
    setEditingCategoryId(category.id);
    setCategoryName(category.name);
    setError("");
    setSuccess("");
  };

  const handleCategoryDelete = async (id: number) => {
    if (!window.confirm("Are you sure you want to delete this category?")) {
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      await deleteCategory(id);
      setSuccess("Category successfully deleted.");
      await loadCategories();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete category."
      );
    } finally {
      setLoading(false);
    }
  };

  const resetManagerForm = () => {
    setManagerName("");
    setManagerEmail("");
    setManagerPassword("");
    setManagerCategoryId("");
    setEditingManagerId(null);
  };

  const handleManagerSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    const name = managerName.trim();
    const email = managerEmail.trim();
    const categoryId = Number(managerCategoryId);

    if (!name || !email || !categoryId) {
      setError("Fill in all required manager fields.");
      return;
    }

    if (editingManagerId === null && !managerPassword.trim()) {
      setError("Enter a password for the new manager.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      if (editingManagerId !== null) {
        await updateManager(editingManagerId, {
          name,
          email,
          categoryId,
          ...(managerPassword.trim()
            ? { password: managerPassword.trim() }
            : {}),
        });

        setSuccess("Manager successfully updated.");
      } else {
        await createManager({
          name,
          email,
          password: managerPassword,
          categoryId,
        });

        setSuccess("Manager successfully created.");
      }

      resetManagerForm();
      await loadManagers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save manager."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleManagerEdit = (manager: AdminManager) => {
    setEditingManagerId(manager.id);
    setManagerName(manager.name);
    setManagerEmail(manager.email);
    setManagerCategoryId(
      String(manager.managedCategoryId ?? "")
    );
    setManagerPassword("");
    setError("");
    setSuccess("");
  };

  const handleManagerDelete = async (id: number) => {
    if (!window.confirm("Are you sure you want to delete this manager?")) {
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      await deleteManager(id);
      setSuccess("Manager successfully deleted.");
      await loadManagers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete manager."
      );
    } finally {
      setLoading(false);
    }
  };

  const renderSectionButton = (
    section: Section,
    label: string,
    description: string,
    Icon: typeof Tags
  ) => (
    <button
      type="button"
      className={`dashboard-card dashboard-card-button ${
        activeSection === section ? "active" : ""
      }`}
      onClick={() => {
        setActiveSection(section);
        setError("");
        setSuccess("");
      }}
    >
      <span className="dashboard-card-icon">
        <Icon size={25} />
      </span>
      <span className="dashboard-card-title">{label}</span>
      <span className="dashboard-card-description">
        {description}
      </span>
      <span className="dashboard-card-status">
        {activeSection === section ? "Selected" : "Open section"}
      </span>
    </button>
  );

  return (
    <main className="dashboard-page">
      <div className="dashboard-container">
        <header className="dashboard-header">
          <div>
            <span className="dashboard-eyebrow">YŌJŪ GUITARS</span>
            <h1>Administrator Dashboard</h1>
            <p>Manage your store and monitor its performance.</p>
          </div>

          <button
            className="dashboard-logout"
            onClick={handleLogout}
          >
            <LogOut size={17} />
            Log Out
          </button>
        </header>

        <div className="dashboard-welcome">
          <div className="dashboard-welcome-icon">
            <ShieldCheck size={28} />
          </div>

          <div>
            <h2>Welcome, Administrator</h2>
            <p>You have full access to store management.</p>
          </div>
        </div>

        <section className="dashboard-section">
          <h2>Store Management</h2>

          <div className="dashboard-grid">
            {renderSectionButton(
              "categories",
              "Categories",
              "Create, edit and manage product categories.",
              Tags
            )}

            {renderSectionButton(
              "managers",
              "Managers",
              "Create manager accounts and assign categories.",
              Users
            )}

            {renderSectionButton(
              "reports",
              "Sales Reports",
              "Review sales statistics for a selected period.",
              ChartNoAxesCombined
            )}
          </div>
        </section>

        <section className="dashboard-workspace">
          <div className="dashboard-workspace-header">
            <div>
              <span className="dashboard-eyebrow">
                ADMINISTRATION
              </span>

              <h2>
                {activeSection === "categories" && "Categories"}
                {activeSection === "managers" && "Managers"}
                {activeSection === "reports" && "Sales Reports"}
              </h2>
            </div>

            <button
              type="button"
              className="dashboard-secondary-button"
              onClick={() => void loadCurrentSection()}
              disabled={loading}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          {error && (
            <div className="dashboard-message dashboard-error">
              {error}
            </div>
          )}

          {success && (
            <div className="dashboard-message dashboard-success">
              {success}
            </div>
          )}

          {loading && (
            <p className="dashboard-loading">Loading...</p>
          )}

          {!loading && activeSection === "categories" && (
            <div className="dashboard-content">
              <form
                className="dashboard-form"
                onSubmit={handleCategorySubmit}
              >
                <h3>
                  {editingCategoryId !== null
                    ? "Edit category"
                    : "Add category"}
                </h3>

                <div className="dashboard-form-row">
                  <input
                    type="text"
                    value={categoryName}
                    onChange={(event) =>
                      setCategoryName(event.target.value)
                    }
                    placeholder="Category name"
                    required
                  />

                  <button
                    type="submit"
                    className="dashboard-primary-button"
                    disabled={loading}
                  >
                    {editingCategoryId !== null ? (
                      <Pencil size={16} />
                    ) : (
                      <Plus size={16} />
                    )}
                    {editingCategoryId !== null ? "Save" : "Add"}
                  </button>

                  {editingCategoryId !== null && (
                    <button
                      type="button"
                      className="dashboard-secondary-button"
                      onClick={resetCategoryForm}
                    >
                      <X size={16} />
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="dashboard-table-wrapper">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Products</th>
                      <th>Managers</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {categories.map((category) => (
                      <tr key={category.id}>
                        <td>{category.name}</td>
                        <td>{category.productCount ?? 0}</td>
                        <td>{category.managerCount ?? 0}</td>
                        <td>
                          <div className="dashboard-actions">
                            <button
                              type="button"
                              className="dashboard-icon-button"
                              title="Edit category"
                              onClick={() =>
                                handleCategoryEdit(category)
                              }
                            >
                              <Pencil size={17} />
                            </button>

                            <button
                              type="button"
                              className="dashboard-icon-button danger"
                              title="Delete category"
                              onClick={() =>
                                void handleCategoryDelete(category.id)
                              }
                            >
                              <Trash2 size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {categories.length === 0 && (
                      <tr>
                        <td colSpan={4} className="dashboard-empty">
                          No categories found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!loading && activeSection === "managers" && (
            <div className="dashboard-content">
              <form
                className="dashboard-form"
                onSubmit={handleManagerSubmit}
              >
                <h3>
                  {editingManagerId !== null
                    ? "Edit manager"
                    : "Create manager"}
                </h3>

                <div className="dashboard-form-grid">
                  <input
                    type="text"
                    value={managerName}
                    onChange={(event) =>
                      setManagerName(event.target.value)
                    }
                    placeholder="Manager name"
                    required
                  />

                  <input
                    type="email"
                    value={managerEmail}
                    onChange={(event) =>
                      setManagerEmail(event.target.value)
                    }
                    placeholder="Email address"
                    required
                  />

                  <input
                    type="password"
                    value={managerPassword}
                    onChange={(event) =>
                      setManagerPassword(event.target.value)
                    }
                    placeholder={
                      editingManagerId !== null
                        ? "New password (optional)"
                        : "Password"
                    }
                    required={editingManagerId === null}
                  />

                  <select
                    value={managerCategoryId}
                    onChange={(event) =>
                      setManagerCategoryId(event.target.value)
                    }
                    required
                  >
                    <option value="">Select category</option>

                    {categories.map((category) => (
                      <option
                        key={category.id}
                        value={category.id}
                      >
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="dashboard-form-actions">
                  <button
                    type="submit"
                    className="dashboard-primary-button"
                    disabled={loading || categories.length === 0}
                  >
                    {editingManagerId !== null ? (
                      <Pencil size={16} />
                    ) : (
                      <Plus size={16} />
                    )}
                    {editingManagerId !== null
                      ? "Save changes"
                      : "Create manager"}
                  </button>

                  {editingManagerId !== null && (
                    <button
                      type="button"
                      className="dashboard-secondary-button"
                      onClick={resetManagerForm}
                    >
                      <X size={16} />
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="dashboard-table-wrapper">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Assigned category</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {managers.map((manager) => (
                      <tr key={manager.id}>
                        <td>{manager.name}</td>
                        <td>{manager.email}</td>
                        <td>
                          {manager.categoryName || "Not assigned"}
                        </td>
                        <td>
                          <div className="dashboard-actions">
                            <button
                              type="button"
                              className="dashboard-icon-button"
                              title="Edit manager"
                              onClick={() =>
                                handleManagerEdit(manager)
                              }
                            >
                              <Pencil size={17} />
                            </button>

                            <button
                              type="button"
                              className="dashboard-icon-button danger"
                              title="Delete manager"
                              onClick={() =>
                                void handleManagerDelete(manager.id)
                              }
                            >
                              <Trash2 size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {managers.length === 0 && (
                      <tr>
                        <td colSpan={4} className="dashboard-empty">
                          No managers found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!loading && activeSection === "reports" && (
            <div className="dashboard-content">
              <div className="dashboard-report-filters">
                <label>
                  From
                  <input
                    type="date"
                    value={from}
                    max={to}
                    onChange={(event) => setFrom(event.target.value)}
                  />
                </label>

                <label>
                  To
                  <input
                    type="date"
                    value={to}
                    min={from}
                    max={getToday()}
                    onChange={(event) => setTo(event.target.value)}
                  />
                </label>
              </div>

              {report && (
                <>
                  <div className="dashboard-report-grid">
                    <article className="dashboard-report-card">
                      <span>Shipped orders</span>
                      <strong>{report.ordersCount}</strong>
                    </article>

                    <article className="dashboard-report-card">
                      <span>Total revenue</span>
                      <strong>
                        {formatRevenue(report.totalRevenue)}
                      </strong>
                    </article>
                  </div>

                  <div className="dashboard-table-wrapper">
                    <table className="dashboard-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Orders</th>
                          <th>Revenue</th>
                        </tr>
                      </thead>

                      <tbody>
                        {report.daily.map((day) => (
                          <tr key={day.date}>
                            <td>
                              {new Date(
                                `${day.date}T00:00:00`
                              ).toLocaleDateString("uk-UA")}
                            </td>
                            <td>{day.orders}</td>
                            <td>{formatRevenue(day.revenue)}</td>
                          </tr>
                        ))}

                        {report.daily.length === 0 && (
                          <tr>
                            <td
                              colSpan={3}
                              className="dashboard-empty"
                            >
                              No sales data for this period.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
      
              )}          
              
            </div>
          )}
          {showScrollTop && (
                  <button
                    className="catalog-scroll-top"
                    type="button"
                    aria-label="Back to top"
                    onClick={scrollToTop}
                  >
                    <ArrowUp />
                  </button>
                )}
        </section>
      </div>
    </main>
  );
}
