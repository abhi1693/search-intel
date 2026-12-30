import { useState, useId } from "react";

type Entry = { label: string; value: number | null; previous: number | null };
const width = 1000,
  height = 220;
const number = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
});

export function Trend({
  title,
  entries,
  format,
  unit,
}: {
  title: string;
  entries: Entry[];
  format: (n: number | null) => string;
  unit: "count" | "percent" | "decimal";
}) {
  const tipId = useId();
  const gradientId = useId();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(
    0.01,
    ...entries.flatMap((e) => [e.value ?? 0, e.previous ?? 0]),
  );
  const precision = unit === "count" ? 1 : unit === "percent" ? 0.01 : 0.1;
  const step = Math.max(precision, 10 ** Math.floor(Math.log10(max / 4)));
  const ceiling = Math.ceil(max / 4 / step) * step * 4;
  const x = (i: number) => (width * i) / (entries.length - 1);
  const y = (v: number) => height * (1 - v / ceiling);
  function paths(which: "value" | "previous") {
    const lines: { x: number; y: number }[][] = [];
    entries.forEach((e, i) => {
      const n = e[which];
      if (n == null) return;
      if (i === 0 || entries[i - 1][which] == null) lines.push([]);
      lines[lines.length - 1].push({ x: x(i), y: y(n) });
    });
    return lines.map((points) => {
      const first = points[0],
        last = points[points.length - 1];
      const line = points
        .map((p, i) => {
          if (!i) return "M" + p.x + " " + p.y;
          const prev = points[i - 1],
            dx = (p.x - prev.x) * 0.33;
          return (
            "C" +
            (prev.x + dx) +
            " " +
            prev.y +
            " " +
            (p.x - dx) +
            " " +
            p.y +
            " " +
            p.x +
            " " +
            p.y
          );
        })
        .join(" ");
      return (
        <g key={first.x}>
          {which === "value" && (
            <path
              d={line + " V" + height + " H" + first.x + " Z"}
              fill={"url(#" + gradientId + ")"}
            />
          )}
          <path
            vectorEffect="non-scaling-stroke"
            d={line}
            className={which}
            fill="none"
          />
          {points.length === 1 && (
            <circle cx={first.x} cy={first.y} r={4} className={which} />
          )}
        </g>
      );
    });
  }
  const entry = hover === null ? null : entries[hover];
  return (
    <div className="chart">
      <div
        className="plot"
        onPointerLeave={() => setHover(null)}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setHover(
            Math.max(
              0,
              Math.min(
                entries.length - 1,
                Math.round(
                  ((e.clientX - box.left) / box.width) * (entries.length - 1),
                ),
              ),
            ),
          );
        }}
      >
        {[4, 3, 2, 1, 0].map((n) => (
          <div className="gridline" key={n} style={{ top: (4 - n) * 25 + "%" }}>
            <span>
              {number.format((ceiling * n) / 4)}
              {unit === "percent" ? "%" : ""}
            </span>
          </div>
        ))}
        <svg
          role="img"
          aria-label={
            title + ". Use left and right arrows to inspect each day."
          }
          tabIndex={0}
          aria-describedby={entry ? tipId : undefined}
          onFocus={() => setHover(entries.length - 1)}
          onBlur={() => setHover(null)}
          onKeyDown={(event) => {
            const index = hover ?? entries.length - 1;
            switch (event.key) {
              case "Escape":
                setHover(null);
                break;
              case "ArrowLeft":
                setHover(Math.max(0, index - 1));
                break;
              case "ArrowRight":
                setHover(Math.min(entries.length - 1, index + 1));
                break;
              case "Home":
                setHover(0);
                break;
              case "End":
                setHover(entries.length - 1);
                break;
              default:
                return;
            }
            event.preventDefault();
          }}
          viewBox="0 0 1000 220"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="var(--accent)" stopOpacity=".16" />
              <stop offset="1" stopColor="var(--accent)" stopOpacity=".01" />
            </linearGradient>
          </defs>
          {paths("previous")}
          {paths("value")}
        </svg>
        {entry && hover !== null && (
          <div className="cursor" style={{ left: x(hover) / 10 + "%" }}>
            {entry.value != null && (
              <span style={{ top: (y(entry.value) / height) * 100 + "%" }} />
            )}
            <div
              id={tipId}
              role="tooltip"
              aria-live="polite"
              className={hover > (entries.length - 1) / 2 ? "tip left" : "tip"}
            >
              <strong>{entry.label}</strong>
              <br />
              Current · {format(entry.value)}
              <br />
              Previous · {format(entry.previous)}
            </div>
          </div>
        )}
      </div>
      <div className="ticks">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i}>
            {entries[Math.round((i * (entries.length - 1)) / 6)].label}
          </span>
        ))}
      </div>
    </div>
  );
}
