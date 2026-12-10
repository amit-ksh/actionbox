# 12: Owner setup checklist (things only you can do)

Agents can't create accounts, accept terms, sign in with your identity, or click through OAuth for you. Do these steps **once, in order**, then hand off to the coding agent. Total time is roughly 1.5–2 hours. Commands are for Windows (PowerShell or Git Bash). macOS and Linux are the same unless noted.

> ✅ = command verified from the official docs (Dec 10, 2026). Keep screenshots wherever this list says 📸: they are your hackathon proof.

---

## Step 1: Confirm cross-submission is allowed (10 min, do it today)
The AWS hackathon requires "an app that has not been published before". The Burn The Chat entry goes public on Dec 20, before AWS's Jan 15 deadline. **Ask the AWS organisers in writing before relying on it.**
- Where: the hackathon page → Rules / FAQ / contact (https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae), or the Builder Center support link.
- Message to send:
  > Hi! I'm building a web app on AWS Amplify for Amplify Your Ideas. I'm also entering the same project in another online hackathon (OpenUI's "Burn The Chat", submissions close Dec 20), which requires a public repo and demo video. Would the app still count as "original work / not published before" for Amplify Your Ideas if it was submitted to that hackathon first? Thanks!
- If the answer is **no**, pick one: (a) enter only Burn The Chat, or (b) keep the Burn The Chat repo private and submit only a video (the README still needs a repo link, so ask OpenUI whether a private repo shared with the judges is OK).
- Record the answer in `PROGRESS.md` §4.

## Step 2: Accounts (20 min)
| Account | Why | Link |
|---|---|---|
| **AWS account** | Amplify hosting, backend, Bedrock. New customers get $100 in Free Tier credits ✅ | https://aws.amazon.com/start-here/ |
| **builder.aws.com profile** | Required to enter the AWS hackathon (18+). Register for "Amplify Your Ideas" | https://builder.aws.com |
| **Burn The Chat** | Sign in with an emailed code. You enter from the build page | https://www.burnthechat.com |
| **Composio** | App connections (free plan: 10k tool calls/month ✅) | https://platform.composio.dev, then Settings → API keys |
| **OpenUI** | Gateway key (free plan: 3,000 calls/month ✅) | Created by the CLI in Step 6 |
| **GitHub** | Repo (public at submission) | Create an empty repo `actionbox` |
| (optional) **Google Cloud** | "Sign in with Google" for app login. Email/password and magic link work without it | https://console.cloud.google.com, then APIs & Services → Credentials → OAuth client (Web) |
| (optional) **Nebius** | $50–100 in free LLM credits from Burn The Chat | https://tally.so/r/PR669x |

AWS account hygiene: turn on MFA for the root user, create an admin user or use IAM Identity Center, and **don't use root keys**. Set a $5 **billing alarm** (Billing → Budgets). Amplify's Basic plan never bills, but Bedrock is billed separately and is covered by the credits.

## Step 3: Install tools (20 min)
1. **Node.js 24 LTS**: https://nodejs.org (Composio needs ≥ 22.22.3, and Amplify builds on 24 ✅). Check with `node -v`.
2. **AWS CLI v2, latest** (≥ 2.35 for the Agent Toolkit ✅): https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html. Check with `aws --version`.
3. **Docker Desktop**: https://www.docker.com/products/docker-desktop/ (the Amplify Gen 3 local stack runs in containers ✅). Start it.
4. **Git**, and optionally **uv** (only if you use Kiro's MCP setup): `pip install uv` or https://docs.astral.sh/uv/
5. Your coding agent: Kiro, Codex or Claude Code.

## Step 4: Sign in to AWS from the terminal (5 min) ✅
```bash
aws login --region us-east-1            # opens the browser; pick your admin identity
aws sts get-caller-identity             # shows account + identity → OK
aws amplifygen3 app list                # "No apps found…" in a new account = credentials work
```
Use **us-east-1**, because the Agent Toolkit service is only in us-east-1 ✅ and Amplify SSR runs there too.

**If `default` already holds other credentials (for example a work account):** don't touch it. `aws login` refuses to overwrite access keys, so create a separate named profile for Actionbox, ideally on a **personal** AWS account:
```bash
aws login --profile actionbox --region us-east-1
export AWS_PROFILE=actionbox           # Git Bash; PowerShell: $env:AWS_PROFILE="actionbox"
aws sts get-caller-identity            # confirm the account ID is the personal one, not work
```
Set `AWS_PROFILE=actionbox` in every terminal you use for this project, and in the `env` block of the Kiro MCP server config. To make it permanent on Windows: `setx AWS_PROFILE actionbox`. That changes the default for every new terminal, including work ones, so only do it if that's acceptable.

## Step 5: Install the AWS Agent Toolkit + the Amplify skill (15 min) ✅ 📸 HACKATHON REQUIREMENT
AWS requires "Proof that the Amplify skill was installed in the AWS Agent Toolkit, and used to build your app."

**A. Toolkit + skill (all agents):**
```bash
aws configure agent-toolkit                         # wizard: installs default skills + configures the AWS MCP server
aws agent-toolkit add-skill --skill-name aws-amplify   # add --agent kiro (or your agent) to target one
aws agent-toolkit list-installed-skills             # 📸 screenshot showing aws-amplify
```

**B. Per agent (do the one you'll use):**
| Agent | Install |
|---|---|
| **Kiro** | Add the AWS MCP server to `.kiro/settings/mcp.json` (`uvx mcp-proxy-for-aws-cli@latest https://aws-mcp.us-east-1.api.aws/mcp`), then `npx skills add aws/agent-toolkit-for-aws/skills`. Skills land in `~/.kiro/skills/` or `.kiro/skills/` |
| **Codex** | `codex plugin marketplace add aws/agent-toolkit-for-aws`, then in Codex run `/plugins` and install **aws-core** |
| **Claude Code** | `/plugin install aws-core@claude-plugins-official` (if it says "not found": `/plugin marketplace update claude-plugins-official`) |
| **Cursor** | Settings → Plugins → Team Marketplaces → Add → Import from repo `aws/agent-toolkit-for-aws`, then install aws-core |

Source: https://github.com/aws/agent-toolkit-for-aws (skill at `skills/core-skills/aws-amplify`).

**C. Keep the proof as you go** 📸:
- A screenshot of `list-installed-skills` showing `aws-amplify`.
- A screenshot or export of the agent session where it **loads or uses the aws-amplify skill** (for example while running `aws amplifygen3 create`, `local init`, `deploy`).
- Commit messages that mention it, e.g. `chore: scaffold Amplify Gen 3 backend (via aws-amplify skill)`.
- Save them all in `docs/proof/` (create the folder) and mention them in the README and the AWS article.

## Step 6: Get the API keys (15 min)
```bash
npx @openuidev/cli@latest generate-api-key      # writes THESYS_API_KEY to .env ✅ (free key)
```
- Composio: dashboard → Settings → API keys → copy `COMPOSIO_API_KEY`.
- Bedrock: AWS console → Bedrock (us-east-1) → Playground → send one message to **Amazon Nova Micro** (or Claude Haiku). Marketplace models subscribe on their first call, and the app's role can't do that itself ✅.
- (optional) Google OAuth client: Authorized redirect URI = `<backend endpoint>/auth/callback/google`. The agent will give you the endpoint after the first deploy, so you can add this later.
- Generate a random `CRON_SECRET`: `openssl rand -hex 32` (or any 64-character random string).

**Never paste keys into chat or commit them.** Put them in `.env.local` (gitignored), and the agent will store the cloud copies with `aws amplifygen3 var set … --secret`.

## Step 7: Hand off to the agent (2 min)
Open the `actionbox/` folder in your agent and say:
> Read AGENTS.md, then docs/PROGRESS.md and docs/10-task-backlog.md. Start at T-00 and work through the backlog. Use the aws-amplify skill for every Amplify step. Ask me before any production deploy.

## Step 8: Approvals the agent will ask you for (keep an eye out)
The aws-amplify skill makes the agent stop and wait for your explicit **yes** before:
- `aws amplifygen3 deploy -e production`, rollbacks, deleting apps or environments or data, `local reset/destroy`.
- Creating IAM or billable resources, or connecting the Bedrock integration (it's billed to your account).
Say yes only to what each one names.

## Step 9: Ship (Dec 19–20 and Jan 10–15)
**Burn The Chat (by Dec 20, 11:59 PM PT):** repo link, ~1-min video (YouTube or Loom), and the Application track on burnthechat.com. Post publicly on **X and LinkedIn tagging @openuidev** with the build link (mandatory, and the post must stay live).
**AWS Amplify Your Ideas (by Jan 15, 11:59 PM PST):** live production URL, GitHub repo + README, **video under 3 minutes**, **article of 500+ words** on Builder Center (outline in `11-aws-amplify-hackathon.md`), the Agent Toolkit proof, and the tag `#workplace-efficiency`. **Keep the app live through Feb 22** (judging).
