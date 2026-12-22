import { useEffect, useRef, useState } from "react";
const rail = "https://media.base44.com/images/public/6b10371899fcac0713172fd2/22fb020a258f127b079143c0a254cfba_rail.webp";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";
import { accountEntry, NAV, SERVICE_LIST } from "./navigation";

const item =
  "flex min-h-[52px] items-center text-left font-ora-display text-[clamp(28px,4.4vw,42px)] leading-[1.1] text-pub-ink transition-colors hover:text-pub-focus focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus";
const sub =
  "flex min-h-[44px] items-center text-[12.5px] uppercase tracking-[0.16em] text-pub-muted transition-colors hover:text-pub-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus";

function AccountRow({ onNavigate }) {
  const { isAuthenticated, isLoadingAuth, user } = useAuth();
  const entry = accountEntry({ isAuthenticated, isLoadingAuth, user });
  if (!entry) return null;
  return (
    <Link to={entry.to} onClick={onNavigate} className={item}>
      {entry.label}
    </Link>
  );
}

/**
 * The Menu control and its full-height editorial navigation. It owns the dialog so every
 * page gets the same list; the trigger keeps whatever styling its own header needs.
 */
export function MenuButton({ className, style, children = "Menu", onStart }) {
  const dialogRef = useRef(null);
  const triggerRef = useRef(null);
  const leavingRef = useRef(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  // Hold the page still behind the open menu, and release it on close or unmount.
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const closeForNavigation = () => {
    leavingRef.current = true;
    setOpen(false);
  };

  // Focus goes back to the trigger only when the menu was dismissed, never after a navigation.
  const handleClosed = () => {
    setOpen(false);
    if (leavingRef.current) leavingRef.current = false;
    else triggerRef.current?.focus();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={className}
        style={style}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {children}
      </button>

      <dialog ref={dialogRef} className="ora-menu atelier-menu" aria-label="Menu" onClose={handleClosed}>
        <div className="flex min-h-full flex-col px-[clamp(20px,6vw,64px)] py-7">
          <div className="flex items-center justify-between border-b border-pub-line pb-5">
            <p className="text-[12px] uppercase tracking-[0.14em] text-pub-muted">Menu</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-[44px] items-center border border-pub-ink px-4 text-[12px] uppercase tracking-[0.14em] transition-colors duration-200 hover:bg-pub-ink hover:text-pub-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus"
            >
              Close
            </button>
          </div>

          <nav aria-label="Site" className="grid flex-1 items-center gap-10 py-8 md:grid-cols-2">
            {open && <img src={rail} alt="" width="500" height="500" className="order-last hidden max-h-[70vh] w-full object-cover md:block" />}
            <ul className="space-y-1">
              <li>
                <Link to={NAV.home.to} onClick={closeForNavigation} className={item}>
                  {NAV.home.label}
                </Link>
              </li>
              <li>
                <Link to={NAV.services.to} onClick={closeForNavigation} className={item}>
                  {NAV.services.label}
                </Link>
                <ul className="ml-1 mt-1 space-y-1 border-l border-pub-line pl-5">
                  {SERVICE_LIST.map((service) => (
                    <li key={service.key}>
                      <Link to={service.to} onClick={closeForNavigation} className={sub}>
                        {service.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
              <li>
                <Link to={NAV.process.to} onClick={closeForNavigation} className={item}>
                  {NAV.process.label}
                </Link>
              </li>
              <li>
                <Link to={NAV.about.to} onClick={closeForNavigation} className={item}>
                  {NAV.about.label}
                </Link>
              </li>
              <li>
                {onStart ? (
                  <button
                    type="button"
                    onClick={() => {
                      closeForNavigation();
                      onStart();
                    }}
                    className={item}
                  >
                    {NAV.start.label}
                  </button>
                ) : (
                  <Link to={NAV.start.to} hash={NAV.start.hash} onClick={closeForNavigation} className={item}>
                    {NAV.start.label}
                  </Link>
                )}
              </li>
              <li>
                <AccountRow onNavigate={closeForNavigation} />
              </li>
            </ul>
          </nav>

          <p className="mt-10 text-[12px] uppercase tracking-[0.14em] text-pub-muted">
            ORA Collective Studios · Ideation to Creation.
          </p>
        </div>
      </dialog>
    </>
  );
}
