import { Upload } from "lucide-react";
import { useRef } from "react";
import { FileInput } from "../atoms/file-input";
import { Button } from "../atoms/button";

export function FilePicker({
  label,
  accept,
  action,
  file,
  onPick,
  disabled,
}: {
  label: string;
  accept: string;
  action: string;
  file: File | null;
  onPick: (file: File) => void;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="file-picker">
      <FileInput
        ref={input}
        label={label}
        accept={accept}
        disabled={disabled}
        onPick={onPick}
      />
      <Button
        variant="secondary"
        onClick={() => input.current?.click()}
        disabled={disabled}
      >
        <Upload size={16} />
        {action}
      </Button>
      <span aria-live="polite">{file?.name ?? "No file chosen"}</span>
    </div>
  );
}
