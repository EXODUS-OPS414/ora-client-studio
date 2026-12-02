import { createFileRoute, redirect } from "@tanstack/react-router";

// The order flow lives on one page — old intake links land there.
export const Route = createFileRoute("/begin")({
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
});