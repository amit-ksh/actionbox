import { requireUser } from "@/server/auth";
import { Providers } from "../providers";
import { AppShell } from "@/components/app-shell";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <Providers cacheKey={user.demo ? "demo" : user.id}>
      <AppShell demo={user.demo} userName={user.name || user.email || "You"} userEmail={user.email}>
        {children}
      </AppShell>
    </Providers>
  );
}
