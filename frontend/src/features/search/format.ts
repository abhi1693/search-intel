import type { Metrics } from "@/lib/generated";

export const labels = {
  clicks: "Clicks",
  impressions: "Impressions",
  ctr: "Average CTR",
  position: "Avg. position",
} satisfies Record<keyof Metrics, string>;

export type Metric = keyof Metrics;
export const metrics: Metric[] = ["clicks", "impressions", "ctr", "position"];

export const shortLabels = {
  clicks: "Clicks",
  impressions: "Impr.",
  ctr: "CTR",
  position: "Pos.",
} satisfies Record<Metric, string>;

const dates = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
export const dayLabel = (date: string) => dates.format(new Date(date));
export function format(key: Metric, n: number | null | undefined) {
  if (n == null) return "—";
  if (key === "ctr") return n.toFixed(2) + "%";
  if (key === "position") return n.toFixed(1);
  return n.toLocaleString("en-US");
}
