import { X } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "../molecules/icon-button";
import { Modal } from "./modal";

export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <Modal label={title} close={close}>
      <div className="between">
        <h2>{title}</h2>
        <IconButton label="Close" onClick={close}>
          <X size={18} />
        </IconButton>
      </div>
      {children}
    </Modal>
  );
}
