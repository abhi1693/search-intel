import { Check, ChevronDown } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Button } from "../atoms/button";

type Option<T> = { value: T; label: string };

export function Combobox<T extends string | number>({
  label,
  value,
  options,
  onChange,
  placeholder,
  leading,
  disabled,
}: {
  label: string;
  value: T | null;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  leading?: ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [above, setAbove] = useState(false);
  const selected = options.findIndex((o) => o.value === value);
  const open = active !== null;
  function show(index: number) {
    const rect = trigger.current?.getBoundingClientRect();
    if (rect)
      setAbove(
        window.innerHeight - rect.bottom <
          Math.min(264, options.length * 44 + 20) &&
          rect.top > window.innerHeight - rect.bottom,
      );
    setActive(index);
  }
  function commit(index: number) {
    setActive(null);
    trigger.current?.focus();
    const choice = options[index];
    if (choice) onChange(choice.value);
  }
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (e.target instanceof Node && !root.current?.contains(e.target))
        setActive(null);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  useEffect(() => {
    if (active !== null)
      document
        .getElementById(id + "-" + active)
        ?.scrollIntoView({ block: "nearest" });
  }, [id, active]);
  function keyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const last = options.length - 1;
    switch (e.key) {
      case "Escape":
        if (!open) return;
        e.stopPropagation();
        setActive(null);
        break;
      case "Enter":
      case " ":
        if (active === null) show(Math.max(0, selected));
        else commit(active);
        break;
      case "Home":
        show(0);
        break;
      case "End":
        show(last);
        break;
      case "ArrowDown":
        show(
          active === null ? Math.max(0, selected) : Math.min(last, active + 1),
        );
        break;
      case "ArrowUp":
        show(
          active === null
            ? selected >= 0
              ? selected
              : last
            : Math.max(0, active - 1),
        );
        break;
      case "Tab":
        if (active !== null) commit(active);
        return;
      default:
        if (e.ctrlKey || e.altKey || e.metaKey || e.key.length !== 1) return;
        const index = options.findIndex(
          (o) =>
            o.label.toLowerCase().startsWith(e.key.toLowerCase()) ||
            String(o.value).startsWith(e.key),
        );
        if (index < 0) return;
        show(index);
    }
    e.preventDefault();
  }
  return (
    <div className="combobox" ref={root}>
      <Button
        role="combobox"
        variant="secondary"
        ref={trigger}
        aria-label={label}
        aria-haspopup="listbox"
        aria-controls={open ? id : undefined}
        aria-expanded={open}
        aria-activedescendant={open ? id + "-" + active : undefined}
        disabled={disabled || !options.length}
        onClick={() => (open ? setActive(null) : show(Math.max(0, selected)))}
        onKeyDown={keyDown}
        onBlur={() => setActive(null)}
      >
        {leading}
        <span>{options[selected]?.label ?? placeholder}</span>
        <ChevronDown size={16} />
      </Button>
      {open && (
        <ul
          id={id}
          role="listbox"
          aria-label={label}
          className={above ? "options above" : "options"}
        >
          {options.map(({ value: v, label: text }, i) => (
            <li
              role="option"
              key={v}
              id={id + "-" + i}
              aria-selected={i === selected}
              className={i === active ? "highlight" : undefined}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => commit(i)}
            >
              <span>{text}</span>
              {i === selected && <Check size={16} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
