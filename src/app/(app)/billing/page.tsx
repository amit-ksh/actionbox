import { requireUser } from "@/server/auth";
import { LIMITS, checkoutConfig, getPlan, getSubscription, getUsage } from "@/server/billing";
import { BillingPanel } from "@/components/billing-panel";

export const metadata = { title: "Plan & billing · Actionbox" };
export const dynamic = "force-dynamic";

export default async function BillingPage({ searchParams }: PageProps<"/billing">) {
  const user = await requireUser();
  const sp = await searchParams;
  const want = sp.plan === "annual" ? "annual" : sp.plan === "monthly" ? "monthly" : null;

  const header = (
    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <h1 className="ab-heading">Plan &amp; billing</h1>
      <span className="ab-mono ab-muted" style={{ fontSize: 12 }}>YOUR PLAN AND THIS MONTH&apos;S USE</span>
    </div>
  );
  if (user.demo) {
    return (
      <>
        {header}
        <p className="ab-muted">The demo has no billing. Sign up to use your own apps: every account starts on Free.</p>
      </>
    );
  }

  const [plan, sub, used] = await Promise.all([getPlan(user), getSubscription(user.id), getUsage(user.id)]);
  return (
    <>
      {header}
      <BillingPanel
        plan={plan}
        limits={LIMITS[plan]}
        used={used}
        email={user.email ?? null}
        userId={user.id}
        checkout={checkoutConfig()}
        autoOpen={plan === "free" ? want : null}
        sub={sub && {
          status: sub.status,
          interval: sub.billingInterval,
          periodEnd: sub.currentPeriodEnd?.toISOString() ?? null,
          cancelAt: sub.cancelAt?.toISOString() ?? null,
        }}
      />
    </>
  );
}
