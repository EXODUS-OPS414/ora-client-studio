import { PublicHeader } from "./PublicHeader";
import { PublicFooter } from "./PublicFooter";

/** The light editorial frame for every public page outside the homepage. */
export function PublicShell({ children }) {
  return (
    <div className="pub-tex pub-tex-paper flex min-h-screen flex-col bg-pub-canvas font-ora-text text-pub-ink antialiased">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:border focus:border-pub-ink focus:bg-pub-canvas focus:px-4 focus:py-3 focus:text-[13px]"
      >
        Skip to content
      </a>
      <PublicHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}