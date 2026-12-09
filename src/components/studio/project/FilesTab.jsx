import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { FileUploader } from "@/components/workflow/FileUploader";
import { Button, Empty, ErrorNotice, Panel } from "@/components/workflow/ui";
import { TextInput } from "@/components/intake/fields";
import { useProject } from "@/components/studio/project/context";

export function FilesTab() {
  const { view, cmd } = useProject();
  const clientFiles = view.files.filter((f) => f.uploaded_by_role !== "studio");
  const studioFiles = view.files.filter((f) => f.uploaded_by_role === "studio");
  const closed = ["completed", "cancelled"].includes(view.project.status);
  return (
    <div className="space-y-5">
      <Panel title={`Client files (${clientFiles.length})`} id="client-files">
        {clientFiles.length ? (
          <ul className="divide-y divide-border">
            {clientFiles.map((file) => (
              <ClientFile key={file.id} file={file} />
            ))}
          </ul>
        ) : (
          <Empty>The client has not uploaded files.</Empty>
        )}
      </Panel>

      <Panel
        title={`Studio files (${studioFiles.length})`}
        id="studio-files"
        action={
          closed ? null : (
            <FileUploader
              label="Upload proofs or files"
              kind="proof"
              onUploaded={(files) => cmd.run("add_files", { files, visible_to_client: false }, { success: `${files.length} file${files.length === 1 ? "" : "s"} added. Not yet visible to the client.` })}
            />
          )
        }
      >
        <ErrorNotice error={cmd.error?.command === "add_files" || cmd.error?.command === "share_file" ? cmd.error : null} className="m-4" />
        {studioFiles.length ? (
          <ul className="divide-y divide-border">
            {studioFiles.map((file) => (
              <li key={file.id} id={`file-${file.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <FileName file={file} />
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-muted-foreground">{file.visible_to_client ? "Visible to client" : "Internal"}</span>
                  <Button
                    variant="secondary"
                    className="min-h-[36px]"
                    pending={cmd.pending === "share_file"}
                    onClick={() => cmd.run("share_file", { file_id: file.id, visible_to_client: !file.visible_to_client }, { success: file.visible_to_client ? "Hidden from the client." : "Shared with the client." })}
                  >
                    {file.visible_to_client ? "Hide from client" : "Share with client"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No studio files yet. Upload proofs here, then send them for approval from the Approvals tab.</Empty>
        )}
      </Panel>
    </div>
  );
}

function FileName({ file }) {
  return (
    <div className="min-w-0">
      {file.url ? (
        <a href={file.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[12.5px] underline-offset-4 hover:underline">
          {file.file_name}
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      ) : (
        <span className="text-[12.5px]">{file.file_name} <span className="text-muted-foreground">(link unavailable)</span></span>
      )}
      <p className="mt-0.5 text-[10.5px] text-muted-foreground">
        {file.kind} · {file.uploaded_by_name || (file.uploaded_by_role === "studio" ? "Studio" : "Client")} · {formatDateTime(file.created_date)}
      </p>
    </div>
  );
}

function ClientFile({ file }) {
  const { cmd } = useProject();
  const [replacing, setReplacing] = useState(false);
  const [note, setNote] = useState("");
  const reviewed = file.review_status === "reviewed";
  const review = (outcome) =>
    cmd.run("review_file", { file_id: file.id, outcome, ...(outcome === "needs_replacement" ? { note } : {}) }, { success: outcome === "accepted" ? "File accepted." : "Replacement requested. The client has been emailed." });
  return (
    <li id={`file-${file.id}`} className="scroll-mt-24 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FileName file={file} />
        {reviewed ? (
          <span className="text-[11px] text-muted-foreground">
            Reviewed{file.note ? ` · replacement requested: ${file.note}` : " · accepted"} {file.reviewed_by ? `by ${file.reviewed_by}` : ""}
          </span>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-[36px]" pending={cmd.pending === "review_file"} onClick={() => review("accepted")}>
              Accept
            </Button>
            <Button variant="secondary" className="min-h-[36px]" onClick={() => setReplacing((v) => !v)} aria-expanded={replacing}>
              Needs replacement
            </Button>
          </div>
        )}
      </div>
      {replacing && !reviewed ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <label htmlFor={`replace-${file.id}`} className="sr-only">
            What should the client replace?
          </label>
          <TextInput id={`replace-${file.id}`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please send a vector (AI/EPS) version" className="min-w-[240px] flex-1" maxLength={1000} />
          <Button disabled={!note.trim()} pending={cmd.pending === "review_file"} onClick={() => review("needs_replacement")}>
            Ask the client
          </Button>
        </div>
      ) : null}
      {cmd.error?.command === "review_file" ? <ErrorNotice error={cmd.error} className="mt-2" /> : null}
    </li>
  );
}
