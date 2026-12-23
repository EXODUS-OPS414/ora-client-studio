import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { sendStudioMessage } from "@/lib/server-fns";
import { useIsMobile } from "@/hooks/use-mobile";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";

function ContactForm({ defaultName, defaultEmail, projectCode, onDone, idPrefix }) {
  const [form, setForm] = useState({ name: defaultName || "", email: defaultEmail || "", message: "" });
  const [honeypot, setHoneypot] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (sending) return;
    if (form.name.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()) || form.message.trim().length < 4) {
      setError("Add your name, a reply-to email and a short message.");
      return;
    }
    setSending(true);
    setError("");
    try {
      const receipt = await sendStudioMessage({
        data: {
          name: form.name.trim(),
          email: form.email.trim(),
          message: form.message.trim(),
          project_code: projectCode || undefined,
          honeypot,
          origin: window.location.origin,
        },
      });
      if (!receipt?.id) throw new Error("We couldn’t confirm receipt. Your message is still here.");
      toast.success("Message sent to the studio");
      onDone();
    } catch (err) {
      setError(err?.message || "The message could not be sent. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {projectCode && <p className="text-sm font-medium">Project · {projectCode}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-name`} className="text-[12px] font-medium">
            Name
          </label>
          <input
            id={`${idPrefix}-name`}
            maxLength={120} required value={form.name}
            onChange={set("name")}
            autoComplete="name"
            className="mt-1.5 min-h-[48px] w-full border border-border bg-card px-3 text-[16px] focus:border-foreground focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-email`} className="text-[12px] font-medium">
            Email
          </label>
          <input
            id={`${idPrefix}-email`}
            type="email"
            maxLength={160} required value={form.email}
            onChange={set("email")}
            autoComplete="email"
            className="mt-1.5 min-h-[48px] w-full border border-border bg-card px-3 text-[16px] focus:border-foreground focus:outline-none"
          />
        </div>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-message`} className="text-[12px] font-medium">
          Message
        </label>
        <textarea
          id={`${idPrefix}-message`}
          maxLength={2000} required value={form.message}
          onChange={set("message")}
          rows={4}
          placeholder="What would you like to ask the studio?"
          className="mt-1.5 w-full border border-border bg-card px-3 py-3 text-[16px] leading-relaxed focus:border-foreground focus:outline-none"
        />
      </div>
      <input
        type="text"
        value={honeypot}
        onChange={(event) => setHoneypot(event.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />
      {error ? (
        <p role="alert" className="text-[12px] text-destructive">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={sending}
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 bg-foreground px-5 text-[13px] font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60 sm:w-auto"
      >
        {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {sending ? "Sending…" : "Send to the studio"}
      </button>
    </form>
  );
}

export function ContactDialog({ open, onOpenChange, defaultName = "", defaultEmail = "", projectCode = "" }) {
  const isMobile = useIsMobile();
  const done = () => onOpenChange(false);

  useEffect(() => {
    if (!open) return undefined;
    return undefined;
  }, [open]);

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="rounded-none border-border bg-background">
          <DrawerHeader className="text-left">
            <DrawerTitle className="font-display text-[26px] font-normal">Talk to the studio</DrawerTitle>
            <DrawerDescription className="text-[12.5px] text-muted-foreground">
              {projectCode ? "We’ll include your project reference with your message." : "Tell us what you need. Someone at ORA will reply by email."}
            </DrawerDescription>
          </DrawerHeader>
          <div className="max-h-[70vh] overflow-y-auto px-4 pb-8">
            <ContactForm
              idPrefix="drawer"
              defaultName={defaultName}
              defaultEmail={defaultEmail}
              projectCode={projectCode}
              onDone={done}
            />
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-none border-border bg-background">
        <DialogHeader>
          <DialogTitle className="font-display text-[28px] font-normal">Talk to the studio</DialogTitle>
          <DialogDescription className="text-[12.5px] text-muted-foreground">
            {projectCode ? "We’ll include your project reference with your message." : "Tell us what you need. Someone at ORA will reply by email."}
          </DialogDescription>
        </DialogHeader>
        <ContactForm
          idPrefix="dialog"
          defaultName={defaultName}
          defaultEmail={defaultEmail}
          projectCode={projectCode}
          onDone={done}
        />
      </DialogContent>
    </Dialog>
  );
}