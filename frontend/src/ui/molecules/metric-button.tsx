import type { ReactNode } from "react";
import { Button } from "../atoms/button";

export function MetricButton({
  label,
  value,
  active,
  onSelect,
  children,
}: {
  label: string;
  value: string;
  active: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <Button className="card metric" aria-pressed={active} onClick={onSelect}>
      <span>{label}</span>
      <strong>{value}</strong>
      {children && <span className="comparison">{children}</span>}
    </Button>
  );
}
