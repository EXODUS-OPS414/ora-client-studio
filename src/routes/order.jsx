import { createFileRoute, redirect } from "@tanstack/react-router";

// Retired: the old direct order form linked submissions to accounts by typed email
// and took no real order details. Old links and bookmarks land on the single intake at /.
export const Route = createFileRoute("/order")({
  beforeLoad: () => {
    throw redirect({ to: "/", hash: "begin", replace: true });
  },
});
