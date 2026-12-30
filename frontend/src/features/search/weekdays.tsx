import type { Report } from "@/lib/generated";
import { Ring } from "@/ui/molecules/ring";
import { format } from "./format";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const palette = [
  "var(--plot)",
  "var(--sky)",
  "var(--aqua)",
  "var(--teal)",
  "var(--violet)",
  "var(--indigo)",
  "var(--slate)",
];

export function Weekdays({ series }: { series: Report["series"] }) {
  const totals: (number | null)[] = days.map(() => null);
  for (const point of series) {
    if (!point.current) continue;
    const day = (new Date(point.date).getUTCDay() + 6) % 7;
    totals[day] = (totals[day] ?? 0) + point.current.clicks;
  }
  const title = "Clicks by weekday";
  const items = days.map((label, i) => ({
    label,
    value: totals[i],
    color: palette[i],
  }));
  return (
    <section className="card weekdays">
      <h2>{title}</h2>
      <Ring
        title={title}
        items={items}
        unit="Clicks"
        format={(value) => format("clicks", value)}
      />
    </section>
  );
}
