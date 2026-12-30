import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Report } from "@/lib/generated";
import { Button } from "@/ui/atoms/button";
import { IconButton } from "@/ui/molecules/icon-button";

const calendar = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
function move(date: string, days: number) {
  const time = new Date(date);
  time.setUTCDate(time.getUTCDate() + days);
  return time.toISOString().slice(0, 10);
}

export function Period({
  report,
  change,
}: {
  report: Report;
  change: (date?: string) => void;
}) {
  const { series, earliest, latest } = report;
  if (!series.length || !earliest || !latest) return null;
  const days = series.length,
    first = series[0].date,
    last = series[days - 1].date;
  const next = move(last, days);
  return (
    <div className="period">
      {last < latest && (
        <Button className="jump" onClick={() => change()}>
          Latest
        </Button>
      )}
      <IconButton
        label={"Previous " + days + " days"}
        disabled={first <= earliest}
        onClick={() => change(move(first, -1))}
      >
        <ChevronLeft size={16} />
      </IconButton>
      <span>{calendar.formatRange(new Date(first), new Date(last))}</span>
      <IconButton
        label={"Next " + days + " days"}
        disabled={last >= latest}
        onClick={() => change(next >= latest ? undefined : next)}
      >
        <ChevronRight size={16} />
      </IconButton>
    </div>
  );
}
