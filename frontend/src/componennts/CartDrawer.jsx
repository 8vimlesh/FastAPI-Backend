import { useState } from "react";
import { X, Plus, Minus, Trash2, ArrowRight } from "lucide-react";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

export default function CartDrawer({ isOpen, onClose, onOpenAuth, onOrderSuccess }) {
  const { user, cart, cartTotal, updateCartQty, clearCart, showToast } = useStore();
  const [shippingAddress, setShippingAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (!user) {
      onClose();
      onOpenAuth();
      showToast("Please sign in to place your order.", "error");
      return;
    }
    if (cart.length === 0) {
      showToast("Your cart is empty.", "error");
      return;
    }
    if (shippingAddress.trim().length < 10) {
      showToast("Shipping address must be at least 10 characters.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const order = await apiRequest("/orders", {
        method: "POST",
        body: JSON.stringify({
          shipping_address: shippingAddress.trim(),
          items: cart.map(({ laptop, quantity }) => ({
            laptop_id: laptop.id,
            quantity,
          })),
        }),
      });

      clearCart();
      setShippingAddress("");
      onClose();
      showToast(`Order #${order.id} confirmed ($${Number(order.total_amount).toFixed(2)})!`);
      if (onOrderSuccess) onOrderSuccess();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <aside className="drawer">
        <div className="drawer-header">
          <h2>Enterprise Cart</h2>
          <button type="button" className="btn-ghost" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="drawer-body">
          {cart.length === 0 ? (
            <div className="empty-state">
              <p>Your cart is currently empty.</p>
              <span className="muted">Add workstations from the catalog to begin checkout.</span>
            </div>
          ) : (
            cart.map(({ laptop, quantity }) => (
              <div key={laptop.id} className="cart-item">
                <div className="cart-item-info">
                  <strong>{laptop.brand} {laptop.model_name}</strong>
                  <span className="muted">
                    ${Number(laptop.price).toFixed(2)} × {quantity} ={" "}
                    <strong>${(Number(laptop.price) * quantity).toFixed(2)}</strong>
                  </span>
                </div>

                <div className="cart-item-controls">
                  <button
                    type="button"
                    className="qty-btn"
                    onClick={() => updateCartQty(laptop.id, -1)}
                  >
                    {quantity === 1 ? <Trash2 size={14} /> : <Minus size={14} />}
                  </button>
                  <span className="qty-value">{quantity}</span>
                  <button
                    type="button"
                    className="qty-btn"
                    onClick={() => updateCartQty(laptop.id, 1)}
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <form className="drawer-footer" onSubmit={handleCheckout}>
          <div className="total-row">
            <span>Order Total</span>
            <strong>${cartTotal.toFixed(2)}</strong>
          </div>

          <input
            type="text"
            placeholder="Delivery address (min 10 characters)..."
            value={shippingAddress}
            onChange={(e) => setShippingAddress(e.target.value)}
            disabled={cart.length === 0 || submitting}
          />

          <button
            type="submit"
            className="btn-primary btn-block"
            disabled={cart.length === 0 || submitting}
          >
            <span>{submitting ? "Processing..." : "Complete Order"}</span>
            <ArrowRight size={16} />
          </button>
        </form>
      </aside>
    </>
  );
}