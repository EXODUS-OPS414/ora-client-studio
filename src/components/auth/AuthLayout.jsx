import { Link } from "@tanstack/react-router";
import { Wordmark } from "@/components/site/Wordmark";
const edge = "https://media.base44.com/images/public/6b10371899fcac0713172fd2/0695851c68216d01bc514113febc38d6_edge.webp";

export function AuthLayout({ title, subtitle, footer, children, showMaterial = false }) {
  return (
    <div className="atelier-access flex min-h-screen flex-col bg-pub-canvas font-ora-text text-pub-ink">
      <header className="pub-frame flex min-h-[72px] items-center justify-between gap-4 border-b border-pub-line">
        <Link to="/" aria-label="ORA Collective Studios — home"><Wordmark /></Link>
        <Link to="/" className="pub-eyebrow inline-flex min-h-11 items-center hover:underline">Return home ↗</Link>
      </header>
      <main className={showMaterial ? "grid flex-1 md:grid-cols-[42%_58%]" : "grid flex-1 bg-pub-plane py-10"}>
        {showMaterial && (
          <div className="relative min-h-[30vw] overflow-hidden">
            <img src={edge} alt="" width="500" height="500" className="absolute inset-0 h-full w-full object-cover" />
          </div>
        )}
        <div className="m-auto w-full max-w-[540px] bg-pub-canvas px-6 py-10 sm:p-14">
          <p className="pub-eyebrow">Client access</p>
          <h1 className="mt-5 font-ora-display text-[clamp(2.8rem,4.5vw,4.25rem)] leading-none tracking-[-0.045em]">{title}</h1>
          {subtitle && <p className="mt-4 text-[15px] leading-relaxed text-pub-muted">{subtitle}</p>}
          <div className="mt-7">{children}</div>
          {footer && <p className="mt-6 text-[14px] leading-relaxed text-pub-muted">{footer}</p>}
          <Link to="/services" className="mt-8 inline-flex min-h-11 items-center text-[13px] text-pub-muted underline underline-offset-4">Explore services</Link>
        </div>
      </main>
    </div>
  );
}
