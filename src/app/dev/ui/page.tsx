import {
  ActionCardShell,
  AppTile,
  AskBar,
  BracketLink,
  Button,
  FeedRow,
  MiniField,
  NavBullets,
  PixelField,
  PriorityPill,
  SourceChip,
  StatTile,
} from "@/components/ui";

export const metadata = { title: "UI · Actionbox" };

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <span className="ab-label ab-muted">{title}</span>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>{children}</div>
    </section>
  );
}

export default function UiPage() {
  return (
    <main style={{ padding: 32, display: "flex", flexDirection: "column", gap: 32, maxWidth: 1100 }}>
      <h1 className="ab-heading">Components</h1>
      <Group title="Button">
        <Button>Refresh</Button>
        <Button variant="primary">Send reply</Button>
        <Button variant="go">Approve</Button>
        <Button variant="ghost">Cancel</Button>
        <Button variant="danger">Decline</Button>
        <Button size="sm">Snooze</Button>
        <Button disabled>Disabled</Button>
      </Group>
      <Group title="BracketLink">
        <BracketLink href="#">Open the app ↗</BracketLink>
        <BracketLink href="#" ink>Try the demo</BracketLink>
      </Group>
      <Group title="NavBullet">
        <NavBullets items={[{ label: "Product", href: "#", active: true }, { label: "Integrations", href: "#", count: 3 }, { label: "Pricing", href: "#" }]} />
      </Group>
      <Group title="SourceChip">
        <SourceChip label="All" count={7} on />
        <SourceChip toolkit="gmail" label="Gmail" count={3} />
        <SourceChip toolkit="github" label="GitHub" count={2} />
        <SourceChip toolkit="googlecalendar" label="Calendar" count={2} />
      </Group>
      <Group title="PriorityPill">
        <PriorityPill priority="urgent" />
        <PriorityPill priority="high" />
        <PriorityPill priority="normal" />
        <PriorityPill priority="low" />
        <PriorityPill priority="done" />
      </Group>
      <Group title="FeedRow">
        <div style={{ width: 420, display: "flex", flexDirection: "column", gap: 10 }}>
          <FeedRow toolkit="github" title="Review: refactor auth middleware" sub="acme/api #412 · requested by Maya · 2h" priority="urgent" selected />
          <FeedRow toolkit="gmail" title="Re: Contract terms" sub="Alex Kim · waiting on your sign-off" priority="high" />
          <FeedRow toolkit="googlecalendar" title="Invite: Q1 planning kickoff" sub="Priya · Thu 2:00–3:30 PM" priority="low" />
        </div>
      </Group>
      <Group title="AskBar">
        <AskBar placeholder="What's blocking the release?" className="w-[480px]" />
      </Group>
      <Group title="AppTile">
        <div style={{ width: 200 }}><AppTile toolkit="gmail" name="Gmail" status="connected" meta="Live" /></div>
        <div style={{ width: 200 }}><AppTile toolkit="github" name="GitHub" meta="Not connected" /></div>
      </Group>
      <Group title="StatTile">
        <div style={{ width: 170 }}><StatTile label="Now" value={3} /></div>
        <div style={{ width: 170 }}><StatTile label="Open" value={7} tone="violet" /></div>
        <div style={{ width: 170 }}><StatTile label="Burned this week" value={47} tone="lime" /></div>
      </Group>
      <Group title="PixelField">
        <PixelField cols={36} rows={9} />
        <div style={{ width: 200 }}><MiniField blocks={22} /></div>
      </Group>
      <Group title="ActionCard">
        <div style={{ width: 640 }}>
          <ActionCardShell
            toolkit="github"
            priority="urgent"
            due="2h ago"
            title="Review: refactor auth middleware"
            why="Maya requested your review. It blocks release 1.4 on Friday."
            actions={
              <>
                <Button variant="go">Approve</Button>
                <Button>Request changes</Button>
                <span className="ab-spacer" />
                <Button size="sm">Snooze</Button>
                <a href="#" style={{ fontSize: 14, textDecoration: "none" }}>Open in GitHub ↗</a>
              </>
            }
          >
            <div className="ab-well ab-diff">
              acme/api #412 by @maya · <span className="ab-plus">+412</span> <span className="ab-minus">−90</span>
              <br />✓ test · ✓ lint · ✓ typecheck
            </div>
            <label className="ab-field">
              Review comment (optional)
              <textarea className="ab-textarea" defaultValue="Clean split. Ship it once the session test is green." />
            </label>
          </ActionCardShell>
        </div>
      </Group>
    </main>
  );
}
