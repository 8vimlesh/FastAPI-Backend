import { useEffect, useState } from "react";
import { PlusCircle, Save, XCircle } from "lucide-react";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

const INITIAL_FORM = {
  sku: "",
  brand: "",
  model_name: "",
  cpu: "",
  ram_gb: "16",
  storage_gb: "512",
  price: "1299.00",
  stock_quantity: "10",
  description: "",
};

export default function AdminPanel({ editingLaptop, onCancelEdit, onSaved }) {
  const { showToast } = useStore();
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingLaptop) {
      setForm({
        sku: editingLaptop.sku,
        brand: editingLaptop.brand,
        model_name: editingLaptop.model_name,
        cpu: editingLaptop.cpu,
        ram_gb: String(editingLaptop.ram_gb),
        storage_gb: String(editingLaptop.storage_gb),
        price: String(editingLaptop.price),
        stock_quantity: String(editingLaptop.stock_quantity),
        description: editingLaptop.description || "",
      });
    } else {
      setForm(INITIAL_FORM);
    }
  }, [editingLaptop]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === "sku" ? value.toUpperCase() : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    const payload = {
      sku: form.sku.trim(),
      brand: form.brand.trim(),
      model_name: form.model_name.trim(),
      cpu: form.cpu.trim(),
      ram_gb: Number(form.ram_gb),
      storage_gb: Number(form.storage_gb),
      price: Number(form.price),
      stock_quantity: Number(form.stock_quantity),
      description: form.description.trim() || null,
    };

    try {
      if (editingLaptop) {
        await apiRequest(`/laptops/${editingLaptop.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        showToast(`Updated ${payload.brand} ${payload.model_name}!`);
      } else {
        await apiRequest("/laptops", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        showToast(`Added ${payload.brand} ${payload.model_name} to catalog!`);
      }
      setForm(INITIAL_FORM);
      if (onSaved) onSaved();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="card admin-panel">
      <div className="section-header">
        <div>
          <h2>{editingLaptop ? `Edit Workstation (${editingLaptop.sku})` : "Add New Enterprise Workstation"}</h2>
          <p className="muted">Admin Inventory Console — changes reflect immediately in the live catalog.</p>
        </div>
        {editingLaptop && (
          <button type="button" className="btn-ghost" onClick={onCancelEdit}>
            <XCircle size={16} />
            <span>Cancel Edit</span>
          </button>
        )}
      </div>

      <form className="admin-grid-form" onSubmit={handleSubmit}>
        <div className="field-group">
          <label>SKU (Uppercase & Hyphens)</label>
          <input
            name="sku"
            placeholder="e.g. LEN-X1C-G12"
            value={form.sku}
            onChange={handleChange}
            pattern="^[A-Z0-9\-]+$"
            required
          />
        </div>

        <div className="field-group">
          <label>Brand</label>
          <input
            name="brand"
            placeholder="e.g. Lenovo"
            value={form.brand}
            onChange={handleChange}
            required
          />
        </div>

        <div className="field-group">
          <label>Model Name</label>
          <input
            name="model_name"
            placeholder="e.g. ThinkPad X1 Carbon Gen 12"
            value={form.model_name}
            onChange={handleChange}
            required
          />
        </div>

        <div className="field-group">
          <label>Processor (CPU)</label>
          <input
            name="cpu"
            placeholder="e.g. Intel Core Ultra 7 165U"
            value={form.cpu}
            onChange={handleChange}
            required
          />
        </div>

        <div className="field-group">
          <label>Memory (RAM)</label>
          <select name="ram_gb" value={form.ram_gb} onChange={handleChange}>
            <option value="8">8 GB</option>
            <option value="16">16 GB</option>
            <option value="32">32 GB</option>
            <option value="64">64 GB</option>
            <option value="128">128 GB</option>
          </select>
        </div>

        <div className="field-group">
          <label>NVMe Storage (GB)</label>
          <input
            type="number"
            name="storage_gb"
            min="128"
            max="8192"
            step="128"
            value={form.storage_gb}
            onChange={handleChange}
            required
          />
        </div>

        <div className="field-group">
          <label>Unit Price ($ Min 199)</label>
          <input
            type="number"
            name="price"
            min="199"
            step="0.01"
            value={form.price}
            onChange={handleChange}
            required
          />
        </div>

        <div className="field-group">
          <label>Stock Quantity</label>
          <input
            type="number"
            name="stock_quantity"
            min="0"
            value={form.stock_quantity}
            onChange={handleChange}
            required
          />
        </div>

        <div className="field-group full-span">
          <label>Technical Description (Optional)</label>
          <input
            name="description"
            placeholder="Display specs, ports, security features..."
            value={form.description}
            onChange={handleChange}
          />
        </div>

        <div className="full-span">
          <button type="submit" className="btn-primary" disabled={submitting}>
            {editingLaptop ? <Save size={16} /> : <PlusCircle size={16} />}
            <span>
              {submitting
                ? "Saving..."
                : editingLaptop
                ? "Save Workstation Changes"
                : "Publish to Catalog"}
            </span>
          </button>
        </div>
      </form>
    </section>
  );
}