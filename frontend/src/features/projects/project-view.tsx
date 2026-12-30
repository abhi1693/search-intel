import type { ReactNode } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { useSearchReport, type Project } from "@/lib/generated";
import { Workspace } from "@/ui/templates/workspace";
import { RangePicker } from "@/ui/molecules/range-picker";
import { useConnection } from "../search/connection";
import { Period } from "../search/period";
import { SearchReport } from "../search/report";
import { Sources } from "../search/sources";
import { useReportWindow } from "../search/window";
import { account, sectionFor, type Destination } from "./destinations";
import { Planned } from "./planned";

export function ProjectView({
  page,
  project,
  result,
  sidebar,
}: {
  page: Destination;
  project: Project;
  result: string | null;
  sidebar: ReactNode;
}) {
  const range = useReportWindow(project.id);
  const sources = page.path === "/sources";
  const reporting = Boolean(page.live) && !sources;
  const connection = useConnection(project.id, sources, Boolean(page.live));
  const report = useSearchReport(
    project.id,
    { days: range.days, end: range.end },
    {
      query: {
        enabled: reporting,
        placeholderData: keepPreviousData,
      },
    },
  );
  let controls: ReactNode;
  if (reporting && report.isPending) {
    // Reserve the date row without showing controls for an empty project.
    controls = <div className="range" aria-hidden="true" />;
  } else if (reporting && report.data?.latest) {
    controls = (
      <>
        <Period report={report.data} change={range.changeEnd} />
        <RangePicker
          historical={!!range.end}
          days={range.days}
          choices={range.choices}
          change={range.changeDays}
        />
      </>
    );
  }
  const subtitle = !page.live ? (
    sectionFor(page.path)?.name
  ) : sources ? (
    "Manage data sources for this project"
  ) : (
    <>
      {page.path === "/" ? "Organic search" : "Daily performance"}{" "}
      {connection.data?.last_synced_at &&
        connection.data.status === "active" && (
          <span className="freshness">
            Synced{" "}
            <time dateTime={connection.data.last_synced_at}>
              {new Date(connection.data.last_synced_at).toLocaleString(
                undefined,
                {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                },
              )}
            </time>
          </span>
        )}
    </>
  );
  return (
    <Workspace
      title={page.name}
      actions={controls}
      context={page.path === account.path ? undefined : project.domain}
      subtitle={subtitle}
      sidebar={sidebar}
    >
      {!page.live ? (
        <Planned item={page} />
      ) : sources ? (
        <Sources project={project} connection={connection} result={result} />
      ) : (
        <SearchReport
          report={report}
          source={connection.data}
          overview={page.path === "/"}
        />
      )}
    </Workspace>
  );
}
