import { createFileRoute, redirect } from "@tanstack/react-router";

// Retired: the old guided intake linked submissions to accounts by typed email
// and took no real order details. Old links and bookmarks land on the single intake at /.
export const Route = createFileRoute("/begin")({
  beforeLoad: () => {
    throw redirect({ to: "/", hash: "begin", replace: true });
  },
});
