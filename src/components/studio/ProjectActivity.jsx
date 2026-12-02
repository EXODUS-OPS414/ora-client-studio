import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { studioPostUpdate } from "@/lib/server-fns";
import { formatDateTime } from "@/lib/format";
import { TextArea } from "@/components/intake/fields";

export function ProjectActivity({ project, activities }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [visible, setVisible] = useState(true);
  const [busy, setBusy] = useState(false);

  const post = async (event) => {
    event.preventDefault();
    if (message.trim().length < 2) return;
    setBusy(true);
    try {
      await studioPostUpdate({
        data: { project_id: project.id, message: message.trim(), visible_to_client: visible },
      });
      setMessage("");
      await router.invalidate();
      toast.success(visible ? "Update posted to the client" : "Internal note added");
    } catch (error) {
      toast.error(error?.message || "Could not post the update");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="border border-border bg-card">
      <header className="border-b border-border px-4 py-3">
        <h2 className="text-[11px] uppercase tracking-[0.18em]">Timeline and communication</h2>
      </header>

      <form onSubmit={post} className="space-y-3 border-b border-border p-4">
        <TextArea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Post an update, ask for a missing detail, or record an internal note…"
          aria-label="Update message"
          className="min-h-[88px] text-[13px]"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
            <input
              type="checkbox"
              checked={visible}
              onChange={(event) => setVisible(event.target.checked)}
              className="h-4 w-4 border-border accent-foreground"
            />
            Visible to the client
          </label>
          <button
            type="submit"
            disabled={busy || message.trim().length < 2}
            className="inline-flex min-h-[40px] items-center bg-foreground px-4 text-[12px] text-primary-foreground disabled:opacity-50"
          >
            {busy ? "Posting…" : visible ? "Post update" : "Save internal note"}
          </button>
        </div>
      </form>

      {activities.length ? (
        <ol className="divide-y divide-border">
          {activities.map((activity) => (
            <li key={activity.id} className="px-4 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[12.5px] font-medium">{activity.title}</p>
                <p className="text-[10.5px] text-muted-foreground">{formatDateTime(activity.created_date)}</p>
              </div>
              {activity.body ? (
                <p className="mt-1 whitespace-pre-line text-[12px] leading-relaxed text-muted-foreground">
                  {activity.body}
                </p>
              ) : null}
              <p className="mt-1 text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">
                {activity.visible_to_client ? "Client visible" : "Internal"}
                {activity.actor_name ? ` · ${activity.actor_name}` : ""}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="px-4 py-4 text-[12px] text-muted-foreground">No activity recorded yet.</p>
      )}
    </section>
  );
}