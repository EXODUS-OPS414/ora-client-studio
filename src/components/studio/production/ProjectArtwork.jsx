import { FileText } from "lucide-react";
import { formatDate } from "@/lib/format";

export function ProjectArtwork({ files, onOpen, onReview, busyId }) {
  return (
    <section className="border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="text-[11px] uppercase tracking-[0.18em]">Client artwork</h2>
        <span className="text-[11px] tabular-nums text-muted-foreground">{files.length}</span>
      </header>
      {files.length === 0 ? (
        <p className="px-4 py-4 text-[12px] text-muted-foreground">No files uploaded with this project.</p>
      ) : (
        <ul>
          {files.map((file) => (
            <li key={file.id} className="border-b border-border px-4 py-3 last:border-b-0">
              <div className="flex items-start gap-3">
                <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px]">{file.file_name}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {file.review_status === "reviewed"
                      ? `Reviewed${file.reviewed_at ? ` ${formatDate(file.reviewed_at)}` : ""}`
                      : "Awaiting review"}
                    {file.uploaded_by_name ? ` · ${file.uploaded_by_name}` : ""}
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
                    className="inline-flex min-h-[32px] items-center border border-border px-2.5 text-[11px] transition-colors hover:border-foreground disabled:opacity-50"
                  >
                    {file.review_status === "reviewed" ? "Reopen" : "Reviewed"}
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