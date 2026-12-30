import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  type Connection,
  type ConnectionStatus,
  type Project,
  getSearchConsoleQueryKey,
  useDisconnectSearchConsole,
  useSelectSearchProperty,
  useSourceCoverage,
  useSyncSearchConsole,
} from "@/lib/generated";
import { Button } from "@/ui/atoms/button";
import { Combobox } from "@/ui/molecules/combobox";
import { Disclosure } from "@/ui/molecules/disclosure";
import { Dialog } from "@/ui/organisms/dialog";
import { busy, connectionError, type useConnection } from "./connection";
import { GoogleSetup } from "./google-setup";
import { ImportForm } from "./import-form";

const labels: Record<ConnectionStatus, string> = {
  disconnected: "Not connected",
  select_property: "Choose a property",
  queued: "Sync queued",
  syncing: "Syncing",
  active: "Connected",
  retrying: "Retry scheduled",
  reauthorize: "Reconnect required",
};

function Schedule({ source }: { source: Connection }) {
  return (
    <dl className="schedule">
      {source.property_url && (
        <div>
          <dt>Property</dt>
          <dd>{source.property_url}</dd>
        </div>
      )}
      {source.last_synced_at && (
        <div>
          <dt>Last sync</dt>
          <dd>
            <time dateTime={source.last_synced_at}>
              {new Date(source.last_synced_at).toLocaleString()}
            </time>
          </dd>
        </div>
      )}
      {source.next_sync_at && !busy(source) && (
        <div>
          <dt>{source.status === "retrying" ? "Next retry" : "Next sync"}</dt>
          <dd>
            <time dateTime={source.next_sync_at}>
              {new Date(source.next_sync_at).toLocaleString()}
            </time>
          </dd>
        </div>
      )}
    </dl>
  );
}

function ConnectionControls({
  source,
  project,
}: {
  source: Connection;
  project: Project;
}) {
  const [selection, setSelection] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const client = useQueryClient();
  const projectId = project.id;
  function update(data: Connection) {
    client.setQueryData(getSearchConsoleQueryKey(projectId), data);
    setConfirming(false);
  }
  const pick = useSelectSearchProperty<Error>({
    mutation: { onSuccess: update },
  });
  const sync = useSyncSearchConsole<Error>({ mutation: { onSuccess: update } });
  const remove = useDisconnectSearchConsole<Error>({
    mutation: { onSuccess: update },
  });
  const disconnected = source.status === "disconnected";
  const connecting = disconnected || source.status === "reauthorize";
  const error =
    connectionError(source.setup_error) ?? connectionError(source.last_error);
  const pending = pick.isPending || sync.isPending || remove.isPending;
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {!source.configured && <GoogleSetup redirect={source.redirect_uri} />}
      {source.configured && source.status === "select_property" && (
        <form
          className="form property-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (selection && source.properties.includes(selection))
              pick.mutate({ projectId, data: { site_url: selection } });
          }}
        >
          <div>
            <span className="field-label">Search Console property</span>
            <Combobox
              label="Search Console property"
              value={selection}
              options={source.properties.map((url) => ({
                value: url,
                label: url,
              }))}
              onChange={setSelection}
              placeholder="Choose a property"
              disabled={pending}
            />
          </div>
          <p>
            Choose the property to sync for {project.domain} within 15 minutes.
            Each project keeps one property’s history.
          </p>
          <Button
            variant="primary"
            type="submit"
            disabled={
              !selection || !source.properties.includes(selection) || pending
            }
          >
            Start daily sync
          </Button>
        </form>
      )}
      {busy(source) && (
        <p role="status">
          {source.last_synced_at
            ? "Checking for new and corrected dates…"
            : "Importing up to 180 days of history…"}{" "}
          You can close this page.
        </p>
      )}
      {(pick.error || sync.error) && (
        <p role="alert">{pick.error?.message ?? sync.error?.message}</p>
      )}
      {(source.configured || !disconnected) && (
        <div className="source-actions">
          {source.configured && connecting && (
            <a className="primary" href={source.authorize_url}>
              {disconnected
                ? "Connect Google Search Console"
                : "Reconnect Google"}
            </a>
          )}
          {source.configured &&
            (source.status === "active" || source.status === "retrying") && (
              <Button
                variant="primary"
                disabled={pending}
                onClick={() => sync.mutate({ projectId })}
              >
                <RefreshCw size={15} /> Sync now
              </Button>
            )}
          {!disconnected && (
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => {
                remove.reset();
                setConfirming(true);
              }}
            >
              Disconnect
            </Button>
          )}
        </div>
      )}
      {confirming && (
        <Dialog
          title="Disconnect Search Console?"
          close={() => setConfirming(false)}
        >
          <div className="form">
            <p>
              Daily sync for {project.domain} will stop. SearchIntel will remove
              its saved Google credential and keep the imported history.
            </p>
            {remove.error && <p role="alert">{remove.error.message}</p>}
            <div className="source-actions">
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={pending}
                onClick={() => remove.mutate({ projectId })}
              >
                Disconnect
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}

export function Sources({
  project,
  connection,
  result,
}: {
  project: Project;
  connection: ReturnType<typeof useConnection>;
  result: string | null;
}) {
  const coverage = useSourceCoverage(project.id);
  const { data: source } = connection;
  const { data } = coverage;
  const hasHistory = data && data.days > 0;
  const error = connectionError(result);
  return (
    <section className="card source" aria-labelledby="gsc-title">
      <div className="source-title">
        <Search size={21} aria-hidden />
        <h2 id="gsc-title">Google Search Console</h2>
        {source && (
          <span className={"source-status " + source.status} aria-live="polite">
            {!source.configured ? "Setup required" : labels[source.status]}
          </span>
        )}
      </div>
      <div className="source-body">
        <div className="source-controls">
          <p>
            SearchIntel imports up to 180 days of history for{" "}
            <strong>{project.domain}</strong> and syncs daily with read-only
            access.
          </p>
          {error && <p role="alert">{error}</p>}
          {connection.isPending && <p role="status">Checking connection…</p>}
          {(connection.isError || coverage.isError) && (
            <p role="alert">
              Could not load source details.{" "}
              <Button
                onClick={() => {
                  void connection.refetch();
                  void coverage.refetch();
                }}
              >
                Retry
              </Button>
            </p>
          )}
          {source && <ConnectionControls source={source} project={project} />}
          {source?.status === "disconnected" && coverage.isPending && (
            <p role="status">Checking history…</p>
          )}
          {source?.status === "active" && data?.days === 0 && (
            <p>
              Google has no finalized daily data for this property yet. The next
              sync will check again.
            </p>
          )}
        </div>
        {!connection.isPending && (source?.property_url || hasHistory) && (
          <div className="source-info">
            {source?.property_url && <Schedule source={source} />}
            {hasHistory && (
              <div className="coverage">
                <strong>
                  {data.days} {data.days === 1 ? "day" : "days"} of data
                </strong>
                <p>
                  {data.start} – {data.end}
                </p>
                <Link href="/">Open overview</Link>
              </div>
            )}
          </div>
        )}
      </div>
      {source?.status === "disconnected" && !coverage.isPending && (
        <Disclosure title="Import historical CSV">
          <ImportForm project={project} />
        </Disclosure>
      )}
    </section>
  );
}
