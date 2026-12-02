import { useRef, useState } from "react";
import { FileText, Loader2, Paperclip, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { ACCEPTED_FILE_TYPES, MAX_FILES, MAX_FILE_MB } from "@/lib/intakeOptions";

export function FileField({ files, onChange, disabled }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  const addFiles = async (list) => {
    setError("");
    const incoming = Array.from(list ?? []);
    if (!incoming.length) return;
    if (files.length + incoming.length > MAX_FILES) {
      setError(`You can attach up to ${MAX_FILES} files.`);
      return;
    }
    setUploading(true);
    try {
      const uploaded = [];
      for (const file of incoming) {
        if (file.size > MAX_FILE_MB * 1024 * 1024) {
          setError(`${file.name} is larger than ${MAX_FILE_MB}MB.`);
          continue;
        }
        if (file.type && !ACCEPTED_FILE_TYPES.includes(file.type)) {
          setError(`${file.name} is not an accepted format. Use an image, PDF, AI, EPS or PSD file.`);
          continue;
        }
        const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
        uploaded.push({
          file_uri,
          file_name: file.name,
          file_type: file.type || "application/octet-stream",
          kind: /logo|brand|mark/i.test(file.name) ? "logo" : "inspiration",
        });
      }
      if (uploaded.length) onChange([...files, ...uploaded]);
    } catch (err) {
      setError(err?.message ? `Upload failed: ${err.message}` : "Upload failed. Please try again.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!disabled) addFiles(event.dataTransfer.files);
        }}
        className={`border border-dashed p-5 text-center transition-colors ${
          dragging ? "border-foreground bg-background" : "border-border bg-card"
        }`}
      >
        <Paperclip className="mx-auto h-5 w-5 text-muted-foreground" aria-hidden="true" strokeWidth={1.5} />
        <p className="mt-2 text-[12.5px] text-foreground">Drag artwork here, or choose a file</p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          Images, PDF, AI, EPS or PSD · up to {MAX_FILE_MB}MB each · {MAX_FILES} files. Stored privately.
        </p>
        <button
          type="button"
          disabled={uploading || disabled}
          onClick={() => inputRef.current?.click()}
          className="mt-3 inline-flex min-h-[40px] items-center gap-2 border border-border px-4 text-[12px] transition-colors hover:border-foreground disabled:opacity-50"
        >
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
          {uploading ? "Uploading…" : "Choose file"}
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_FILE_TYPES.join(",")}
          className="sr-only"
          onChange={(event) => addFiles(event.target.files)}
        />
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-[11.5px] text-destructive">
          {error}
        </p>
      ) : null}

      {files.length ? (
        <ul className="mt-3 divide-y divide-border border border-border bg-card">
          {files.map((file) => (
            <li key={file.file_uri} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <span className="flex min-w-0 items-center gap-2">
                <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="truncate text-[12px] text-foreground">{file.file_name}</span>
              </span>
              <button
                type="button"
                onClick={() => onChange(files.filter((item) => item.file_uri !== file.file_uri))}
                aria-label={`Remove ${file.file_name}`}
                className="flex h-8 w-8 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}