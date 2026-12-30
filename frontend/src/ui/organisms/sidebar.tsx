import { PanelLeftClose, X } from "lucide-react";
import Link from "next/link";
import {
  createContext,
  useContext,
  type ComponentProps,
  type ReactNode,
  type Ref,
} from "react";
import { Brand } from "../atoms/brand";
import { IconButton } from "../molecules/icon-button";

const CloseDrawer = createContext<(() => void) | undefined>(undefined);

export function SidebarLink(
  props: Omit<ComponentProps<typeof Link>, "onNavigate">,
) {
  const close = useContext(CloseDrawer);
  return <Link {...props} onNavigate={close} />;
}

export function Sidebar({
  mobile = false,
  close,
  toggleRef,
  children,
}: {
  mobile?: boolean;
  close: () => void;
  toggleRef?: Ref<HTMLButtonElement>;
  children: ReactNode;
}) {
  return (
    <div className="sidebar">
      <div className="brand-row">
        <Brand />
        <IconButton
          ref={toggleRef}
          label={mobile ? "Close navigation" : "Toggle navigation"}
          onClick={close}
          aria-expanded={mobile ? undefined : true}
        >
          {mobile ? <X size={19} /> : <PanelLeftClose size={18} />}
        </IconButton>
      </div>
      <CloseDrawer value={mobile ? close : undefined}>{children}</CloseDrawer>
    </div>
  );
}
