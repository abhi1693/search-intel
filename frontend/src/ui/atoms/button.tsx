import type { ComponentPropsWithRef } from "react";

type Props = ComponentPropsWithRef<"button"> & {
  variant?: "plain" | "primary" | "secondary" | "quiet";
};

export function Button({
  variant = "plain",
  type = "button",
  className = "",
  ...props
}: Props) {
  return (
    <button
      type={type}
      className={`button ${variant} ${className}`.trim()}
      {...props}
    />
  );
}
