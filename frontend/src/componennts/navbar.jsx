import { ShoppingCart, ShieldCheck, Package, LogOut, Zap, User } from "lucide-react";
import { useStore } from "../context/StoreContext";

export default function Navbar({
  onOpenCart,
  onOpenAuth,
  activeView,
  setActiveView,
}) {
  const { user, isAdmin, logout, cartCount } = useStore();

  return (
    <header className="navbar">
      <div className="nav-inner">
        <button
          type="button"
          className="brand-btn"
          onClick={() => setActiveView("catalog")}
        >
          <span className="brand-icon">
            <Zap size={18} />
          </span>
          <span>
            Apex<strong>Workstations</strong>
          </span>
        </button>

        <nav className="nav-actions">
          <button
            type="button"
            className={`btn-ghost ${activeView === "catalog" ? "nav-active" : ""}`}
            onClick={() => setActiveView("catalog")}
          >
            Catalog
          </button>

          {user && (
            <button
              type="button"
              className={`btn-ghost ${activeView === "orders" ? "nav-active" : ""}`}
              onClick={() => setActiveView("orders")}
            >
              <Package size={16} />
              <span>{isAdmin ? "All Orders" : "My Orders"}</span>
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              className={`btn-admin ${activeView === "admin" ? "active" : ""}`}
              onClick={() => setActiveView("admin")}
            >
              <ShieldCheck size={16} />
              <span>Inventory Admin</span>
            </button>
          )}

          <button type="button" className="btn-outline" onClick={onOpenCart}>
            <ShoppingCart size={16} />
            <span>Cart</span>
            {cartCount > 0 && <span className="badge">{cartCount}</span>}
          </button>

          {user ? (
            <div className="user-chip">
              <User size={15} />
              <span className="user-name">{user.full_name}</span>
              <span className={`role-pill ${user.role}`}>{user.role}</span>
              <button
                type="button"
                className="btn-icon-danger"
                onClick={logout}
                title="Sign Out"
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <button type="button" className="btn-primary" onClick={onOpenAuth}>
              Sign In
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}