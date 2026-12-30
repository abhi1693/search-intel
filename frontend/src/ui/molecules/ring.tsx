type Slice = { label: string; value: number | null; color: string };

export function Ring({
  items,
  title,
  unit,
  format,
}: {
  items: readonly Slice[];
  title: string;
  unit: string;
  format: (n: number | null) => string;
}) {
  const total = items.reduce((sum, entry) => sum + (entry.value ?? 0), 0);
  const compact = new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const percentages = items.map((entry) =>
    total ? ((entry.value ?? 0) * 100) / total : 0,
  );
  return (
    <div className="distribution">
      <div className="ring" aria-hidden>
        <svg viewBox="0 0 100 100">
          {!total && <circle cx="50" cy="50" r="42" stroke="var(--line)" />}
          {items.map((entry, index) => {
            const share = percentages[index];
            if (!share) return null;
            const offset = percentages
              .slice(0, index)
              .reduce((a, b) => a + b, 0);
            return (
              <circle
                key={entry.label}
                cx="50"
                cy="50"
                r="42"
                stroke={entry.color}
                pathLength={100}
                strokeDasharray={share + " " + (100 - share)}
                strokeDashoffset={-offset}
                transform="rotate(-90 50 50)"
              />
            );
          })}
        </svg>
        <div>
          <strong>
            {total >= 10000 ? compact.format(total) : format(total)}
          </strong>
          <span>{unit}</span>
        </div>
      </div>
      <ul aria-label={title} role="list">
        {items.map((item, i) => (
          <li key={item.label}>
            <span
              className="swatch"
              aria-hidden
              style={{ backgroundColor: item.color }}
            />
            <span>{item.label}</span>
            <strong>{format(item.value)}</strong>
            <span className="share">
              {item.value === null || !total
                ? "—"
                : Math.round(percentages[i]) + "%"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
