import { PanelLeftClose, X } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { Brand } from "../atoms/brand";
import { IconButton } from "../molecules/icon-button";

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
    <div
      className="sidebar"
      onClick={(e) => {
        if (mobile && e.target instanceof Element && e.target.closest("a"))
          close();
      }}
    >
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
      {children}
    </div>
  );
}
