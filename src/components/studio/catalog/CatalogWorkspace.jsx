import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { listCatalog, saveGarment, setGarmentStatus } from "@/lib/catalog-fns";
import { describeError } from "@/lib/useCommand";
import { CatalogList } from "@/components/studio/catalog/CatalogList";
import { CatalogForm } from "@/components/studio/catalog/CatalogForm";
import { Button } from "@/components/workflow/ui";

export function CatalogWorkspace({ defaultMargin = 35 }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null); // a garment being edited, or {} for a new one
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);
  const load = useServerFn(listCatalog);
  const save = useServerFn(saveGarment);
  const setStatus = useServerFn(setGarmentStatus);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await load());
      setError("");
    } catch (err) {
      setError(describeError(err).message || "Could not load the garment catalogue.");
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const submit = async (payload) => {
    setSaving(true);
    setFormError(null);
    try {
      const result = await save({ data: payload });
      setItems((prev) => {
        const next = prev.filter((item) => item.id !== result.garment.id);
        return [result.garment, ...next];
      });
      setEditing(null);
      toast.success(`${result.garment.name} saved.`);
    } catch (err) {
      setFormError(describeError(err));
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (garment, status) => {
    try {
      const result = await setStatus({ data: { id: garment.id, status } });
      setItems((prev) => prev.map((item) => (item.id === garment.id ? result.garment : item)));
      toast.success(status === "approved" ? `${garment.name} approved for quoting.` : `${garment.name} marked ${status}.`);
    } catch (err) {
      setError(describeError(err).message || "Could not update that garment.");
    }
  };

  return (
    <div className="mx-auto max-w-[1080px] px-5 py-8 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="label-eyebrow">Garments</p>
          <h1 className="mt-2 font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-tight tracking-[-0.01em]">The garments you already trust.</h1>
          <p className="mt-2 max-w-[62ch] text-[12.5px] leading-relaxed text-muted-foreground">
            Each garment carries its price ladder: the per-piece price rises as the quantity drops. Quotes fill themselves in from
            here. A garment sourced for one client stays in sampling until you have seen a sample.
          </p>
        </div>
        <Button onClick={() => setEditing({})} disabled={!!editing}>
          Add a garment
        </Button>
      </div>

      {error ? <p className="mt-4 border border-destructive/40 p-3 text-[12px] text-destructive">{error}</p> : null}

      {editing ? (
        <div className="mt-6">
          <CatalogForm
            garment={editing.id ? editing : null}
            defaultMargin={defaultMargin}
            saving={saving}
            error={formError}
            onSave={submit}
            onCancel={() => {
              setEditing(null);
              setFormError(null);
            }}
          />
        </div>
      ) : null}

      <div className="mt-6">
        <CatalogList items={items} loading={loading} onEdit={setEditing} onStatus={changeStatus} />
      </div>
    </div>
  );
}