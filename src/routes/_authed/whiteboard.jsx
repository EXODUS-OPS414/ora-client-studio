import { createFileRoute, redirect } from "@tanstack/react-router";

// The old shared "studio live" board is gone: a client's board now lives on their own project.
// Anything still pointing here lands on their projects instead.
export const Route = createFileRoute("/_authed/whiteboard")({
  beforeLoad: () => {
    throw redirect({ to: "/projects" });
  },
});