import { getActivity } from "@/server/activity";
import { json, withUser } from "@/server/http";

export const dynamic = "force-dynamic";

/** GET -> the signed-in user's actions for the last 53 weeks (demo: seeded, deterministic). */
export const GET = withUser(async (user) => json(await getActivity(user)));
