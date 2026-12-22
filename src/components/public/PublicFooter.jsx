import { Link } from "@tanstack/react-router";
import { Wordmark } from "@/components/site/Wordmark";
import { MessageStudio } from "./MessageStudio";
import { SERVICE_LIST } from "./navigation";

const linkClass =
  "inline-flex min-h-[40px] items-center text-[13px] text-pub-muted transition-colors hover:text-pub-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus";
const heading = "text-[10.5px] uppercase tracking-[0.24em] text-pub-muted";

/** The shared public footer: the same destinations as the menu, plus the studio's contact form. */
export function PublicFooter() {
  return (
    <footer className="mt-[clamp(56px,8vw,112px)] border-t border-pub-line">
      <div className="mx-auto grid w-full max-w-[1320px] gap-10 px-[clamp(20px,4vw,60px)] py-12 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <Link to="/" aria-label="ORA Collective Studios — home">
            <Wordmark />
          </Link>
          <p className="mt-5 font-ora-display text-[22px] leading-[1.25]">Ideation to Creation.</p>
        </div>

        <nav aria-label="Services">
          <p className={heading}>Services</p>
          <ul className="mt-3 space-y-0.5">
            {SERVICE_LIST.map((service) => (
              <li key={service.key}>
                <Link to={service.to} className={linkClass}>
                  {service.name}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/services" className={linkClass}>
                Compare both
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Studio">
          <p className={heading}>Studio</p>
          <ul className="mt-3 space-y-0.5">
            <li>
              <Link to="/process" className={linkClass}>
                Our Process
              </Link>
            </li>
            <li>
              <Link to="/about" className={linkClass}>
                About the Studio
              </Link>
            </li>
            <li>
              <Link to="/" hash="begin" className={linkClass}>
                Start a Project
              </Link>
            </li>
            <li>
              <Link to="/projects" className={linkClass}>
                My projects
              </Link>
            </li>
            <li>
              <MessageStudio className={linkClass} />
            </li>
          </ul>
        </nav>
      </div>

      <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-1 border-t border-pub-line px-[clamp(20px,4vw,60px)] py-6 text-[10.5px] uppercase tracking-[0.2em] text-pub-muted sm:flex-row sm:justify-between">
        <p>© {new Date().getFullYear()} ORA Collective Studios</p>
        <p>Every inquiry is read by a person</p>
      </div>
    </footer>
  );
}