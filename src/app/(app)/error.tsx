"use client";
import Link from "next/link";
import { ErrorScreen } from "@/components/error-screen";

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <ErrorScreen
      code="Something broke"
      title="That didn't load."
      message="Something went wrong on our side. Your items are safe. Try again, or head back to your inbox."
      digest={error instanceof Error ? (error as Error & { digest?: string }).digest : undefined}
      actions={
        <>
          <button type="button" className="ab-btn ab-btn-primary" onClick={() => retry()}>Retry</button>
          <Link className="ab-btn" href="/inbox">Go to inbox</Link>
        </>
      }
    />
  );
}