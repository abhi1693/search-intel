import { ChartNoAxesCombined } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { Connection, Report } from "@/lib/generated";
import { busy } from "./connection";
import type { Metric } from "./format";
import { Daily, Performance } from "./performance";
import { Button } from "@/ui/atoms/button";

function syncNotice(source?: Connection) {
  if (!source || source.status === "disconnected") return;
  if (!source.configured)
    return "Daily sync has stopped. Google setup needs attention.";
  if (source.status === "reauthorize")
    return "Daily sync has stopped. Reconnect Google to resume.";
  if (source.status === "select_property")
    return "Choose a Search Console property to start daily sync.";
  if (source.status === "retrying" && source.next_sync_at)
    return (
      "Search Console couldn’t sync. The next retry is scheduled for " +
      new Date(source.next_sync_at).toLocaleString() +
      "."
    );
}

export function SearchReport({
  report,
  source,
  overview,
}: {
  source?: Connection;
  report: UseQueryResult<Report, unknown>;
  overview: boolean;
}) {
  const [metric, setMetric] = useState<Metric>("clicks");
  const { data, isError, refetch } = report;
  const error = isError && (
    <div role="alert">
      Search data is unavailable.{" "}
      <Button onClick={() => refetch()}>Retry</Button>
    </div>
  );
  if (!data) return error || <p role="status">Loading report…</p>;
  const notice = syncNotice(source);
  if (!data.latest) {
    const connected = source && source.status !== "disconnected";
    const message = busy(source)
      ? "Search Console is syncing. This report will update automatically."
      : source?.status === "active"
        ? "Google hasn’t reported any finalized search data yet. SearchIntel will check again tomorrow."
        : connected
          ? "Check the connection in Connectors to continue."
          : "Connect Google Search Console to see search performance and keep this report up to date.";
    return (
      <>
        {error}
        <div className="empty card">
          <ChartNoAxesCombined />
          <h2>No search data yet</h2>
          <p>{notice ?? message}</p>
          <Link className="primary" href="/sources">
            {connected ? "View data source" : "Connect Search Console"}
          </Link>
        </div>
      </>
    );
  }
  return (
    <>
      {error}
      {report.isPlaceholderData && (
        <p role="status" className="sr-only">
          Updating report…
        </p>
      )}
      {notice && (
        <div className="sync-notice" role="status">
          {notice} <Link href="/sources">Check connection</Link>
        </div>
      )}
      {data.current ? (
        <>
          {overview && (
            <Performance
              report={data}
              metric={metric}
              onMetricChange={setMetric}
            />
          )}
          <Daily report={data} preview={overview} />
        </>
      ) : (
        <div className="empty card">
          <h2>No observations for these dates</h2>
          <p>Choose a different period or jump to the latest data.</p>
        </div>
      )}
    </>
  );
}
