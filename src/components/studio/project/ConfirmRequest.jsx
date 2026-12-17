// Confirming a time a client asked for from a booking link. This is the only step that creates the
// appointment and its calendar invitation, so a clash is caught here rather than guessed at before.
import { useState } from "react";
import { toast } from "sonner";
import { confirmConsultationRequest } from "@/lib/consultation-fns";
import { describeError } from "@/lib/useCommand";
import { Button } from "@/components/workflow/ui";
import { useProject } from "@/components/studio/project/context";

export function ConfirmRequest({ consultation }) {
  const { reload } = useProject();
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      const result = await confirmConsultationRequest({ data: { consultation_id: consultation.id } });
      if (!result?.ok) {
        toast.error(result?.message || "That time could not be confirmed.");
        return;
      }
      toast.success(
        result.calendar_status === "failed"
          ? "Appointment saved. The calendar invitation still needs a retry."
          : "Consultation confirmed and invitation sent.",
      );
      await reload();
    } catch (err) {
      toast.error(describeError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="primary" pending={busy} onClick={confirm}>
      Confirm this time
    </Button>
  );
}