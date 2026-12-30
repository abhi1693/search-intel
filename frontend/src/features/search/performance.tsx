import { ArrowDownRight, ArrowUpRight, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import type { Point, Report } from "@/lib/generated";
import { MetricButton } from "@/ui/molecules/metric-button";
import { DataTable } from "@/ui/organisms/data-table";
import { Trend } from "@/ui/organisms/trend";
import { Weekdays } from "./weekdays";
import {
  dayLabel,
  format,
  labels,
  metrics,
  shortLabels,
  type Metric,
} from "./format";

function Change({
  metric,
  current,
  previous,
}: {
  metric: Metric;
  current: number | null;
  previous: number | null;
}) {
  if (current === null || previous === null) return null;
  const delta = current - previous;
  if (delta === 0) return <span className="change same">No change</span>;
  const better = metric === "position" ? delta < 0 : delta > 0;
  const Arrow = delta > 0 ? ArrowUpRight : ArrowDownRight;
  let value: string;
  const amount = Math.abs(delta);
  if (metric === "position") value = amount.toFixed(1);
  else if (metric === "ctr") value = Number(amount.toFixed(2)) + " pp";
  else if (!previous) value = amount.toLocaleString("en-US");
  else value = ((100 * amount) / previous).toFixed(1) + "%";
  const description =
    (better ? "Improved" : "Declined") +
    " by " +
    value.replace(" pp", " percentage points") +
    " from " +
    format(metric, previous);
  return (
    <span
      className={"change " + (better ? "up" : "down")}
      data-hint={description}
    >
      <Arrow size={14} aria-hidden="true" />
      <span aria-hidden="true">{value}</span>
      <span className="sr-only">{description}</span>
    </span>
  );
}

export function Performance({
  report,
  metric: key,
  onMetricChange: setKey,
}: {
  report: Report;
  metric: Metric;
  onMetricChange: (key: Metric) => void;
}) {
  const coverageId = useId();
  const trendId = useId();
  const { series, current, previous } = report;
  if (!current) return null;
  const days = series.length;
  let note: string | undefined;
  if (current.days < days)
    note =
      current.days +
      " of " +
      days +
      " days reported. Missing days appear as gaps.";
  else if (!previous) note = "No data for the previous " + days + " days.";
  else if (previous.days < days)
    note =
      "Only " +
      previous.days +
      " of the previous " +
      days +
      " days were reported. Changes require two complete periods.";
  return (
    <section className="performance" aria-label="Organic search performance">
      <div
        className="metrics"
        role="group"
        aria-label="Chart metric"
        aria-describedby={note ? coverageId : undefined}
      >
        {metrics.map((metric) => (
          <MetricButton
            key={metric}
            label={labels[metric]}
            value={format(metric, current[metric])}
            active={key === metric}
            onSelect={() => setKey(metric)}
          >
            {!note &&
              previous &&
              (current[metric] !== null && previous[metric] !== null ? (
                <>
                  <Change
                    metric={metric}
                    current={current[metric]}
                    previous={previous[metric]}
                  />
                  <span>vs previous {days} days</span>
                </>
              ) : (
                "No comparison"
              ))}
          </MetricButton>
        ))}
      </div>
      {note && (
        <p className="coverage-note" id={coverageId}>
          {note}
        </p>
      )}
      <div className="report-panels">
        <section className="card timeline" aria-labelledby={trendId}>
          <div className="between">
            <h2 id={trendId}>{labels[key]} over time</h2>
            <div className="legend">
              <span>Current period</span>
              {previous && <span>Previous period</span>}
            </div>
          </div>
          <Trend
            title={labels[key] + " over " + series.length + " days"}
            entries={series.map((point) => ({
              label: dayLabel(point.date),
              value: point.current?.[key] ?? null,
              previous: point.previous?.[key] ?? null,
            }))}
            format={(n) => format(key, n)}
            unit={
              key === "ctr"
                ? "percent"
                : key === "position"
                  ? "decimal"
                  : "count"
            }
          />
        </section>
        <Weekdays series={series} />
      </div>
    </section>
  );
}

export function Daily({
  report,
  preview = false,
}: {
  report: Report;
  preview?: boolean;
}) {
  const rows = [...report.series].reverse();
  return (
    <section className="card daily">
      <div className="between">
        <h2>{preview ? "Daily breakdown" : "Organic search by day"}</h2>
        {!preview && report.current && report.current.days < rows.length && (
          <p>
            {report.current.days} of {rows.length} days reported
          </p>
        )}
        {preview && (
          <Link href="/performance">
            View all <ArrowRight size={14} />
          </Link>
        )}
      </div>
      <DataTable<Point>
        label="Daily search performance"
        rows={preview ? rows.slice(0, 5) : rows}
        rowKey={(row) => row.date}
        heading={{
          label: "Date",
          render: (row) => (
            <time dateTime={row.date}>
              {dayLabel(row.date)}
              <span className="wide">, {row.date.slice(0, 4)}</span>
            </time>
          ),
        }}
        columns={metrics.map((metric) => ({
          label: labels[metric],
          shortLabel: shortLabels[metric],
          render: (row) => format(metric, row.current?.[metric]),
        }))}
      />
    </section>
  );
}
