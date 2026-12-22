import logoUrl from "@/assets/ora/ora-logo-cream.webp";
import wordmarkUrl from "@/assets/ora/collective-studios-wordmark.svg";

/**
 * The ORA lock-up from Frame 06: logo, hairline divider, "Collective Studios". The supplied
 * artwork is cream, so it sits on the room photograph; it is never recoloured or redrawn.
 */
export function OraLockup({ className = "", compact = false }) {
  return (
    <span className={`flex items-center ${className}`}>
      <img
        src={logoUrl}
        alt="ORA"
        width={175}
        height={58}
        className={`w-auto drop-shadow-[0_4px_4px_rgba(0,0,0,0.25)] ${compact ? "h-9" : "h-10 sm:h-[58px]"}`}
      />
      <span aria-hidden="true" className={`mx-4 w-px bg-ora-cream sm:mx-5 ${compact ? "h-9" : "h-10 sm:h-[62px]"}`} />
      <img
        src={wordmarkUrl}
        alt="Collective Studios"
        width={155}
        height={43}
        className={`w-auto ${compact ? "h-[26px]" : "h-[30px] sm:h-[42px]"}`}
      />
    </span>
  );
}