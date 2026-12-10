import { useState } from "react";
import { X } from "lucide-react";
import { useStore } from "../context/StoreContext";

export default function AuthModal({ isOpen, onClose }) {
  const { login, register } = useStore();
  const [tab, setTab] = useState("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("customer");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (tab === "login") {
        await login(email.trim(), password);
        onClose();
      } else {
        await register(fullName.trim(), email.trim(), password, role);
        setTab("login");
        setPassword("");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal">
      <div className="modal-card">
        <div className="modal-header">
          <div className="auth-tabs">
            <button
              type="button"
              className={`tab-btn ${tab === "login" ? "active" : ""}`}
              onClick={() => { setTab("login"); setError(""); }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === "register" ? "active" : ""}`}
              onClick={() => { setTab("register"); setError(""); }}
            >
              Create Account
            </button>
          </div>
          <button type="button" className="btn-ghost" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form className="stacked-form" onSubmit={handleSubmit}>
          {tab === "register" && (
            <>
              <input
                type="text"
                placeholder="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                minLength={2}
              />
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="customer">Customer Account</option>
                <option value="admin">Store Admin Account</option>
              </select>
            </>
          )}

          <input
            type="email"
            placeholder="Work Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <input
            type="password"
            placeholder={tab === "register" ? "Password (min 8 chars)" : "Password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={tab === "register" ? 8 : 1}
          />

          {error && <p className="auth-feedback">{error}</p>}

          <button type="submit" className="btn-primary btn-block" disabled={loading}>
            {loading
              ? "Please wait..."
              : tab === "login"
              ? "Sign In"
              : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}