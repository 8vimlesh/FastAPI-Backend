import { Cpu, HardDrive, MemoryStick, ShoppingBag, Pencil, Trash2 } from "lucide-react";
import { useStore } from "../context/StoreContext";

export default function LaptopCard({ laptop, onEdit, onDelete }) {
  const { addToCart, isAdmin } = useStore();
  const inStock = laptop.stock_quantity > 0;

  return (
    <article className="laptop-card">
      <div>
        <div className="card-top">
          <span className="brand-label">{laptop.brand}</span>
          <span className="sku-tag">{laptop.sku}</span>
        </div>

        <h3>{laptop.model_name}</h3>

        <div className="spec-pills">
          <span className="pill">
            <Cpu size={13} /> {laptop.cpu}
          </span>
          <span className="pill">
            <MemoryStick size={13} /> {laptop.ram_gb}GB RAM
          </span>
          <span className="pill">
            <HardDrive size={13} /> {laptop.storage_gb}GB SSD
          </span>
        </div>

        {laptop.description && (
          <p className="card-desc">{laptop.description}</p>
        )}
      </div>

      <div className="card-footer">
        <div className="price-row">
          <span className="price">${Number(laptop.price).toFixed(2)}</span>
          <span className={`stock ${inStock ? "" : "out"}`}>
            {inStock ? `${laptop.stock_quantity} in stock` : "Out of stock"}
          </span>
        </div>

        <div className="card-actions">
          <button
            type="button"
            className="btn-primary btn-block"
            disabled={!inStock}
            onClick={() => addToCart(laptop)}
          >
            <ShoppingBag size={16} />
            <span>{inStock ? "Add to Cart" : "Unavailable"}</span>
          </button>

          {isAdmin && (
            <div className="admin-card-btns">
              <button
                type="button"
                className="btn-outline"
                onClick={() => onEdit(laptop)}
                title="Edit Laptop"
              >
                <Pencil size={15} />
              </button>
              <button
                type="button"
                className="btn-danger-outline"
                onClick={() => onDelete(laptop)}
                title="Delete Laptop"
              >
                <Trash2 size={15} />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}