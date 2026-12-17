import { createFileRoute } from "@tanstack/react-router";
import { BookingExperience } from "@/components/booking/BookingExperience";

export const Route = createFileRoute("/book/$token")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Book a consultation — ORA Collective Studios" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "description", content: "Choose a time for your ORA Collective Studios consultation." },
    ],
  }),
  component: BookingRoute,
});

function BookingRoute() {
  const { token } = Route.useParams();
  return <BookingExperience token={token} />;
}