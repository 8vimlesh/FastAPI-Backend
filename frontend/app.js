const API_BASE = "http://127.0.0.1:8000/api/v1";

let accessToken = localStorage.getItem("access_token") || "";
const cart = new Map(); // laptop_id -> { laptop, quantity }

// DOM Elements
const userStatusEl = document.getElementById("user-status");
const laptopGridEl = document.getElementById("laptop-grid");
const cartBadgeEl = document.getElementById("cart-badge");
const cartItemsContainerEl = document.getElementById("cart-items-container");
const cartTotalEl = document.getElementById("cart-total");
const ordersSectionEl = document.getElementById("orders-section");
const ordersListEl = document.getElementById("orders-list");
const authModalEl = document.getElementById("auth-modal");
const authMessageEl = document.getElementById("auth-message");
const cartDrawerEl = document.getElementById("cart-drawer");
const cartBackdropEl = document.getElementById("cart-backdrop");
const toastContainerEl = document.getElementById("toast-container");

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function authHeaders(includeJson = false) {
  const headers = {};
  if (includeJson) headers["Content-Type"] = "application/json";
  if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;
  return headers;
}

function showToast(message, isError = false) {
  const toast = document.createElement("div");
  toast.className = `toast ${isError ? "error" : ""}`;
  toast.textContent = message;
  toastContainerEl.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

// --- Drawer & Modal Controllers ---
function openCart() {
  cartBackdropEl.classList.remove("hidden");
  cartDrawerEl.classList.remove("hidden");
}

function closeCart() {
  cartBackdropEl.classList.add("hidden");
  cartDrawerEl.classList.add("hidden");
}

function openAuthModal(defaultTab = "login") {
  authMessageEl.textContent = "";
  switchAuthTab(defaultTab);
  authModalEl.classList.remove("hidden");
}

function closeAuthModal() {
  authModalEl.classList.add("hidden");
}

function switchAuthTab(tab) {
  const isLogin = tab === "login";
  document.getElementById("tab-login").classList.toggle("active", isLogin);
  document.getElementById("tab-register").classList.toggle("active", !isLogin);
  document.getElementById("login-form").classList.toggle("hidden", !isLogin);
  document.getElementById("register-form").classList.toggle("hidden", isLogin);
  authMessageEl.textContent = "";
}

document.getElementById("cart-toggle-btn").addEventListener("click", openCart);
document.getElementById("close-cart-btn").addEventListener("click", closeCart);
cartBackdropEl.addEventListener("click", closeCart);
document.getElementById("close-auth-btn").addEventListener("click", closeAuthModal);
document.getElementById("tab-login").addEventListener("click", () => switchAuthTab("login"));
document.getElementById("tab-register").addEventListener("click", () => switchAuthTab("register"));

// --- Authentication ---
async function loadCurrentUser() {
  if (!accessToken) {
    userStatusEl.innerHTML = `<button id="open-auth-btn" class="btn-primary" type="button">Sign In</button>`;
    document.getElementById("open-auth-btn").addEventListener("click", () => openAuthModal("login"));
    ordersSectionEl.classList.add("hidden");
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/auth/me`, { headers: authHeaders() });
    if (!res.ok) throw new Error("Session expired");
    const user = await res.json();

    userStatusEl.innerHTML = `
      <span class="muted" style="margin-right: 8px;">${escapeHtml(user.full_name)} (${escapeHtml(user.role)})</span>
      <button id="logout-btn" class="btn-outline" type="button">Logout</button>
    `;
    document.getElementById("logout-btn").addEventListener("click", () => {
      accessToken = "";
      localStorage.removeItem("access_token");
      showToast("Signed out.");
      loadCurrentUser();
    });
  } catch {
    accessToken = "";
    localStorage.removeItem("access_token");
    loadCurrentUser();
  }
}

document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  authMessageEl.textContent = "";

  const formBody = new URLSearchParams();
  formBody.append("username", document.getElementById("login-email").value.trim());
  formBody.append("password", document.getElementById("login-password").value);

  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formBody,
    });
    const data = await res.json();
    if (!res.ok) {
      authMessageEl.textContent = data.detail || "Login failed.";
      return;
    }

    accessToken = data.access_token;
    localStorage.setItem("access_token", accessToken);
    e.target.reset();
    closeAuthModal();
    showToast("Welcome back!");
    await loadCurrentUser();
  } catch {
    authMessageEl.textContent = "Cannot reach FastAPI server on port 8000.";
  }
});

document.getElementById("register-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  authMessageEl.textContent = "";

  const payload = {
    full_name: document.getElementById("reg-name").value.trim(),
    email: document.getElementById("reg-email").value.trim(),
    password: document.getElementById("reg-password").value,
  };

  try {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      authMessageEl.textContent = data.detail || "Registration failed.";
      return;
    }

    e.target.reset();
    switchAuthTab("login");
    document.getElementById("login-email").value = payload.email;
    showToast("Account created! Please sign in.");
  } catch {
    authMessageEl.textContent = "Cannot reach FastAPI server on port 8000.";
  }
});

// --- Catalog & Filtering ---
async function loadLaptops() {
  const params = new URLSearchParams();
  const brand = document.getElementById("filter-brand").value.trim();
  const minRam = document.getElementById("filter-ram").value;
  const maxPrice = document.getElementById("filter-max-price").value;
  const inStockOnly = document.getElementById("filter-in-stock").checked;

  if (brand) params.append("brand", brand);
  if (minRam) params.append("min_ram_gb", minRam);
  if (maxPrice) params.append("max_price", maxPrice);
  if (inStockOnly) params.append("in_stock_only", "true");

  const queryString = params.toString() ? `?${params.toString()}` : "";
  laptopGridEl.innerHTML = `<p class="muted">Loading workstations...</p>`;

  try {
    const res = await fetch(`${API_BASE}/laptops${queryString}`);
    const laptops = await res.json();

    if (laptops.length === 0) {
      laptopGridEl.innerHTML = `<p class="muted">No laptops match your filters.</p>`;
      return;
    }

    laptopGridEl.innerHTML = "";
    laptops.forEach((laptop) => {
      const inStock = laptop.stock_quantity > 0;
      const card = document.createElement("div");
      card.className = "laptop-card";
      card.innerHTML = `
        <div>
          <div class="card-top">
            <span class="muted" style="font-weight: 600;">${escapeHtml(laptop.brand)}</span>
            <span class="sku-tag">${escapeHtml(laptop.sku)}</span>
          </div>
          <h3>${escapeHtml(laptop.model_name)}</h3>
          <div class="spec-pills">
            <span class="pill">${escapeHtml(laptop.cpu)}</span>
            <span class="pill">${laptop.ram_gb}GB RAM</span>
            <span class="pill">${laptop.storage_gb}GB SSD</span>
          </div>
          ${laptop.description ? `<p class="muted">${escapeHtml(laptop.description)}</p>` : ""}
        </div>

        <div class="card-footer">
          <div class="price-row">
            <span class="price">$${Number(laptop.price).toFixed(2)}</span>
            <span class="stock ${inStock ? "" : "out"}">
              ${inStock ? `${laptop.stock_quantity} in stock` : "Out of stock"}
            </span>
          </div>
          <button type="button" class="btn-primary btn-block" ${inStock ? "" : "disabled"}>
            ${inStock ? "Add to Cart" : "Unavailable"}
          </button>
        </div>
      `;
      card.querySelector("button").addEventListener("click", () => addToCart(laptop));
      laptopGridEl.appendChild(card);
    });
  } catch {
    laptopGridEl.innerHTML = `<p class="muted">Unable to connect to backend API.</p>`;
  }
}

document.getElementById("apply-filters-btn").addEventListener("click", loadLaptops);
document.getElementById("reset-filters-btn").addEventListener("click", () => {
  document.getElementById("filter-brand").value = "";
  document.getElementById("filter-ram").value = "";
  document.getElementById("filter-max-price").value = "";
  document.getElementById("filter-in-stock").checked = false;
  loadLaptops();
});

// --- Cart & Checkout ---
function addToCart(laptop) {
  const existing = cart.get(laptop.id);
  const nextQty = existing ? existing.quantity + 1 : 1;
  if (nextQty > laptop.stock_quantity) {
    showToast(`Only ${laptop.stock_quantity} units left in stock.`, true);
    return;
  }
  cart.set(laptop.id, { laptop, quantity: nextQty });
  renderCart();
  showToast(`Added ${laptop.brand} ${laptop.model_name} to cart.`);
}

function updateCartQty(laptopId, delta) {
  const entry = cart.get(laptopId);
  if (!entry) return;

  const nextQty = entry.quantity + delta;
  if (nextQty <= 0) {
    cart.delete(laptopId);
  } else if (nextQty > entry.laptop.stock_quantity) {
    showToast(`Max available stock is ${entry.laptop.stock_quantity}.`, true);
    return;
  } else {
    entry.quantity = nextQty;
  }
  renderCart();
}

function renderCart() {
  let totalItems = 0;
  let totalPrice = 0;
  cart.forEach(({ laptop, quantity }) => {
    totalItems += quantity;
    totalPrice += Number(laptop.price) * quantity;
  });

  cartBadgeEl.textContent = totalItems;
  cartTotalEl.textContent = `$${totalPrice.toFixed(2)}`;

  if (cart.size === 0) {
    cartItemsContainerEl.innerHTML = `<p class="muted">Your cart is empty.</p>`;
    return;
  }

  cartItemsContainerEl.innerHTML = "";
  cart.forEach(({ laptop, quantity }) => {
    const row = document.createElement("div");
    row.className = "cart-item";
    row.innerHTML = `
      <div>
        <strong>${escapeHtml(laptop.brand)} ${escapeHtml(laptop.model_name)}</strong>
        <p class="muted">$${Number(laptop.price).toFixed(2)} each</p>
      </div>
      <div class="cart-item-controls">
        <button type="button" class="qty-dec">-</button>
        <span>${quantity}</span>
        <button type="button" class="qty-inc">+</button>
      </div>
    `;
    row.querySelector(".qty-dec").addEventListener("click", () => updateCartQty(laptop.id, -1));
    row.querySelector(".qty-inc").addEventListener("click", () => updateCartQty(laptop.id, 1));
    cartItemsContainerEl.appendChild(row);
  });
}

document.getElementById("place-order-btn").addEventListener("click", async () => {
  if (!accessToken) {
    closeCart();
    openAuthModal("login");
    showToast("Please sign in to complete your order.", true);
    return;
  }
  if (cart.size === 0) {
    showToast("Your cart is empty.", true);
    return;
  }

  const shippingAddress = document.getElementById("shipping-address").value.trim();
  if (shippingAddress.length < 10) {
    showToast("Shipping address must be at least 10 characters.", true);
    return;
  }

  const payload = {
    shipping_address: shippingAddress,
    items: Array.from(cart.values()).map(({ laptop, quantity }) => ({
      laptop_id: laptop.id,
      quantity,
    })),
  };

  try {
    const res = await fetch(`${API_BASE}/orders`, {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      showToast(data.detail || "Checkout failed.", true);
      return;
    }

    cart.clear();
    renderCart();
    document.getElementById("shipping-address").value = "";
    closeCart();
    showToast(`Order #${data.id} confirmed! Total: $${Number(data.total_amount).toFixed(2)}`);
    await loadLaptops();
  } catch {
    showToast("Network error while placing order.", true);
  }
});

