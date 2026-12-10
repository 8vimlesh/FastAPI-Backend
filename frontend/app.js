const API_BASE = "http://127.0.0.1:8000/api/v1";

let accessToken = localStorage.getItem("access_token") || "";
const cart = new Map(); // laptop_id -> { laptop, quantity }

const userStatusEl = document.getElementById("user-status");
const authMessageEl = document.getElementById("auth-message");
const laptopGridEl = document.getElementById("laptop-grid");
const cartSummaryEl = document.getElementById("cart-summary");
const ordersListEl = document.getElementById("orders-list");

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

// 1. Load current user profile if token exists
async function loadCurrentUser() {
  if (!accessToken) {
    userStatusEl.textContent = "Not logged in";
    ordersListEl.innerHTML = "";
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/auth/me`, { headers: authHeaders() });
    if (!res.ok) throw new Error("Session expired");
    const user = await res.json();
    userStatusEl.innerHTML = `
      <span>${escapeHtml(user.full_name)} (${escapeHtml(user.role)})</span>
      <button id="logout-btn" type="button" style="margin-left: 10px; padding: 4px 10px;">Logout</button>
    `;
    document.getElementById("logout-btn").addEventListener("click", () => {
      accessToken = "";
      localStorage.removeItem("access_token");
      loadCurrentUser();
    });
    await loadMyOrders();
  } catch {
    accessToken = "";
    localStorage.removeItem("access_token");
    userStatusEl.textContent = "Not logged in";
  }
}

// 2. Handle Login Form
document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  authMessageEl.textContent = "Signing in...";

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  const formBody = new URLSearchParams();
  formBody.append("username", email);
  formBody.append("password", password);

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
    authMessageEl.textContent = "Logged in successfully!";
    e.target.reset();
    await loadCurrentUser();
  } catch {
    authMessageEl.textContent = "Cannot reach API server. Is Uvicorn running?";
  }
});

// 3. Fetch & Render Laptop Catalog
async function loadLaptops() {
  laptopGridEl.innerHTML = "<p>Loading laptops...</p>";
  try {
    const res = await fetch(`${API_BASE}/laptops`);
    const laptops = await res.json();

    if (laptops.length === 0) {
      laptopGridEl.innerHTML = "<p>No laptops in inventory yet. Add one via Swagger (/docs) as an admin!</p>";
      return;
    }

    laptopGridEl.innerHTML = "";
    laptops.forEach((laptop) => {
      const inStock = laptop.stock_quantity > 0;
      const card = document.createElement("div");
      card.className = "laptop-card";
      card.innerHTML = `
        <div>
          <h3>${escapeHtml(laptop.brand)} ${escapeHtml(laptop.model_name)}</h3>
          <p class="specs">${escapeHtml(laptop.cpu)} • ${laptop.ram_gb}GB RAM • ${laptop.storage_gb}GB SSD</p>
          <p class="specs">SKU: ${escapeHtml(laptop.sku)}</p>
        </div>
        <div>
          <p class="price">$${Number(laptop.price).toFixed(2)}</p>
          <p class="stock ${inStock ? "" : "out"}">
            ${inStock ? `In Stock: ${laptop.stock_quantity}` : "Out of Stock"}
          </p>
          <button type="button" ${inStock ? "" : "disabled"} style="margin-top: 8px; width: 100%;">
            Add to Cart
          </button>
        </div>
      `;
      card.querySelector("button").addEventListener("click", () => addToCart(laptop));
      laptopGridEl.appendChild(card);
    });
  } catch {
    laptopGridEl.innerHTML = "<p>Failed to load laptops. Check that FastAPI is running on port 8000.</p>";
  }
}

// 4. Cart Management & Checkout
function addToCart(laptop) {
  const existing = cart.get(laptop.id);
  const nextQty = existing ? existing.quantity + 1 : 1;
  if (nextQty > laptop.stock_quantity) {
    alert(`Only ${laptop.stock_quantity} units available in stock.`);
    return;
  }
  cart.set(laptop.id, { laptop, quantity: nextQty });
  renderCart();
}

function renderCart() {
  if (cart.size === 0) {
    cartSummaryEl.textContent = "Cart is empty.";
    return;
  }
  let total = 0;
  const lines = [];
  cart.forEach(({ laptop, quantity }) => {
    const subtotal = Number(laptop.price) * quantity;
    total += subtotal;
    lines.push(`${escapeHtml(laptop.brand)} ${escapeHtml(laptop.model_name)} × ${quantity} ($${subtotal.toFixed(2)})`);
  });
  cartSummaryEl.innerHTML = `${lines.join("<br>")} <br><strong>Total: $${total.toFixed(2)}</strong>`;
}

document.getElementById("place-order-btn").addEventListener("click", async () => {
  if (!accessToken) {
    alert("Please log in first to place an order.");
    return;
  }
  if (cart.size === 0) {
    alert("Your cart is empty.");
    return;
  }
  const shippingAddress = document.getElementById("shipping-address").value.trim();
  if (shippingAddress.length < 10) {
    alert("Please enter a shipping address (at least 10 characters).");
    return;
  }

  const payload = {
    shipping_address: shippingAddress,
    items: Array.from(cart.values()).map(({ laptop, quantity }) => ({
      laptop_id: laptop.id,
      quantity,
    })),
  };

  const res = await fetch(`${API_BASE}/orders`, {
    method: "POST",
    headers: authHeaders(true),
    body: JSON.stringify(payload),
  });
  const data = await res.json();

  if (!res.ok) {
    alert(data.detail || "Order failed.");
    return;
  }

  cart.clear();
  renderCart();
  document.getElementById("shipping-address").value = "";
  alert(`Order #${data.id} confirmed! Total: $${Number(data.total_amount).toFixed(2)}`);
  await loadLaptops();
  await loadMyOrders();
});

// 5. Fetch & Render Order History
async function loadMyOrders() {
  if (!accessToken) return;
  const res = await fetch(`${API_BASE}/orders/my`, { headers: authHeaders() });
  if (!res.ok) return;
  const orders = await res.json();

  if (orders.length === 0) {
    ordersListEl.innerHTML = "<p style='margin-top: 1rem;'>No orders placed yet.</p>";
    return;
  }

  ordersListEl.innerHTML = "<h3 style='margin-top: 1.25rem;'>Order History</h3>";
  orders.forEach((order) => {
    const div = document.createElement("div");
    div.className = "order-item";
    div.innerHTML = `
      <strong>Order #${order.id}</strong> — Status: ${escapeHtml(order.status)} — Total: $${Number(order.total_amount).toFixed(2)}<br>
      <span class="specs">Ship to: ${escapeHtml(order.shipping_address)}</span>
    `;
    ordersListEl.appendChild(div);
  });
}

document.getElementById("refresh-laptops-btn").addEventListener("click", loadLaptops);

// Initialize page on load
loadLaptops();
loadCurrentUser();