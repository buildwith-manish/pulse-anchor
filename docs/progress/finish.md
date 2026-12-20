# Finish line - progress

BASE_SHA: 7bb6bc1148562f63cdffcc9f71a6f2a67c25345e
(`git rev-parse HEAD` of origin/main before any change of this task: "Level order 6/6: refresh tools/layouts.json, level hashes of the new order (CI) [skip ci]")

LEVEL_ORDER_FINAL: 7bb6bc1148562f63cdffcc9f71a6f2a67c25345e
(the level-order final commit = BASE_SHA of this task. Step 5 compares every level against THIS sha. Daily, bonus and Free are byte-identical to the older level-order BASE_SHA ac1ba378bccb34c9f229582f644b20f9ee77384f, which `docs/progress/level-order.md` carries.)

Start of every session: read this file, resume at the first step not marked done.
Rules: push to main after every step (`git pull --rebase origin main`, `git push origin main`), never force-push, no branch, no PR. Steps 1-4 write code and run nothing; step 5 is the only test step (GitHub Actions only).

## Steps
| Step | Status | Commit | Files |
|---|---|---|---|
| 1/5 Deploy | done | see git log ("Finish 1/5") | docs/progress/finish.md |
| 2/5 Level order leftovers | not done | | |
| 3/5 Shop cards like the reference | not done | | |
| 4/5 Shop tests | not done | | |
| 5/5 Verify and finish | not done | | |

## Step 1 - Deploy
- Latest "Deploy game" run on main: 50603580993 (commit 4a2d764), conclusion success. The deploy jobs "Deploy game" runs on every push to main; the workflow needs no change.
- Earlier red runs (e.g. 50602998551): `actions/configure-pages` failed with "Get Pages site failed ... Not Found" = Pages was not yet enabled for the repo. Pages is now enabled (build_type workflow, source main), so the cause is gone. No workflow edit.
- Live URL reported by Pages and by the deployment: http://payranked.me/pulse-anchor/
- PROBLEM FOUND (not fixable inside the workflow): `https://buildwith-manish.github.io/pulse-anchor/` answers 301 -> `http://payranked.me/pulse-anchor/`, and that host answers 404 (served by Cloudflare, not by GitHub Pages). The cause is the account's user site `buildwith-manish.github.io`, which has the custom domain `payranked.me`; GitHub sends every project site of the account to that domain. The repo's own Pages setting has no cname. Per the brief, Pages settings are not touched.
  Human fix, pick one: (a) point payranked.me DNS / Cloudflare at GitHub Pages so `/pulse-anchor/` is served, or (b) remove the custom domain from the `buildwith-manish.github.io` repo, or (c) host the game under another domain.
- vite.config.js base path was not changed (the build is a single file, see tools/single-file.js).

## Assumptions
- Token: the owner pasted a classic PAT (scopes repo + workflow) in the chat. It was only given to commands through the GH_TOKEN environment variable of the shell, git uses `gh auth git-credential` (no token in any URL, file or commit). REVOKE IT when the task is done.
- `gh` was not installed: the release binary lives in /tmp/ghbin (outside the repo). The sandbox was not a git repo, so the repo was cloned to `pa/` next to the scaffold.

## Human must still check
(filled in step 5)
