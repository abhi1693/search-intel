import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import {
  getSearchReportQueryKey,
  getSourceCoverageQueryKey,
  type Project,
  useImportSearchConsole,
} from "@/lib/generated";

import { Button } from "@/ui/atoms/button";
import { FilePicker } from "@/ui/molecules/file-picker";
import { endKey } from "./window";

export function ImportForm({ project }: { project: Project }) {
  const client = useQueryClient();
  const upload = useImportSearchConsole<Error>({
    mutation: {
      onSuccess: () => {
        localStorage.removeItem(endKey(project.id));
        return Promise.all([
          client.invalidateQueries({
            queryKey: getSearchReportQueryKey(project.id),
          }),
          client.invalidateQueries({
            queryKey: getSourceCoverageQueryKey(project.id),
          }),
        ]);
      },
    },
  });
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    if (file.size > 1000000 || !file.size) {
      setError("Choose a non-empty CSV file up to 1 MB.");
      return;
    }
    try {
      const csv = await file.text();
      upload.mutate({ projectId: project.id, data: { csv } });
    } catch {
      setError("Could not read the selected file. Choose it again.");
    }
  }
  return (
    <form className="form" onSubmit={submit}>
      <p>
        In Search Console, open Search results for{" "}
        <strong>{project.domain}</strong>. Export the unfiltered report as CSV,
        unzip it, and choose <strong>Chart.csv</strong> from the English export.
      </p>
      <FilePicker
        label="Search Console CSV"
        action="Choose CSV"
        accept=".csv,text/csv"
        file={file}
        disabled={upload.isPending}
        onPick={(picked) => {
          setFile(picked);
          upload.reset();
          setError("");
        }}
      />
      <p>Matching dates will be replaced. Other dates stay unchanged.</p>
      {(error || upload.error) && (
        <p role="alert">{error || upload.error?.message}</p>
      )}
      {upload.data && (
        <p role="status">
          {upload.data.days} {upload.data.days === 1 ? "day" : "days"} imported.{" "}
          <Link href="/">View overview</Link>
        </p>
      )}
      <Button
        type="submit"
        variant="primary"
        disabled={!file || upload.isPending}
      >
        {upload.isPending ? "Importing…" : "Import CSV"}
      </Button>
    </form>
  );
}
