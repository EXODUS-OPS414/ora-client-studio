import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getStudioDashboard, moveProjectStage, reviewProjectFile } from "@/lib/studio-fns";
import { StudioShell } from "@/components/studio/StudioShell";
import { StudioDashboard } from "@/components/studio/dashboard/StudioDashboard";

export const Route = createFileRoute("/_authed/studio/dashboard")({
  head: () => ({ meta: [{ title: "Studio dashboard — ORA Collective Studios" }] }),
  component: StudioDashboardPage,
});

function StudioDashboardPage() {
  const { user } = Route.useRouteContext();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getStudioDashboard({ data: {} }));
      setError("");
    } catch (err) {
      setError(err?.message || "Could not load the studio dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openFile = (file) => {
    if (file.url) window.open(file.url, "_blank", "noopener,noreferrer");
  };

  const reviewFile = async (file) => {
    setBusyId(file.id);
    try {
      await reviewProjectFile({ data: { id: file.id } });
      await load();
    } catch (err) {
      setError(err?.message || "Could not update that file.");
    } finally {
      setBusyId("");
    }
  };

  // Dragging a project to another stage on the board moves its production pieces.
  const move = async (project, stage) => {
    const outcome = await moveProjectStage({ data: { project_id: project.id, stage } });
    if (outcome?.moved) await load();
    return outcome;
  };

  return (
    <StudioShell user={user} allowStaff>
      <StudioDashboard
        data={data}
        loading={loading}
        error={error}
        onRefresh={load}
        onOpenFile={openFile}
        onReviewFile={reviewFile}
        onMove={move}
        busyId={busyId}
      />
    </StudioShell>
  );
}