import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { UploadDrop } from "@/components/landing/UploadDrop";

/**
 * The upload area stays closed until it is needed: one quiet bronze control opens the existing
 * drop zone. It opens itself whenever something is already attached, transferring, failed, or the
 * question needs an answer — so a required action is never hidden behind a collapsed row.
 */
export function UploadDisclosure({ id, copy, accept, files, busy, error, invalid, maxFiles, optional, onAdd, onRemove }) {
  const autoExpand = busy > 0 || !!error || files.length > 0 || !!invalid;
  const [open, setOpen] = useState(false);
  const expanded = open || autoExpand;

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={expanded}
        aria-controls={`${id}-panel`}
        className="inline-flex min-h-[44px] items-center gap-1.5 text-[12.5px] uppercase tracking-ora-label text-ora-champagne transition-colors hover:text-ora-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus"
      >
        {expanded ? (
          <Minus aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
        ) : (
          <Plus aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
        )}
        Add artwork or references
        <span className="ml-1 normal-case tracking-normal text-ora-muted">
          {optional ? "Optional" : "or add a reference instead"}
        </span>
      </button>

      <div
        id={`${id}-panel`}
        inert={!expanded}
        className={cn(
          "grid transition-[grid-template-rows] duration-[180ms] ease-ora",
          expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          <div className="pt-2.5">
            <UploadDrop
              id={id}
              copy={copy}
              accept={accept}
              files={files}
              busy={busy}
              error={error}
              maxFiles={maxFiles}
              onAdd={onAdd}
              onRemove={onRemove}
            />
          </div>
        </div>
      </div>
    </div>
  );
}