import { useEffect, useState, useCallback } from "react";
import { Search, RotateCcw, Sparkles } from "lucide-react";
import { apiRequest } from "./api/client";
import { useStore } from "./context/StoreContext";
import Navbar from "./components/Navbar";
import LaptopCard from "./components/LaptopCard";
import CartDrawer from "./components/CartDrawer";
import AuthModal from "./components/AuthModal";
import AdminPanel from "./components/AdminPanel";
import OrdersView from "./components/OrdersView";

export default function App() {
  const { isAdmin, toasts, showToast } = useStore();

  const [activeView, setActiveView] = useState("catalog");
  const [laptops, setLaptops] = useState([]);
  const [loadingLaptops, setLoadingLaptops] = useState(true);

  const [brandFilter, setBrandFilter] = useState("");
  const [minRamFilter, setMinRamFilter] = useState("");
  const [maxPriceFilter, setMaxPriceFilter] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [editingLaptop, setEditingLaptop] = useState(null);

  const fetchLaptops = useCallback(async () => {
    setLoadingLaptops(true);
    const params = new URLSearchParams();
    if (brandFilter.trim()) params.append("brand", brandFilter.trim());
    if (minRamFilter) params.append("min_ram_gb", minRamFilter);
    if (maxPriceFilter) params.append("max_price", maxPriceFilter);
    if (inStockOnly) params.append("in_stock_only", "true");

    const query = params.toString() ? `?${params.toString()}` : "";
    try {
      const data = await apiRequest(`/laptops${query}`);
      setLaptops(data);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoadingLaptops(false);
    }
  }, [brandFilter, minRamFilter, maxPriceFilter, inStockOnly, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchLaptops();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchLaptops]);

  const handleResetFilters = () => {
    setBrandFilter("");
    setMinRamFilter("");
    setMaxPriceFilter("");
    setInStockOnly(false);
  };

  const handleEditLaptop = (laptop) => {
    setEditingLaptop(laptop);
    setActiveView("admin");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteLaptop = async (laptop) => {
    if (!window.confirm(`Delete ${laptop.brand} ${laptop.model_name} (${laptop.sku})?`)) return;
    try {
      await apiRequest(`/laptops/${laptop.id}`, { method: "DELETE" });
      showToast(`Deleted ${laptop.sku}.`);
      fetchLaptops();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  return (
    <div className="app-shell">
      <Navbar
        onOpenCart={() => setIsCartOpen(true)}
        onOpenAuth={() => setIsAuthOpen(true)}
        activeView={activeView}
        setActiveView={(view) => {
          if (view !== "admin") setEditingLaptop(null);
          setActiveView(view);
        }}
      />

      {activeView === "catalog" && (
        <section className="hero">
          <div className="hero-inner">
            <span className="hero-tag"><Sparkles size={13} /> ENTERPRISE HARDWARE FLEET</span>
            <h1>High-Performance Workstations for Engineering Teams</h1>
            <p>Real-time stock reservation, verified enterprise specs, and instant role-based procurement.</p>
          </div>
        </section>
      )}

      <main className="container">
        {activeView === "admin" && isAdmin && (
          <AdminPanel
            editingLaptop={editingLaptop}
            onCancelEdit={() => setEditingLaptop(null)}
            onSaved={() => {
              setEditingLaptop(null);
              fetchLaptops();
            }}
          />
        )}

        {activeView === "orders" ? (
          <OrdersView />
        ) : (
          <>
            <section className="filter-bar">
              <div className="search-input-wrap">
                <Search size={16} className="search-icon" />
                <input
                  type="text"
                  placeholder="Live search brand (Lenovo, Apple, Dell)..."
                  value={brandFilter}
                  onChange={(e) => setBrandFilter(e.target.value)}
                />
              </div>

              <select value={minRamFilter} onChange={(e) => setMinRamFilter(e.target.value)}>
                <option value="">Any RAM</option>
                <option value="16">16 GB+ RAM</option>
                <option value="32">32 GB+ RAM</option>
                <option value="64">64 GB+ RAM</option>
              </select>

              <input
                type="number"
                placeholder="Max Price ($)"
                min="199"
                value={maxPriceFilter}
                onChange={(e) => setMaxPriceFilter(e.target.value)}
              />

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                />
                In Stock Only
              </label>

              <button type="button" className="btn-ghost" onClick={handleResetFilters}>
                <RotateCcw size={15} />
                <span>Reset</span>
              </button>
            </section>

            {loadingLaptops ? (
              <div className="grid">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="skeleton-card" />
                ))}
              </div>
            ) : laptops.length === 0 ? (
              <div className="card empty-state">
                <p>No laptops found matching your filters.</p>
                {isAdmin && (
                  <button type="button" className="btn-primary" onClick={() => setActiveView("admin")}>
                    + Add First Workstation
                  </button>
                )}
              </div>
            ) : (
              <section className="grid">
                {laptops.map((laptop) => (
                  <LaptopCard
                    key={laptop.id}
                    laptop={laptop}
                    onEdit={handleEditLaptop}
                    onDelete={handleDeleteLaptop}
                  />
                ))}
              </section>
            )}
          </>
        )}
      </main>

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        onOpenAuth={() => setIsAuthOpen(true)}
        onOrderSuccess={fetchLaptops}
      />

      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />

      <div className="toast-container">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast ${toast.type === "error" ? "error" : ""}`}>
            {toast.message}
          </div>
        ))}
      </div>
    </div>
  );
}
