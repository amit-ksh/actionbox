"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { authOnServer, DEMO_COOKIE, signOutOnServer } from "@/server/auth";

const Form = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  name: z.string().max(80).optional(),
  mode: z.enum(["signin", "signup"]),
});

export async function authenticate(formData: FormData) {
  const parsed = Form.safeParse({
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
    name: String(formData.get("name") ?? "").trim() || undefined,
    mode: formData.get("mode") === "signup" ? "signup" : "signin",
  });
  if (!parsed.success) redirect(`/login?error=INVALID_INPUT&mode=${formData.get("mode") ?? "signin"}`);
  const { email, password, name, mode } = parsed.data;

  let result = mode === "signup"
    ? await authOnServer("sign-up/email", { email, password, name: name ?? email.split("@")[0] })
    : await authOnServer("sign-in/email", { email, password });
  // Some backends sign up without a session (verification on): sign in right after.
  if (mode === "signup" && "error" in result && result.error === "NO_SESSION_COOKIE") {
    result = await authOnServer("sign-in/email", { email, password });
  }
  if ("error" in result) redirect(`/login?error=${encodeURIComponent(result.error)}&mode=${mode}`);

  const jar = await cookies();
  jar.set(DEMO_COOKIE, "", { maxAge: 0, path: "/" });
  jar.set(result.cookie.name, result.cookie.value, result.cookie.options);
  redirect("/inbox");
}

export async function signOut() {
  await signOutOnServer();
  redirect("/login?signedout=1");
}
