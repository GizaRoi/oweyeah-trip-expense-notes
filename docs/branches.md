# Branches

| Branch | What it is | Branch from | Merges into |
|---|---|---|---|
| `main` | Production. What's live. | | |
| `dev` | Staging. Work collects and gets tested on its Vercel preview. | `main` (once) | `main`, as a release |
| `feat/<what-it-does>` | A new feature (`feat/parser-and-settle`) | `dev` | `dev` |
| `fix/<what-it-fixes>` | A bug in something not yet in production | `dev` (or the `feat/` branch it fixes) | `dev` (or that `feat/` branch). **Never `main`.** |
| `hotfix/<what-it-fixes>` | An urgent bug in production | `main` | `main` **only** |
| `refactor/<what>` | Code change with no change in behavior | `dev` | `dev` |
| `chore/<what>` | Tooling, dependencies, config | `dev` | `dev` |
| `docs/<what>` | Documentation only | `dev` | `dev` |

## Rules

- Nothing is committed straight to `main` or `dev`; work happens on a prefixed branch.
- Only `dev` (a release) and `hotfix/` branches merge into `main`.
- After a hotfix lands, merge `main` back into `dev` so the fix isn't lost on the next release. (`main` merges into `dev`; the `hotfix/` branch itself never does.)
- Names are lowercase with hyphens, short and descriptive: `feat/share-to-gc`, `fix/rounding-under-1-peso`.
- Delete a branch once it's merged.
- Only `main` and `dev` deploy on Vercel (`vercel.json`, `git.deploymentEnabled`): the free plan caps deployments per day, so other branches get no preview. Test on `dev`.
