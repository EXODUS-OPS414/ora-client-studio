import { Link } from "@tanstack/react-router";
import { FileText } from "lucide-react";
import { Image } from "@/components/ui/image";
import { BoardHeading } from "@/components/studio/dashboard/BoardWriting";

const isImage = (file) => String(file.file_type || "").startsWith("image/");

// A print taped to the board, tape strips showing at the two top corners.
function TapedPrint({ file, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(file)}
      disabled={!file.url}
      aria-label={`Open ${file.file_name}`}
      className="relative block w-[108px] shrink-0 bg-card p-1.5 pb-5 shadow-[0_6px_16px_rgba(0,0,0,0.16)] transition-transform hover:-translate-y-0.5 disabled:cursor-default disabled:hover:translate-y-0"
    >
      <span aria-hidden="true" className="absolute -left-3 -top-1.5 h-4 w-9 -rotate-12 bg-sand/90" />
      <span aria-hidden="true" className="absolute -right-3 -top-1.5 h-4 w-9 rotate-12 bg-sand/90" />
      <Image src={file.url} alt={file.file_name} fittingType="fill" className="h-[78px] w-full" />
      <span className="font-marker absolute inset-x-1.5 bottom-0.5 truncate text-left text-[15px] leading-none text-foreground">{file.project_code}</span>
    </button>
  );
}

export function ArtworkQueue({ files, onOpen, onReview, busyId }) {
  return (
    <section aria-label="Artwork awaiting review">
      <BoardHeading count={files.length}>Artwork awaiting review</BoardHeading>

      {files.length === 0 ? (
        <p className="font-marker mt-2 text-[19px] leading-[1.3] text-muted-foreground">
          Every uploaded file has been reviewed. New client artwork lands here first.
        </p>
      ) : (
        <ul className="mt-3 space-y-4">
          {files.map((file) => (
            <li key={file.id} className="flex items-start gap-4 border-b border-border/60 pb-4 last:border-b-0 last:pb-0">
              {isImage(file) && file.url ? (
                <TapedPrint file={file} onOpen={onOpen} />
              ) : (
                <FileText className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              )}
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
                <div className="mt-2 flex flex-wrap items-center gap-2">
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