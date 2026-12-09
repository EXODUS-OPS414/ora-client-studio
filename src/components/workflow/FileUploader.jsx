// Uploads to private storage, then hands the references to onUploaded (which runs the add_files
// command). Same format and size rules as the intake form.
import { useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { ACCEPT_ATTRIBUTE, checkUploadCandidate } from "@/features/intake/schema";

export function FileUploader({ label = "Upload files", kind, onUploaded, disabled }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pick = async (event) => {
    const incoming = Array.from(event.target.files ?? []).slice(0, 10);
    if (!incoming.length) return;
    setBusy(true);
    setError("");
    try {
      const uploaded = [];
      const problems = [];
      for (const file of incoming) {
        const problem = checkUploadCandidate({ name: file.name, type: file.type, size: file.size });
        if (problem) {
          problems.push(problem);
          continue;
        }
        const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
        uploaded.push({ file_uri, file_name: file.name, file_type: file.type || "application/octet-stream", ...(kind ? { kind } : {}) });
      }
      if (problems.length) setError(problems.join(" "));
      if (uploaded.length) await onUploaded(uploaded);
    } catch (err) {
      setError(err?.message ? `Upload failed: ${err.message}` : "Upload failed. Please try again.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div>
      <label className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 border border-border bg-card px-4 text-[12.5px] hover:border-foreground ${disabled || busy ? "pointer-events-none opacity-60" : ""}`}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Upload className="h-3.5 w-3.5" aria-hidden="true" />}
        {busy ? "Uploading…" : label}
        <input ref={inputRef} type="file" multiple className="sr-only" onChange={pick} disabled={disabled || busy} accept={ACCEPT_ATTRIBUTE} />
      </label>
      {error ? (
        <p role="alert" className="mt-2 text-[11.5px] text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
