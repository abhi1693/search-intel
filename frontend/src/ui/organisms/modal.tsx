import {
  useEffectEvent,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";

const focusable =
  "button:enabled,a[href],input:enabled:not([hidden]),[tabindex='0']";

export function Modal({
  label,
  children,
  close,
  drawer = false,
}: {
  label: string;
  children: ReactNode;
  close: () => void;
  drawer?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const dismiss = useEffectEvent(close);
  useLayoutEffect(() => {
    const el = panel.current!;
    function outside(event: MouseEvent) {
      if (event.target === el.parentElement) dismiss();
    }
    document.addEventListener("click", outside);
    const previous = document.activeElement;
    const background = [...document.body.children].filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement &&
        child !== el.parentElement &&
        !child.inert,
    );
    for (const child of background) child.inert = true;
    (
      el.querySelector<HTMLElement>("[data-initial-focus]") ??
      el.querySelector<HTMLElement>(focusable) ??
      el
    ).focus();
    return () => {
      document.removeEventListener("click", outside);
      for (const child of background) child.inert = false;
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, []);
  function trap(e: KeyboardEvent<HTMLDivElement>) {
    if (e.defaultPrevented) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key !== "Tab") return;
    const stops = [
      ...e.currentTarget.querySelectorAll<HTMLElement>(focusable),
    ].filter((el) => el.getClientRects().length);
    const first = stops[0],
      last = stops.at(-1);
    if (!first || !last) {
      e.preventDefault();
      return;
    }
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
  return createPortal(
    <div className="veil">
      <div
        ref={panel}
        className={drawer ? "drawer" : "dialog"}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onKeyDown={trap}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
