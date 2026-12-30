import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import {
  type Connection,
  getSearchReportQueryKey,
  getSourceCoverageQueryKey,
  useSearchConsole,
} from "@/lib/generated";

export function busy(connection?: Connection) {
  return connection?.status === "queued" || connection?.status === "syncing";
}

export function useConnection(
  id: string,
  onSources: boolean,
  enabled: boolean,
) {
  const client = useQueryClient();
  const result = useSearchConsole(id, {
    query: {
      enabled,
      refetchInterval: ({ state: { data } }) => {
        if (busy(data)) return 2_000;
        if (onSources && !data?.configured) return 5_000;
        return onSources || data?.status !== "disconnected" ? 30_000 : false;
      },
    },
  });
  const synced = result.data?.last_synced_at;
  useEffect(() => {
    if (!enabled || !synced) return;
    void client.invalidateQueries({ queryKey: getSourceCoverageQueryKey(id) });
    void client.invalidateQueries({ queryKey: getSearchReportQueryKey(id) });
  }, [client, id, synced, enabled]);
  return result;
}

const errors = new Map([
  [
    "invalid_state",
    "This sign-in link expired or opened in a different browser. Start again here.",
  ],
  [
    "cancelled",
    "Google sign-in was cancelled. Your connection hasn’t changed.",
  ],
  [
    "no_property",
    "This Google account has no matching Search Console property. Check the website domain and sign in with an account that has access.",
  ],
  [
    "selection_expired",
    "Property selection expired. Connect Google again to continue.",
  ],
  [
    "permission_denied",
    "Check that the Search Console API is enabled and that your account can read this property.",
  ],
  [
    "authorization_expired",
    "Google access expired or was revoked. Reconnect to resume daily sync.",
  ],
  [
    "missing_refresh",
    "Google didn’t grant offline access. Reconnect and allow Search Console access.",
  ],
  [
    "invalid_client",
    "Check that the JSON file contains a valid Google web application client.",
  ],
  [
    "redirect_mismatch",
    "Add the redirect URI below in Google Cloud and download the updated JSON file.",
  ],
  [
    "key_unavailable",
    "The local encryption key is unavailable. Restore the key or reconnect Google with a working key.",
  ],
  [
    "quota_exceeded",
    "Google’s request limit was reached. Please try again later.",
  ],
  ["unavailable", "Google is temporarily unavailable."],
  [
    "invalid_response",
    "Google returned an unexpected response. Stored reports are unchanged.",
  ],
]);

export function connectionError(code: string | null) {
  if (!code || ["queued", "select_property", "missing_client"].includes(code))
    return null;
  return errors.get(code) ?? "Couldn’t reach Search Console. Try again.";
}
