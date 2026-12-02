import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { studioCreateTask, studioUpdateTask } from "@/lib/server-fns";
import { formatDate, isOverdue } from "@/lib/format";
import { TextInput } from "@/components/intake/fields";

export function ProjectTasks({ project, tasks }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);

  const add = async (event) => {
    event.preventDefault();
    if (title.trim().length < 2) return;
    setBusy(true);
    try {
      await studioCreateTask({
        data: {
          project_id: project.id,
          project_code: project.project_code,
          title: title.trim(),
          due_date: due || undefined,
          assignee_email: project.owner_email || undefined,
        },
      });
      setTitle("");
      setDue("");
      await router.invalidate();
    } catch (error) {
      toast.error(error?.message || "Could not add the task");
    } finally {
      setBusy(false);
    }
  };

  const complete = async (id) => {
    await studioUpdateTask({ data: { id, status: "done" } });
    await router.invalidate();
  };

  return (
    <section className="border border-border bg-card">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="text-[11px] uppercase tracking-[0.18em]">Tasks</h2>
        <span className="text-[11px] tabular-nums text-muted-foreground">
          {tasks.filter((task) => task.status === "open").length} open
        </span>
      </header>

      {tasks.length ? (
        <ul className="divide-y divide-border">
          {tasks.map((task) => (
            <li key={task.id} className="flex items-start gap-3 px-4 py-3">
              <button
                type="button"
                onClick={() => task.status === "open" && complete(task.id)}
                aria-label={task.status === "open" ? `Complete ${task.title}` : `${task.title} completed`}
                disabled={task.status === "done"}
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border transition-colors ${
                  task.status === "done"
                    ? "border-success/40 bg-success/10 text-success"
                    : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
                }`}
              >
                <Check className="h-3 w-3" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <p className={`text-[12.5px] leading-snug ${task.status === "done" ? "text-muted-foreground line-through" : ""}`}>
                  {task.title}
                </p>
                <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                  {task.due_date ? (
                    <span className={isOverdue(task.due_date) && task.status === "open" ? "text-destructive" : ""}>
                      Due {formatDate(task.due_date)}
                    </span>
                  ) : (
                    "No due date"
                  )}
                  {task.assignee_email ? ` · ${task.assignee_email}` : ""}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-4 text-[12px] text-muted-foreground">No tasks yet.</p>
      )}

      <form onSubmit={add} className="space-y-2 border-t border-border p-4">
        <TextInput
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Add a task"
          aria-label="New task title"
          className="min-h-[42px] text-[13px]"
        />
        <div className="flex gap-2">
          <TextInput
            type="date"
            value={due}
            onChange={(event) => setDue(event.target.value)}
            aria-label="Task due date"
            className="min-h-[42px] flex-1 text-[13px]"
          />
          <button
            type="submit"
            disabled={busy || title.trim().length < 2}
            className="inline-flex min-h-[42px] items-center gap-1.5 bg-foreground px-3 text-[12px] text-primary-foreground disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
        </div>
      </form>
    </section>
  );
}