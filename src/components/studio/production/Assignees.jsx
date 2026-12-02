import { useState } from "react";
import { X } from "lucide-react";

export function Assignees({ assignees, onAssign, onRemove, busy }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    const value = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      setError("Enter a valid email address.");
      return;
    }
    setError("");
    const ok = await onAssign({ email: value, name: name.trim() });
    if (ok) {
      setEmail("");
      setName("");
    }
  };

  return (
    <section className="border border-border bg-card">
      <header className="border-b border-border px-4 py-3">
        <h2 className="text-[11px] uppercase tracking-[0.18em]">Production team</h2>
      </header>

      {assignees.length === 0 ? (
        <p className="px-4 py-4 text-[12px] text-muted-foreground">
          No one assigned yet. Assigned members can open this project and move items through production.
        </p>
      ) : (
        <ul>
          {assignees.map((member) => (
            <li key={member.id} className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5 last:border-b-0">
              <div className="min-w-0">
                <p className="truncate text-[12.5px]">{member.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">{member.email}</p>
              </div>
              <button
                type="button"
                onClick={() => onRemove(member)}
                disabled={busy}
                aria-label={`Remove ${member.email}`}
                className="flex h-8 w-8 items-center justify-center text-muted-foreground transition-colors hover:text-destructive disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="border-t border-border px-4 py-3">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[170px] flex-1">
            <label htmlFor="assignee-email" className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              Email
            </label>
            <input
              id="assignee-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="maya@oracollective.com"
              className="mt-1 min-h-[38px] w-full border border-border bg-card px-2.5 text-[12.5px] outline-none focus:border-foreground"
            />
          </div>
          <div className="w-[130px]">
            <label htmlFor="assignee-name" className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              Name
            </label>
            <input
              id="assignee-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Maya"
              className="mt-1 min-h-[38px] w-full border border-border bg-card px-2.5 text-[12.5px] outline-none focus:border-foreground"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[38px] items-center bg-foreground px-3 text-[11.5px] text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            Assign
          </button>
        </div>
        {error ? <p className="mt-2 text-[11.5px] text-destructive">{error}</p> : null}
      </form>
    </section>
  );
}