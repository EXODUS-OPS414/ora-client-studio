import { useState } from "react";
import { Plus } from "lucide-react";

export function AddProductionItem({ onAdd, busy }) {
  const [label, setLabel] = useState("");
  const [quantity, setQuantity] = useState("");
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    const units = Number(quantity);
    if (label.trim().length < 2) {
      setError("Name the item being tracked.");
      return;
    }
    if (!units || units < 1) {
      setError("Enter how many units this item covers.");
      return;
    }
    setError("");
    const added = await onAdd({ label: label.trim(), quantity: Math.round(units) });
    if (added) {
      setLabel("");
      setQuantity("");
    }
  };

  return (
    <form onSubmit={submit} className="border-t border-border px-4 py-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[180px] flex-1">
          <label htmlFor="item-label" className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Item
          </label>
          <input
            id="item-label"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Heavyweight tee — black, chest crest"
            className="mt-1 min-h-[38px] w-full border border-border bg-card px-2.5 text-[12.5px] outline-none focus:border-foreground"
          />
        </div>
        <div className="w-[110px]">
          <label htmlFor="item-quantity" className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Units
          </label>
          <input
            id="item-quantity"
            type="number"
            min="1"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            placeholder="48"
            className="mt-1 min-h-[38px] w-full border border-border bg-card px-2.5 text-[12.5px] tabular-nums outline-none focus:border-foreground"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[38px] items-center gap-1.5 bg-foreground px-3 text-[11.5px] text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add item
        </button>
      </div>
      {error ? <p className="mt-2 text-[11.5px] text-destructive">{error}</p> : null}
    </form>
  );
}