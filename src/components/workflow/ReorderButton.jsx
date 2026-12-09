import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";
import { createReorder } from "@/lib/workflow-fns";
import { describeError } from "@/lib/useCommand";
import { Button, ErrorNotice } from "@/components/workflow/ui";

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

// Starts a new project from a completed one: same garments, decoration, delivery details and
// approved artwork. It begins at "inquiry received" and is quoted at current pricing and
// availability, so nothing is promised at the old price. One id per screen: a double tap or a
// retry after a lost response opens the same new project instead of a second one.
export function ReorderButton({ projectId, studio, label = "Reorder" }) {
  const navigate = useNavigate();
  const [commandId] = useState(newId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const start = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await createReorder({ data: { project_id: projectId, command_id: commandId, origin: window.location.origin } });
      if (!result?.ok) {
        setError(result);
        return;
      }
      navigate(studio ? { to: "/studio/projects/$code", params: { code: result.project_code } } : { to: "/projects/$code", params: { code: result.project_code } });
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2">
      <Button variant="secondary" pending={busy} onClick={start}>
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> {label}
      </Button>
      <p className="text-[11px] text-muted-foreground">Keeps the garments, decoration, artwork and delivery details. Pricing and availability are confirmed afresh with a new quote.</p>
      <ErrorNotice error={error} onRetry={start} />
    </div>
  );
}
