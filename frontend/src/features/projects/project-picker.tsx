import { Check, ChevronDown, Globe2, Plus } from "lucide-react";
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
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
  const choices = useRef<HTMLDivElement>(null);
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
  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    const start = event.currentTarget;
    setOpen(true);
    requestAnimationFrame(() => {
      const options = Array.from(
        choices.current?.querySelectorAll("button") ?? [],
      );
      if (!options.length) return;
      const index = options.indexOf(start);
      if (index < 0) {
        options.at(step > 0 ? 0 : -1)?.focus();
        return;
      }
      options[(index + step + options.length) % options.length].focus();
    });
  }
  return (
    <div
      className="picker"
      ref={ref}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <Button
        ref={trigger}
        className="project"
        aria-expanded={open}
        onKeyDown={navigate}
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
        <div className="choices" ref={choices}>
          {projects.map((p) => (
            <Button
              key={p.id}
              onKeyDown={navigate}
              aria-current={project.id === p.id ? "true" : undefined}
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
            onKeyDown={navigate}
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
