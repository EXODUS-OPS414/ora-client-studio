import { useRef, useState } from "react";
import { FileText, Loader2, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ErrorText } from "@/components/landing/primitives";

const formatBytes = (bytes) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export function UploadDrop({ id, copy, accept, files, busy, error, maxFiles, onAdd, onRemove }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const full = files.length >= maxFiles;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p id={`${id}-label`} className="text-[12px] uppercase tracking-ora-label text-ora-champagne">
          {copy.label} <span className="ml-1">(optional)</span>
        </p>
        <span className="text-[11.5px] tabular-nums text-ora-muted">
          {files.length}/{maxFiles}
        </span>
      </div>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!full) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!full) onAdd(event.dataTransfer.files);
        }}
        className={cn(
          "mt-2.5 flex flex-col items-center gap-4 rounded-ora-field border border-dashed px-5 py-7 text-center transition-colors duration-ora-fast sm:flex-row sm:text-left",
          dragging ? "border-ora-champagne bg-ora-raised" : "border-ora-line-strong bg-ora-field/60",
        )}
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-ora-champagne/60 text-ora-champagne">
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="h-4 w-4" aria-hidden="true" strokeWidth={1.6} />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] text-ora-text">
            {busy ? `Uploading ${busy} file${busy > 1 ? "s" : ""} privately…` : "Drop files here, or browse."}
          </p>
          <p id={`${id}-hint`} className="mt-1 text-[12.5px] font-light leading-relaxed text-ora-muted">
            {copy.hint} {copy.privacy}
          </p>
        </div>
        <button
          type="button"
          id={id}
          disabled={full}
          aria-describedby={`${id}-label ${id}-hint`}
          onClick={() => inputRef.current?.click()}
          className="inline-flex min-h-[46px] shrink-0 items-center rounded-ora-button border border-ora-champagne/70 px-6 text-[12.5px] font-medium uppercase tracking-ora-label text-ora-text transition-colors hover:border-ora-champagne hover:bg-ora-champagne/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus disabled:opacity-40"
        >
          Browse
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={accept}
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
          onChange={(event) => {
            onAdd(event.target.files);
            event.target.value = "";
          }}
        />
      </div>
      <div aria-live="polite">
        <ErrorText>{error}</ErrorText>
      </div>
      {files.length ? (
        <ul className="mt-3 divide-y divide-ora-line rounded-ora-field border border-ora-line bg-ora-field" aria-label="Attached files">
          {files.map((file) => (
            <li key={file.file_uri} className="flex items-center justify-between gap-3 py-1.5 pl-4 pr-1.5">
              <span className="flex min-w-0 items-center gap-3">
                <FileText className="h-4 w-4 shrink-0 text-ora-champagne" aria-hidden="true" strokeWidth={1.6} />
                <span className="truncate text-[13px] text-ora-text">{file.file_name}</span>
                <span className="shrink-0 text-[11.5px] text-ora-muted">{formatBytes(file.size)}</span>
              </span>
              <button
                type="button"
                onClick={() => onRemove(file.file_uri)}
                aria-label={`Remove ${file.file_name}`}
                className="flex h-10 w-10 items-center justify-center text-ora-muted transition-colors hover:text-ora-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-ora-focus"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}