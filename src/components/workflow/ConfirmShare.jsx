import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// Sharing is never a side effect of a checkbox: before anything becomes visible outside the
// studio, this dialog states exactly who will see it and what. `recipient` is the audience line
// (e.g. "Every signed-in client" or "Jordan Lee (jo•••@example.com), project ORA-2026-0142").
export function ConfirmShare({ open, onOpenChange, title, recipient, detail, confirmLabel = "Share", onConfirm }) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="rounded-none">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-[1.35rem] font-normal">Share outside the studio?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-[12.5px] leading-relaxed text-muted-foreground">
              <p>
                <span className="block text-[10px] uppercase tracking-[0.16em]">Who will see it</span>
                <span className="mt-1 block text-[13.5px] text-foreground">{recipient}</span>
              </p>
              {title ? (
                <p>
                  <span className="block text-[10px] uppercase tracking-[0.16em]">What</span>
                  <span className="mt-1 block text-foreground">“{title}”</span>
                </p>
              ) : null}
              {detail ? <p>{detail}</p> : null}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-none">Keep private</AlertDialogCancel>
          <AlertDialogAction className="rounded-none" onClick={onConfirm}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
