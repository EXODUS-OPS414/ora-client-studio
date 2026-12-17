import { createFileRoute } from "@tanstack/react-router";
import { StudioShell } from "@/components/studio/StudioShell";
import { CatalogWorkspace } from "@/components/studio/catalog/CatalogWorkspace";
import { DEFAULT_TARGET_MARGIN } from "@/lib/finance-model";

export const Route = createFileRoute("/_authed/studio/catalog")({
  head: () => ({ meta: [{ title: "Garments — ORA Collective Studios" }] }),
  component: CatalogPage,
});

function CatalogPage() {
  const { user } = Route.useRouteContext();
  return (
    <StudioShell user={user}>
      <CatalogWorkspace defaultMargin={DEFAULT_TARGET_MARGIN} />
    </StudioShell>
  );
}