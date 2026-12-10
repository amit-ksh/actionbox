"use client";
import Link from "next/link";
import { ErrorScreen } from "@/components/error-screen";

export default function MarketingError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="ab-errpage-wrap">
      <ErrorScreen
        code="Something broke"
        title="This page didn't load."
        message="Something went wrong on our side. Try again, or open the app."
        digest={error instanceof Error ? (error as Error & { digest?: string }).digest : undefined}
        actions={
          <>
            <button type="button" className="ab-btn ab-btn-primary" onClick={() => retry()}>Retry</button>
            <Link className="ab-btn" href="/inbox">Go to inbox</Link>
          </>
        }
      />
    </main>
  );
}