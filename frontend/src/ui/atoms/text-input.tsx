import type { ComponentPropsWithRef } from "react";

export function TextInput(props: Omit<ComponentPropsWithRef<"input">, "type">) {
  return <input type="text" className="text-input" {...props} />;
}
