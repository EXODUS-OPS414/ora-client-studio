import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { getSharedBoard } from "@/lib/studio-fns";
import { SiteShell } from "@/components/site/SiteShell";
import { BoardGrid } from "@/components/studio/whiteboard/BoardGrid";

export const Route = createFileRoute("/_authed/whiteboard")({
  head: () => ({
    meta: [
      { title: "Studio live — ORA Collective Studios" },
      { name: "description", content: "The ORA studio whiteboard: concepts, sketches, mockups and ideas in progress." },
    ],
  }),
  component: LiveStudioPage,
});

function LiveStudioPage() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await getSharedBoard({ data: {} });
      setNotes(response.notes ?? []);
      setUpdatedAt(new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
      setError("");
    } catch (err) {
      setError(err?.message || "Could not load the studio board.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [load]);

  return (
    <SiteShell>
      <div className="px-[clamp(18px,4.2vw,68px)] py-10 sm:py-14">
        <div className="mx-auto max-w-[1180px]">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
            <div>
              <p className="label-eyebrow">Studio live</p>
              <h1 className="mt-2 font-display text-[clamp(1.9rem,3.4vw,2.8rem)] leading-tight tracking-[-0.01em]">
                What we're working on right now.
              </h1>
              <p className="mt-2 max-w-[58ch] text-[13px] leading-relaxed text-muted-foreground">
                Our shared whiteboard — concepts, sketches, mockups and notes as they happen. It updates on its own.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-2 text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">
                <span className="h-1.5 w-1.5 animate-pulse bg-success" aria-hidden="true" />
                Live{updatedAt ? ` · ${updatedAt}` : ""}
              </span>
              <button
                type="button"
                onClick={load}
                className="inline-flex min-h-[38px] items-center gap-2 border border-border px-3 text-[11.5px] transition-colors hover:border-foreground"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Refresh
              </button>
            </div>
          </div>

          {error ? (
            <p className="mt-4 border border-destructive/40 p-3 text-[12px] text-destructive">{error}</p>
          ) : null}

          <div className="mt-6">
            {loading ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((key) => (
                  <div key={key} className="h-[180px] animate-pulse border border-border bg-card" />
                ))}
              </div>
            ) : (
              <BoardGrid notes={notes} empty="The board is quiet right now. New work appears here as the studio pins it." />
            )}
          </div>
        </div>
      </div>
    </SiteShell>
  );
}