import { Image } from "@/components/ui/image";
import { cn } from "@/lib/utils";

export const ORA_LOGO_URL =
  "https://base44.app/api/apps/6b10371899fcac0713172fd2/files/mp/public/6b10371899fcac0713172fd2/4c9cd49e97efa006fe698900cd3b293f_ora-logo-cream.png";

/**
 * Official ORA mark — the supplied PNG, never redrawn.
 * The artwork is cream, so it sits unmodified on charcoal and is recoloured
 * (silhouette only, exact geometry preserved) when it must read on cream.
 */
export function Wordmark({ className, tone = "dark", withLockup = true }) {
  const onDark = tone === "light";
  return (
    <span className={cn("flex items-center gap-3", className)}>
      <span
        className="block shrink-0"
        style={onDark ? undefined : { filter: "brightness(0) saturate(100%)" }}
      >
        <Image
          src={ORA_LOGO_URL}
          alt="ORA Collective Studios"
          fittingType="fit"
          className="h-7 w-[78px] sm:h-8 sm:w-auto"
        />
      </span>
      {withLockup ? (
        <span
          className={cn(
            "hidden text-[8.5px] font-medium uppercase leading-[1.5] tracking-[0.28em] sm:block",
            onDark ? "text-[#F2EBDD]/70" : "text-muted-foreground",
          )}
        >
          Collective
          <br />
          Studios
        </span>
      ) : null}
    </span>
  );
}