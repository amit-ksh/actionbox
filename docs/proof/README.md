# Proof: built with the AWS Agent Toolkit `aws-amplify` skill

AWS "Amplify Your Ideas" requires proof that the app was built with the Agent Toolkit's Amplify skill. This folder collects it. The agent adds the logs, and the owner adds the screenshots.

## Environment
- Agent: **Kiro CLI**. The skill is installed at `~/.kiro/skills/aws-amplify/SKILL.md` and loaded into each session with `load_resource skill::aws-amplify`.
- AWS CLI 2.43.6 (`C:\Program Files\Amazon\AWSCLIV2`), profile `actionbox`, us-east-1.

## Checklist

| # | Proof | Task | File | Status |
|---|---|---|---|---|
| 1 | `aws agent-toolkit list-installed-skills` shows `aws-amplify` for Kiro | T-00 | `t00-toolkit-check.log` + screenshot `t00-skills.png` | Log ✅ · screenshot ⬜ (owner) |
| 2 | Kiro session loading the `aws-amplify` skill | T-00 | `t00-skill-loaded.png` | ⬜ (owner) |
| 3 | `aws amplifygen3 app list` succeeds (credentials) | T-00 | `t00-toolkit-check.log` | ✅ |
| 4 | Kiro running `aws amplifygen3 create` and `local backend add` with the skill | T-01 | `t01-create.log` + `t01-create.png` | Log ✅ · screenshot ⬜ (owner) |
| 5 | First `aws amplifygen3 deploy` to preview, with the URL from the CLI | T-01 | `t01-deploy.log` + `t01-deploy.png` | Log ✅ · screenshot ⬜ (owner) |
| 6 | Migrations + RLS created via the skill, with `db lint` clean | T-04 | `t07-vars.log` (lint section) + screenshot | Log ✅ (only the intended `card_cache` server-only warning) · screenshot ⬜ (owner) |
| 7 | `amplify.jsonc` auth set up from the skill's `backend-auth-*` references, sign-in checked on preview | T-04 | `t04-signin-preview.log` + screenshot | Log ✅ · screenshot ⬜ (owner) |
| 8 | Secrets set with `var set --secret` (names only, never values) | T-07 | `t07-vars.log` | ✅ |
| 9 | Bedrock integration connected with `integration connect bedrock` | T-07 | `t07-bedrock.log` + `t07-deploy.log` + screenshot | Log ✅ · screenshot ⬜ (owner) |
| 10 | Production deploy | T-24 | `t24-production.log` + screenshot | ⬜ |
| 11 | Git commits tagged "via aws-amplify skill" | all | `git log --grep "via aws-amplify skill"` | ongoing |

## Rules for this folder
- **Never** save secret values, tokens, cookies or `.env` contents here. Logs list variable names only.
- Screenshot names: `t<task>-<what>.png`.
- Logs are plain CLI output captured by the agent, with a timestamp on the first line.
