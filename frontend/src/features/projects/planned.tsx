import { ArrowUpRight, ChevronRight, CircleDashed } from "lucide-react";
import Link from "next/link";
import { sectionFor, type Destination } from "./destinations";

export function Planned({ item }: { item: Destination }) {
  const group = sectionFor(item.path);
  return (
    <section className="plan card" aria-label="Roadmap">
      <div className="plan-lead">
        <span>
          <CircleDashed size={16} /> Planned
        </span>
        <p>{item.summary}</p>
      </div>
      {group && (
        <div className="plan-links">
          <h2>{group.name}</h2>
          {group.items.map((link) =>
            link.path === item.path ? (
              <div key={link.path} className="selected">
                <strong>{link.name}</strong>
                <span>Current page</span>
              </div>
            ) : (
              <Link key={link.path} href={link.path} prefetch={false}>
                <strong>{link.name}</strong>
                <span>
                  {link.live ? "Open" : "Planned"}
                  <ChevronRight size={15} />
                </span>
              </Link>
            ),
          )}
        </div>
      )}
      <div className="plan-return">
        <Link href="/">
          Back to overview
          <ArrowUpRight size={16} />
        </Link>
      </div>
    </section>
  );
}
