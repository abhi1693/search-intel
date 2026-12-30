import { Check, ChevronDown, Globe2, Plus } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useCreateProject, type Project } from "@/lib/generated";
import { Button } from "@/ui/atoms/button";
import { TextInput } from "@/ui/atoms/text-input";
import { Dialog } from "@/ui/organisms/dialog";

export function NewProjectForm({
  created,
}: {
  created: (project: Project) => void;
}) {
  const { mutate, isPending, error } = useCreateProject<Error>();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    mutate(
      {
        data: {
          name: String(data.get("name")),
          domain: String(data.get("domain")),
        },
      },
      { onSuccess: created },
    );
  }
  return (
    <form noValidate onSubmit={submit} className="form">
      <label>
        Project name
        <TextInput data-initial-focus name="name" required maxLength={80} />
      </label>
      <label>
        Website domain
        <TextInput name="domain" required maxLength={265} />
      </label>
      {error && <p role="alert">{error.message}</p>}
      <Button type="submit" variant="primary" disabled={isPending}>
        {isPending ? "Creating…" : "Create project"}
      </Button>
    </form>
  );
}

export function ProjectPicker({
  project,
  projects,
  select,
}: {
  project: Project;
  projects: Project[];
  select: (project: Project) => void;
}) {
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (e.target instanceof Node && !ref.current?.contains(e.target))
        setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  function close() {
    setOpen(false);
    setAdding(false);
    trigger.current?.focus();
  }
  return (
    <div
      className="picker"
      ref={ref}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault();
          close();
        }
      }}
    >
      <Button
        ref={trigger}
        className="project"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="avatar">
          <Globe2 size={20} />
        </span>
        <span>
          <strong>{project.name}</strong>
          <small>{project.domain}</small>
        </span>
        <ChevronDown size={16} />
      </Button>
      {open && (
        <div className="choices">
          {projects.map((p) => (
            <Button
              key={p.id}
              onClick={() => {
                select(p);
                close();
              }}
            >
              <span>
                <strong>{p.name}</strong>
                <small>{p.domain}</small>
              </span>
              {project.id === p.id && <Check size={15} />}
            </Button>
          ))}
          <Button
            onClick={() => {
              trigger.current?.focus();
              setOpen(false);
              setAdding(true);
            }}
          >
            <Plus size={16} />
            Add project
          </Button>
        </div>
      )}
      {adding && (
        <Dialog title="Add project" close={close}>
          <NewProjectForm
            created={(p) => {
              select(p);
              close();
            }}
          />
        </Dialog>
      )}
    </div>
  );
}
