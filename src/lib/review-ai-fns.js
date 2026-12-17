// AI drafting for the studio's inquiry review: a first version of the review outcome and the next
// action, written from the project's own record. Advice only — nothing is saved here. The studio
// edits the text and completes the review through the normal review command.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { requireAdmin } from "@/lib/studio-core.server";

const clip = (value, max) => String(value ?? "").trim().slice(0, max);
const line = (label, value) => (value ? `${label}: ${value}\n` : "");

export const draftReviewNotes = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      project_id: z.string().min(3).max(60),
      current_outcome: z.string().max(2000).optional().default(""),
      current_next_action: z.string().max(300).optional().default(""),
    }),
  )
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const project = await sr.entities.Project.get(data.project_id);

    const facts = [
      line("Project", project.project_code),
      line("Request", project.title),
      line("Purpose", project.purpose),
      line("Client's own description", clip(project.description, 1200)),
      line("Brief as submitted", clip(project.client_summary, 1600)),
      line("Garments", (project.garment_categories ?? []).join(", ")),
      line("Quantity", project.quantity_exact ? `${project.quantity_exact} pieces` : project.quantity_band || project.quantity_range),
      line("Services requested", (project.services ?? []).join(", ")),
      line("Where the client is in the process", project.process_stage),
      line("Printing method", project.printing_method),
      line("Artwork", project.artwork_status),
      line("Requested date", project.target_date),
      line("Deadline type", project.deadline_kind),
      line("Budget given", project.budget_range),
      line("Sample first", project.sample_first ? "yes" : ""),
      line("Low-volume reason", project.low_volume_reason),
      line("Studio recommendation", project.qualification),
      line("Why it was recommended", project.qualification_reason),
      line("Guideline applied", project.qualification_guideline),
      line("Still missing", (project.qualification_missing ?? []).join("; ")),
      line("Suggested next action", project.qualification_next_action),
      line("Reorder of", project.reorder_of_code),
    ]
      .filter(Boolean)
      .join("");

    const currentOutcome = clip(data.current_outcome, 1500);
    const currentNext = clip(data.current_next_action, 300);

    const prompt = `You draft the internal review note for a custom apparel studio reviewing a new inquiry.

The record:
${facts}

Write the studio's review note. Rules:
- "outcome" is 2-4 sentences in a plain, factual studio voice: whether the request is workable as asked, what the studio is taking on, and the one or two things that decide it (quantity against the guideline, method, deadline, artwork, sample). No greeting, no client-facing language, no pricing.
- "next_action" is one sentence naming the single next step and who does it (studio or client). No dates.
- Use only facts from the record. Where something needed is missing, say it is to be confirmed with the client.
${currentOutcome ? `\nThe studio has already written this draft. Keep their judgement and improve the wording; never contradict it:\n"""${currentOutcome}"""\n` : ""}${currentNext ? `\nTheir current next action: """${currentNext}"""\n` : ""}`;

    const result = await sr.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: "object",
        properties: {
          outcome: { type: "string", description: "The internal review note, 2-4 sentences" },
          next_action: { type: "string", description: "One sentence: the single next step and who does it" },
        },
        required: ["outcome", "next_action"],
      },
    });

    const outcome = clip(result?.outcome, 2000);
    const next_action = clip(result?.next_action, 300);
    if (!outcome || !next_action) {
      throw Object.assign(new Error("The AI draft came back empty. Try again."), { status: 502 });
    }
    return { outcome, next_action };
  });