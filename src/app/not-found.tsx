import Link from "next/link";
import { Logo } from "@/components/ui";
import { ErrorScreen } from "@/components/error-screen";

export const metadata = { title: "Not found · Actionbox" };

/** Branded 404 for any unknown URL. */
export default function NotFound() {
  return (
    <main className="ab-errpage-wrap">
      <Logo />
      <ErrorScreen
        code="404"
        title="Nothing to burn here."
        message="This page doesn't exist, or it moved. Your action items are where you left them."
        actions={
          <>
            <Link className="ab-btn ab-btn-primary" href="/inbox">Go to inbox</Link>
            <Link className="ab-btn" href="/">Home</Link>
          </>
        }
      />
    </main>
  );
}