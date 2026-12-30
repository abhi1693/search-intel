"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  type Project,
  getListProjectsQueryKey,
  useListProjects,
} from "@/lib/generated";
import { Brand } from "@/ui/atoms/brand";
import { Button } from "@/ui/atoms/button";
import { destinations } from "./projects/destinations";
import { Navigation } from "./projects/navigation";
import { NewProjectForm, ProjectPicker } from "./projects/project-picker";
import { ProjectView } from "./projects/project-view";

export function Dashboard({ path }: { path: string }) {
  const page = destinations.find((item) => item.path === path)!;
  const client = useQueryClient();
  const { data: projects, isError, refetch } = useListProjects();
  const [id, setId] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  useEffect(() => {
    if (!projects || id !== null) return;
    const url = new URL(window.location.href);
    if (path === "/sources" && url.searchParams.has("gsc")) {
      const returning = url.searchParams.get("project");
      if (returning && projects.some((p) => p.id === returning)) {
        localStorage.setItem("project", returning);
      }
      setResult(url.searchParams.get("gsc"));
      url.searchParams.delete("gsc");
      url.searchParams.delete("project");
      window.history.replaceState(null, "", url);
    }
    setId(localStorage.getItem("project") ?? "");
  }, [id, projects, path]);
  function select(project: Project) {
    setResult(null);
    if (!projects?.some((p) => p.id === project.id)) {
      client.setQueryData(getListProjectsQueryKey(), [
        ...(projects ?? []),
        project,
      ]);
      void client.invalidateQueries({ queryKey: getListProjectsQueryKey() });
    }
    localStorage.setItem("project", project.id);
    setId(project.id);
  }
  if (!projects && isError)
    return (
      <main role="alert">
        Projects are unavailable.{" "}
        <Button onClick={() => refetch()}>Retry</Button>
      </main>
    );
  if (!projects || id === null)
    return <main role="status">Loading projects…</main>;
  const project = projects.find((p) => p.id === id) ?? projects[0];
  if (!project)
    return (
      <main className="onboard">
        <Brand />
        <section className="card">
          <h1>Add your first project</h1>
          <p>
            Enter your website details. You can add a data source after creating
            the project.
          </p>
          <NewProjectForm created={select} />
        </section>
      </main>
    );
  return (
    <ProjectView
      key={project.id}
      page={page}
      project={project}
      result={result}
      sidebar={
        <>
          <ProjectPicker
            project={project}
            projects={projects}
            select={select}
          />
          <Navigation path={path} />
        </>
      }
    />
  );
}
