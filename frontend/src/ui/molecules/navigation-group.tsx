import { ChevronDown } from "lucide-react";
import { type ReactNode, useId } from "react";
import { Button } from "../atoms/button";

export function NavigationGroup({
  name,
  icon,
  open,
  active,
  toggle,
  children,
}: {
  name: string;
  icon: ReactNode;
  open: boolean;
  active: boolean;
  toggle: () => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="nav-group">
      <Button
        aria-expanded={open}
        aria-controls={id}
        className={active ? "parent current" : "parent"}
        onClick={toggle}
      >
        {icon}
        <span>{name}</span>
        <ChevronDown size={15} className="chevron" />
      </Button>
      <div className="children" id={id} hidden={!open}>
        {children}
      </div>
    </div>
  );
}