// --- My Orders Panel ---
async function loadMyOrders() {
  if (!accessToken) {
    openAuthModal("login");
    showToast("Sign in to view your orders.", true);
    return;
  }

  ordersSectionEl.classList.remove("hidden");
  ordersListEl.innerHTML = `<p class="muted">Loading order history...</p>`;

  try {
    const res = await fetch(`${API_BASE}/orders/my`, { headers: authHeaders() });
    if (!res.ok) throw new Error();
    const orders = await res.json();

    if (orders.length === 0) {
      ordersListEl.innerHTML = `<p class="muted">You haven't placed any orders yet.</p>`;
      return;
    }

    ordersListEl.innerHTML = "";
    orders.forEach((order) => {
      const itemSummary = order.items
        .map((i) => `${escapeHtml(i.laptop.brand)} ${escapeHtml(i.laptop.model_name)} × ${i.quantity}`)
        .join(", ");

      const div = document.createElement("div");
      div.className = "order-card";
      div.innerHTML = `
        <div class="order-header">
          <strong>Order #${order.id}</strong>
          <span class="status-badge">${escapeHtml(order.status)}</span>
        </div>
        <p>${itemSummary}</p>
        <p class="muted" style="margin-top: 4px;">
          Total: <strong>$${Number(order.total_amount).toFixed(2)}</strong> • Ship to: ${escapeHtml(order.shipping_address)}
        </p>
      `;
      ordersListEl.appendChild(div);
    });
    ordersSectionEl.scrollIntoView({ behavior: "smooth" });
  } catch {
    ordersListEl.innerHTML = `<p class="muted">Failed to load orders.</p>`;
  }
}

document.getElementById("orders-nav-btn").addEventListener("click", loadMyOrders);
document.getElementById("close-orders-btn").addEventListener("click", () => {
  ordersSectionEl.classList.add("hidden");
});

// Boot App
loadLaptops();
loadCurrentUser();