import { useState } from "react";
import { ContactDialog } from "@/components/site/ContactDialog";
import { cn } from "@/lib/utils";

/** Opens the studio's verified contact form. Used in the footer and on the About page. */
export function MessageStudio({ className, projectCode, children = "Message the studio" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn(className)}>
        {children}
      </button>
      <ContactDialog projectCode={projectCode} open={open} onOpenChange={setOpen} />
    </>
  );
}