import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { studioUpdateProject } from "@/lib/server-fns";
import { STATUSES } from "@/lib/intakeOptions";
import { Field, SelectField, TextArea, TextInput } from "@/components/intake/fields";

export function ProjectControlPanel({ project }) {
  const router = useRouter();
  const [form, setForm] = useState({
    status: project.status || "",
    priority: project.priority || "normal",
    owner_email: project.owner_email || "",
    owner_name: project.owner_name || "",
    next_action: project.next_action || "",
    next_action_due: (project.next_action_due || "").slice(0, 10),
    confirmed_delivery: (project.confirmed_delivery || "").slice(0, 10),
    internal_notes: project.internal_notes || "",
  });
  const [saving, setSaving] = useState(false);

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const save = async () => {
    setSaving(true);
    try {
      await studioUpdateProject({ data: { id: project.id, ...form } });
      toast.success("Project updated");
      await router.invalidate();
    } catch (error) {
      toast.error(error?.message || "Could not save the project");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="border border-border bg-card">
      <header className="border-b border-border px-4 py-3">
        <h2 className="text-[11px] uppercase tracking-[0.18em]">Project control</h2>
      </header>
      <div className="space-y-4 p-4">
        <Field id="status" label="Status" required optionalLabel="">
          <select
            id="status"
            value={form.status}
            onChange={set("status")}
            className="min-h-[48px] w-full appearance-none border border-border bg-card px-3 text-[15px] focus:border-foreground focus:outline-none"
          >
            {STATUSES.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>
        </Field>
        <p className="-mt-2 text-[10.5px] text-muted-foreground">
          Client-visible. Changing status records an update on the project timeline.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="priority" label="Priority">
            <SelectField id="priority" value={form.priority} onChange={set("priority")} options={["normal", "high", "urgent"]} />
          </Field>
          <Field id="next_action_due" label="Next action due">
            <TextInput id="next_action_due" type="date" value={form.next_action_due} onChange={set("next_action_due")} />
          </Field>
        </div>

        <Field id="next_action" label="Next action" hint="Shown to the client as their next required step.">
          <TextInput id="next_action" value={form.next_action} onChange={set("next_action")} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="owner_email" label="Assigned owner email">
            <TextInput id="owner_email" type="email" value={form.owner_email} onChange={set("owner_email")} />
          </Field>
          <Field id="owner_name" label="Owner name">
            <TextInput id="owner_name" value={form.owner_name} onChange={set("owner_name")} />
          </Field>
        </div>

        <Field
          id="confirmed_delivery"
          label="Confirmed delivery"
          hint="Only set once capacity and supplier availability are verified."
        >
          <TextInput id="confirmed_delivery" type="date" value={form.confirmed_delivery} onChange={set("confirmed_delivery")} />
        </Field>

        <Field id="internal_notes" label="Internal notes" hint="Never shown to the client.">
          <TextArea id="internal_notes" value={form.internal_notes} onChange={set("internal_notes")} className="min-h-[96px]" />
        </Field>

        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 bg-foreground px-4 text-[12.5px] font-medium text-primary-foreground disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
          {saving ? "Saving…" : "Save project"}
        </button>
      </div>
    </section>
  );
}