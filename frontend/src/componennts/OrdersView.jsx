import { useEffect, useState } from "react";
import { PackageCheck, RefreshCw } from "lucide-react";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

export default function OrdersView() {
  const { isAdmin, showToast } = useStore();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const endpoint = isAdmin ? "/orders" : "/orders/my";
      const data = await apiRequest(endpoint);
      setOrders(data);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [isAdmin]);

  return (
    <section className="card">
      <div className="section-header">
        <div>
          <h2>{isAdmin ? "All Enterprise Orders (Admin Feed)" : "My Order History"}</h2>
          <p className="muted">
            {isAdmin
              ? "Viewing all customer orders across the store."
              : "Track your confirmed workstation deployments."}
          </p>
        </div>
        <button type="button" className="btn-outline" onClick={fetchOrders}>
          <RefreshCw size={15} />
          <span>Refresh</span>
        </button>
      </div>

      {loading ? (
        <p className="muted">Loading orders...</p>
      ) : orders.length === 0 ? (
        <div className="empty-state">
          <PackageCheck size={32} className="muted" />
          <p>No orders found yet.</p>
        </div>
      ) : (
        <div className="orders-stack">
          {orders.map((order) => (
            <div key={order.id} className="order-card">
              <div className="order-header">
                <div>
                  <strong>Order #{order.id}</strong>
                  {isAdmin && (
                    <span className="muted" style={{ marginLeft: "10px" }}>
                      User ID: #{order.user_id}
                    </span>
                  )}
                </div>
                <span className="status-badge">{order.status}</span>
              </div>

              <ul className="order-items-list">
                {order.items.map((item) => (
                  <li key={item.id}>
                    <span>
                      {item.laptop.brand} {item.laptop.model_name} ({item.laptop.sku})
                    </span>
                    <span>
                      {item.quantity} × ${Number(item.unit_price).toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="order-footer">
                <span className="muted">Ship to: {order.shipping_address}</span>
                <strong>Total: ${Number(order.total_amount).toFixed(2)}</strong>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}