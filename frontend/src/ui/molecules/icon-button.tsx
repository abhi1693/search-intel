import type { ComponentProps } from "react";
import { Button } from "../atoms/button";

type Props = Omit<ComponentProps<typeof Button>, "aria-label" | "variant"> & {
  label: string;
};
export function IconButton({ label, className = "", ...props }: Props) {
  return (
    <Button
      variant="quiet"
      aria-label={label}
      data-hint={label}
      className={`icon ${className}`.trim()}
      {...props}
    />
  );
}
