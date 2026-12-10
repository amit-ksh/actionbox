import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth";
import { getConnections } from "@/server/items";
import { Inbox } from "@/components/inbox";

export const metadata = { title: "Inbox · Actionbox" };

export default async function InboxPage({ searchParams }: PageProps<"/inbox">) {
  const user = await requireUser();
  const sp = await searchParams;
  const view = sp.view === "snoozed" ? "snoozed" : sp.view === "burned" ? "burned" : "open";
  if (!user.demo && view === "open") {
    // First run: no connections yet → onboarding (FR-1).
    const conns = await getConnections(user).catch(() => []);
    if (conns.length && conns.every((c) => c.status === "none")) redirect("/onboarding");
  }
  return <Inbox view={view} />;
}
