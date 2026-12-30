import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// A single layer keeps hints outside scrollable panels and the mobile drawer.
export function Tooltip() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    const events = new AbortController();
    const { signal } = events;
    let timer: number | undefined;
    function hide() {
      window.clearTimeout(timer);
      setAnchor(null);
    }
    function track(e: PointerEvent | FocusEvent) {
      if ("pointerType" in e && e.pointerType === "touch") return;
      if (!(e.target instanceof Element)) return;
      const target = e.target.closest<HTMLElement>("[data-hint],.hint");
      if (
        !target ||
        (e.relatedTarget instanceof Node && target.contains(e.relatedTarget))
      )
        return;
      window.clearTimeout(timer);
      if (e.type === "pointerout" || e.type === "focusout") {
        // Allow the pointer to cross the gap between the label and its hint.
        timer = window.setTimeout(hide, e.type === "pointerout" ? 170 : 0);
        return;
      }
      if (target === bubble.current) return;
      if (e.type === "focusin" && !target.matches(":focus-visible")) return;
      hide();
      timer = window.setTimeout(() => {
        if (target.isConnected) setAnchor(target);
      }, 350);
    }
    for (const event of [
      "pointerover",
      "pointerout",
      "focusin",
      "focusout",
    ] as const)
      document.addEventListener(event, track, { signal });
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Escape") hide();
      },
      { signal, capture: true },
    );
    document.addEventListener("pointerdown", hide, { signal, capture: true });
    document.addEventListener("scroll", hide, { signal, capture: true });
    window.addEventListener("resize", hide, { signal });
    return () => {
      window.clearTimeout(timer);
      events.abort();
    };
  }, []);

  useLayoutEffect(() => {
    const box = bubble.current;
    if (!anchor || !box) return;
    const rect = anchor.getBoundingClientRect();
    const right =
      anchor.closest("nav") &&
      rect.right + box.offsetWidth + 16 < window.innerWidth;
    const x = right
      ? rect.right + 8
      : rect.left + (rect.width - box.offsetWidth) / 2;
    const y = right
      ? rect.top + (rect.height - box.offsetHeight) / 2
      : rect.bottom + box.offsetHeight + 16 < window.innerHeight
        ? rect.bottom + 8
        : rect.top - box.offsetHeight - 8;
    box.style.left =
      Math.max(8, Math.min(window.innerWidth - box.offsetWidth - 8, x)) + "px";
    box.style.top = Math.max(8, y) + "px";
    if (
      !anchor.hasAttribute("aria-describedby") &&
      anchor.dataset.hint !== anchor.getAttribute("aria-label")
    ) {
      anchor.setAttribute("aria-describedby", id);
      return () => anchor.removeAttribute("aria-describedby");
    }
  }, [anchor, id]);
  return anchor
    ? createPortal(
        <div className="hint" ref={bubble} role="tooltip" id={id}>
          {anchor.dataset.hint}
        </div>,
        document.body,
      )
    : null;
}
