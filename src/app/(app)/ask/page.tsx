import { AskPage } from "@/components/ask-page";

export const metadata = { title: "Ask · Actionbox" };

export default async function Ask({ searchParams }: PageProps<"/ask">) {
  const sp = await searchParams;
  return <AskPage initial={typeof sp.q === "string" ? sp.q : ""} />;
}
