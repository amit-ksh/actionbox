---
inclusion: always
---

# Actionbox steering

This project's agent instructions live in `AGENTS.md` at the project root. Follow them. In short:

1. **Use the AWS Agent Toolkit `aws-amplify` skill for every Amplify step.** It is a hackathon requirement (keep proof in `docs/proof/`) and the authority on `aws amplifygen3` commands. Gen 3 only, never `npx ampx`.
2. Read `docs/PROGRESS.md`, then work through `docs/10-task-backlog.md` from T-00, ticking tasks off and updating the PROGRESS change log.
3. Implementation detail: `docs/09-implementation-guide.md` (Amplify Gen 3, DB/RLS, auth, Composio, LLM), `docs/08-openui-component-library.md`, `docs/07-design-spec.md`.
4. Ask the owner before production deploys, deletes, or billable or IAM changes. Secrets go only through `aws amplifygen3 var set --secret`. Card actions are allow-listed and re-validated on the server. Use design tokens only.
