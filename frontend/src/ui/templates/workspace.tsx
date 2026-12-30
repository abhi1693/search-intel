import { Menu, PanelLeftOpen } from "lucide-react";
import { useState, type ReactNode, useLayoutEffect, useRef } from "react";
import { IconButton } from "../molecules/icon-button";
import { Modal } from "../organisms/modal";
import { Tooltip } from "../organisms/tooltip";
import { Sidebar } from "../organisms/sidebar";

const narrow = "(max-width: 800px)";

export function Workspace({
  title,
  actions,
  sidebar,
  children,
  subtitle,
  context,
}: {
  title: string;
  actions?: ReactNode;
  sidebar: ReactNode;
  children: ReactNode;
  subtitle?: ReactNode;
  context?: string;
}) {
  const [compact, setCompact] = useState(
    () => localStorage.getItem("compact") === "yes",
  );
  const [mobile, setMobile] = useState(() => window.matchMedia(narrow).matches);
  const toggleButton = useRef<HTMLButtonElement>(null);
  const [drawer, setDrawer] = useState(false);
  useLayoutEffect(() => {
    const query = window.matchMedia(narrow);
    function resize() {
      setMobile(query.matches);
      setDrawer(false);
    }
    query.addEventListener("change", resize);
    // A resize between the first render and subscription produces no event here.
    resize();
    return () => query.removeEventListener("change", resize);
  }, []);
  function toggle() {
    if (mobile) {
      setDrawer(!drawer);
      return;
    }
    localStorage.setItem("compact", compact ? "no" : "yes");
    setCompact(!compact);
    requestAnimationFrame(() => toggleButton.current?.focus());
  }
  return (
    <div className={compact ? "shell compact" : "shell"}>
      <Tooltip />
      <a className="skip-link" href="#content">
        Skip to content
      </a>
      {mobile
        ? drawer && (
            <Modal drawer label="Navigation" close={() => setDrawer(false)}>
              <Sidebar mobile close={() => setDrawer(false)}>
                {sidebar}
              </Sidebar>
            </Modal>
          )
        : !compact && (
            <aside>
              <Sidebar close={toggle} toggleRef={toggleButton}>
                {sidebar}
              </Sidebar>
            </aside>
          )}
      <div className="surface">
        <header>
          <div className="workspace-heading">
            {(mobile || compact) && (
              <IconButton
                ref={toggleButton}
                label="Toggle navigation"
                onClick={toggle}
                aria-expanded={drawer}
              >
                {mobile ? <Menu size={21} /> : <PanelLeftOpen size={19} />}
              </IconButton>
            )}
            <div className="heading-copy">
              <h1>{title}</h1>
              {(mobile || compact) && context ? (
                <div className="site-name">{context}</div>
              ) : (
                subtitle && <div className="subtitle">{subtitle}</div>
              )}
            </div>
          </div>
          {actions && <div className="actions">{actions}</div>}
        </header>
        <main id="content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
