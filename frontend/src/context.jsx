import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { apiRequest } from "../api/client";

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState([]); // [{ laptop, quantity }]
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = "info") => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const fetchCurrentUser = useCallback(async () => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return;
    }
    try {
      const profile = await apiRequest("/auth/me");
      setUser(profile);
    } catch {
      localStorage.removeItem("access_token");
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCurrentUser();
  }, [fetchCurrentUser]);

  const login = async (email, password) => {
    const formBody = new URLSearchParams();
    formBody.append("username", email);
    formBody.append("password", password);

    const data = await apiRequest("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formBody,
    });

    localStorage.setItem("access_token", data.access_token);
    await fetchCurrentUser();
    showToast("Signed in successfully!");
  };

  const register = async (fullName, email, password, role = "customer") => {
    await apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        full_name: fullName,
        email,
        password,
        role,
      }),
    });
    showToast("Account created! You can now sign in.");
  };

  const logout = () => {
    localStorage.removeItem("access_token");
    setUser(null);
    showToast("Signed out.");
  };

  const addToCart = (laptop) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.laptop.id === laptop.id);
      if (existing) {
        if (existing.quantity + 1 > laptop.stock_quantity) {
          showToast(`Only ${laptop.stock_quantity} units left in stock.`, "error");
          return prev;
        }
        showToast(`Updated ${laptop.brand} ${laptop.model_name} quantity.`);
        return prev.map((item) =>
          item.laptop.id === laptop.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      showToast(`Added ${laptop.brand} ${laptop.model_name} to cart.`);
      return [...prev, { laptop, quantity: 1 }];
    });
  };

  const updateCartQty = (laptopId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.laptop.id !== laptopId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty > item.laptop.stock_quantity) {
            showToast(`Max available stock is ${item.laptop.stock_quantity}.`, "error");
            return item;
          }
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const clearCart = () => setCart([]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce(
    (sum, item) => sum + Number(item.laptop.price) * item.quantity,
    0
  );

  return (
    <StoreContext.Provider
      value={{
        user,
        authLoading,
        isAdmin: user?.role === "admin",
        login,
        register,
        logout,
        cart,
        cartCount,
        cartTotal,
        addToCart,
        updateCartQty,
        clearCart,
        toasts,
        showToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}