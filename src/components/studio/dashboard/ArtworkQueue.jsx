import { Link } from "@tanstack/react-router";
import { FileText } from "lucide-react";

export function ArtworkQueue({ files, onOpen, onReview, busyId }) {
  return (
    <section className="border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="text-[11px] uppercase tracking-[0.18em]">Artwork awaiting review</h2>
        <span className="text-[11px] tabular-nums text-muted-foreground">{files.length}</span>
      </header>

      {files.length === 0 ? (
        <p className="px-4 py-5 text-[12px] text-muted-foreground">
          Every uploaded file has been reviewed. New client artwork lands here first.
        </p>
      ) : (
        <ul>
          {files.map((file) => (
            <li key={file.id} className="border-b border-border px-4 py-3 last:border-b-0">
              <div className="flex items-start gap-3">
                <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px]">{file.file_name}</p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    <Link
                      to="/studio/production/$code"
                      params={{ code: file.project_code }}
                      className="underline decoration-border underline-offset-4 hover:text-foreground"
                    >
                      {file.project_code}
                    </Link>{" "}
                    · {file.uploaded_by_name || "Client"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpen(file)}
                    disabled={!file.url}
                    className="inline-flex min-h-[32px] items-center border border-border px-2.5 text-[11px] transition-colors hover:border-foreground disabled:opacity-40"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => onReview(file)}
                    disabled={busyId === file.id}
                    className="inline-flex min-h-[32px] items-center bg-foreground px-2.5 text-[11px] text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {busyId === file.id ? "Saving…" : "Reviewed"}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}