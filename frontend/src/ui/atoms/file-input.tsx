import type { Ref } from "react";

export function FileInput({
  label,
  accept,
  disabled,
  onPick,
  ref,
}: {
  label: string;
  accept: string;
  disabled?: boolean;
  onPick: (file: File) => void;
  ref: Ref<HTMLInputElement>;
}) {
  return (
    <input
      hidden
      type="file"
      ref={ref}
      accept={accept}
      disabled={disabled}
      aria-label={label}
      onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        if (file) onPick(file);
        // A corrected export may have the same name as the rejected one.
        event.currentTarget.value = "";
      }}
    />
  );
}
