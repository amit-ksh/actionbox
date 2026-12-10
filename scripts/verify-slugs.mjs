// T-06: verify Composio tool slugs and print their required arguments.
// Usage: node --env-file=.env.local scripts/verify-slugs.mjs
const key = process.env.COMPOSIO_API_KEY;
if (!key) throw new Error("COMPOSIO_API_KEY missing");
const slugs = process.argv.slice(2).length
  ? process.argv.slice(2)
  : [
      "GMAIL_FETCH_EMAILS", "GMAIL_REPLY_TO_THREAD", "GMAIL_FETCH_MESSAGE_BY_THREAD_ID", "GMAIL_ADD_LABEL_TO_EMAIL",
      "GMAIL_CREATE_EMAIL_DRAFT", "GMAIL_GET_PROFILE",
      "GOOGLECALENDAR_EVENTS_LIST", "GOOGLECALENDAR_FIND_FREE_SLOTS", "GOOGLECALENDAR_PATCH_EVENT", "GOOGLECALENDAR_UPDATE_EVENT",
      "GITHUB_GET_THE_AUTHENTICATED_USER", "GITHUB_SEARCH_ISSUES_AND_PULL_REQUESTS", "GITHUB_CREATE_A_REVIEW_FOR_A_PULL_REQUEST",
      "GITHUB_CREATE_AN_ISSUE_COMMENT", "GITHUB_UPDATE_AN_ISSUE", "GITHUB_GET_A_PULL_REQUEST", "GITHUB_LIST_PULL_REQUESTS_FILES",
    ];
for (const slug of slugs) {
  const r = await fetch(`https://backend.composio.dev/api/v3/tools/${slug}`, { headers: { "x-api-key": key } });
  if (!r.ok) {
    console.log(`${slug}\tMISSING (${r.status})`);
    continue;
  }
  const j = await r.json();
  const props = Object.keys(j.input_parameters?.properties ?? {});
  const req = j.input_parameters?.required ?? [];
  console.log(`${slug}\tOK\treq=[${req.join(",")}]\targs=[${props.join(",")}]`);
}
