import { Check, Copy, ExternalLink } from "lucide-react";
import { IconButton } from "@/ui/molecules/icon-button";
import { useState } from "react";

export function GoogleSetup({ redirect }: { redirect: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(redirect);
      setCopied(true);
      setFailed(false);
      window.setTimeout(() => setCopied(false), 2_000);
    } catch {
      setFailed(true);
    }
  }
  return (
    <div className="google-setup">
      <h3>One-time setup in Google Cloud</h3>
      <ol>
        <li>
          Enable the{" "}
          <a
            href="https://console.cloud.google.com/apis/library/searchconsole.googleapis.com"
            target="_blank"
            rel="noreferrer"
          >
            Search Console API <ExternalLink size={13} />
          </a>{" "}
          in your Google Cloud project.
        </li>
        <li>
          Create a{" "}
          <a
            href="https://console.cloud.google.com/auth/clients"
            target="_blank"
            rel="noreferrer"
          >
            web application OAuth client <ExternalLink size={13} />
          </a>{" "}
          with this authorized redirect URI.
          <div className="callback">
            <code>{redirect}</code>
            <IconButton
              onClick={copy}
              label={copied ? "Copied" : "Copy redirect URI"}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </IconButton>
          </div>
          {failed && (
            <p role="alert">Select the URI above to copy it manually.</p>
          )}
        </li>
        <li>
          Save the downloaded JSON in the repository as{" "}
          <code>.secrets/google-client.json</code>. The Google sign-in button
          will appear here automatically.
        </li>
      </ol>
      <p>
        External apps in Google’s{" "}
        <a
          href="https://developers.google.com/identity/protocols/oauth2#expiration"
          target="_blank"
          rel="noreferrer"
        >
          Testing mode
        </a>{" "}
        require sign-in again after seven days.
      </p>
    </div>
  );
}
