import {
  Activity,
  Bell,
  ChartNoAxesCombined,
  ChevronRight,
  House,
  Layers,
  Lightbulb,
  Orbit,
  Plug,
  ScanLine,
  Search,
  Settings2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { NavigationGroup } from "@/ui/molecules/navigation-group";
import { SidebarLink } from "@/ui/organisms/sidebar";
import {
  account,
  actions,
  configuration,
  intelligence,
  overview,
  sectionFor,
  type Destination,
} from "./destinations";

const groupIcons: Record<(typeof intelligence)[number]["name"], LucideIcon> = {
  "Search intelligence": Search,
  "AI intelligence": Orbit,
  "Content intelligence": Layers,
  "Technical SEO": ScanLine,
  "Revenue intelligence": ChartNoAxesCombined,
};
const tools: Record<string, LucideIcon> = {
  "/actions/recommendations": Lightbulb,
  "/actions/alerts": Bell,
  "/sources": Plug,
  "/configuration/data-health": Activity,
  "/configuration/project-settings": Settings2,
};

function NavLink({
  item,
  current,
  icon: Icon,
}: {
  item: Destination;
  current: string;
  icon?: LucideIcon;
}) {
  return (
    <SidebarLink
      href={item.path}
      prefetch={item.live ? undefined : false}
      aria-current={current === item.path ? "page" : undefined}
      aria-description={!item.live ? "Planned" : undefined}
      data-hint={!item.live ? "Planned" : undefined}
    >
      {Icon && <Icon size={18} />}
      <span>{item.name}</span>
    </SidebarLink>
  );
}

const key = "navigation-groups";
function expandedGroups() {
  const stored = localStorage.getItem(key);
  if (stored === null) return [intelligence[0].name];
  return stored.split("|").filter(Boolean);
}
export function Navigation({ path }: { path: string }) {
  const nav = useRef<HTMLElement>(null);
  const section = sectionFor(path);
  const [open, setOpen] = useState<string[]>(() => {
    const initial = expandedGroups();
    if (
      section &&
      intelligence.some((group) => group.name === section.name) &&
      !initial.includes(section.name)
    )
      initial.push(section.name);
    return initial;
  });
  function toggle(name: string) {
    const next = open.includes(name)
      ? open.filter((item) => item !== name)
      : [...open, name];
    localStorage.setItem(key, next.join("|"));
    setOpen(next);
  }
  useLayoutEffect(() => {
    const el = nav.current;
    const active = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && active) {
      const area = el.getBoundingClientRect(),
        item = active.getBoundingClientRect();
      if (item.bottom > area.bottom || item.top < area.top)
        el.scrollTop += item.top - area.top - el.clientHeight / 2;
    }
  }, [path]);
  return (
    <>
      <nav aria-label="Project" ref={nav}>
        <NavLink item={overview} current={path} icon={House} />
        <section aria-label="Intelligence">
          <h2>Intelligence</h2>
          {intelligence.map((group) => {
            const Icon = groupIcons[group.name];
            return (
              <NavigationGroup
                key={group.name}
                name={group.name}
                icon={<Icon size={18} />}
                open={open.includes(group.name)}
                active={section?.name === group.name}
                toggle={() => toggle(group.name)}
              >
                {group.items.map((item) => (
                  <NavLink key={item.path} item={item} current={path} />
                ))}
              </NavigationGroup>
            );
          })}
        </section>
        {[actions, configuration].map((group) => (
          <section key={group.name} aria-label={group.name}>
            <h2>{group.name}</h2>
            {group.items.map((item) => (
              <NavLink
                key={item.path}
                item={item}
                current={path}
                icon={tools[item.path]}
              />
            ))}
          </section>
        ))}
      </nav>
      <div className="account-link">
        <SidebarLink
          href={account.path}
          prefetch={false}
          aria-current={path === account.path ? "page" : undefined}
          aria-description="Planned"
          data-hint="Planned"
        >
          <span>
            <UserRound size={17} />
          </span>
          {account.name}
          <ChevronRight size={15} />
        </SidebarLink>
      </div>
    </>
  );
}
