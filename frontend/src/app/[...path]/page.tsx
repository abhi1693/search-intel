import { notFound } from "next/navigation";
import { Dashboard } from "@/features/dashboard";
import { destinations } from "@/features/projects/destinations";

const planned = destinations.filter((item) => !item.live);
export const dynamicParams = false;
export function generateStaticParams() {
  return planned.map(({ path }) => ({ path: path.slice(1).split("/") }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const { path } = await params;
  const destination = planned.find(
    (item) => item.path === "/" + path.join("/"),
  );
  if (!destination) notFound();
  return <Dashboard path={destination.path} />;
}
