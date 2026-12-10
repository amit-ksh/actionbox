import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { signOutOnServer } from "@/server/auth";
import { DEMO_STATE } from "@/server/items";

export async function POST() {
  await signOutOnServer();
  (await cookies()).set(DEMO_STATE, "", { maxAge: 0, path: "/" });
  redirect("/login?signedout=1");
}
