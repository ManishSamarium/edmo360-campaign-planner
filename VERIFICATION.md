# Local verification · 30 December 2026

Windows, Node 22.21, PostgreSQL 19 on loopback, Prisma 7.10.1 and production Next.js 16.5.3.

| Check | Result |
| --- | --- |
| Migration and user seed | Passed including both migrations on a separate local edmo_test database |
| Strict TypeScript, ESLint and production webpack build | Passed |
| Vitest | 69 passed across six files |
| Playwright Chromium | 6 passed across three files, including failed-save recovery at both widths |
| npm audit | Zero reported vulnerabilities after pinning transitive effect and mysql2 |
| Desktop and mobile | Reviewed 24 states per width in Chromium at 1366 and 390 pixels. Checked overflow, filter results, aligned widths, invalid-field focus and Escape dismissal of the launch dialog |
| Event brief and recommendations | Saved, reloaded, reopened, checked personalized allocations, budget caps and floor estimates |
| Asset review and launch | Generated six channel assets and two shared assets, approved individually, confirmed simulation, reloaded launch record |
| Server gates | Tested 401/403, spoofing, out-of-order actions, prohibited claims, approval revocation, absent confirmation, concurrent launch and audit writes |
| Optional generation | Tested local extraction and provider validation with simulated model responses |

The PostgreSQL adapter emitted a concurrent-query deprecation warning for a future pg major version. Next ignored a parent lockfile outside this repository. Neither failed verification. The rule-based compliance checks require human review. No external marketing operations occurred.

The latest run passed 75 tests. New coverage includes demo account restrictions, role assignment rejection, revoked sessions, stale writes, simultaneous edits, stored data drift, immutable audit records, saved allocations, consent dependencies, invalid request bodies and every template variation. Tests use an isolated local PostgreSQL database. The 25 earlier local test campaigns were removed after matching their saved IDs and briefs.

## Hosted verification

[Production app](https://edmo360-campaign-planner-ten.vercel.app) on Vercel Hobby and Neon Free PostgreSQL. Both migrations and the fictional seed completed. A fresh standard production build then passed a Chromium workflow over HTTPS with offline templates.

- Anonymous API access returned 401. The Advisor saw access denied and direct read and write requests returned 403. Marketing could sign in. The session cookie had Secure, HttpOnly and SameSite=Lax flags.
- A saved draft survived reload. The server blocked premature generation, excess spending and early launch. Six selected recommendations produced eight assets.
- The server rejected a 31-character Google headline, a guaranteed admission claim on the landing page and missing email consent. Regeneration restored compliant drafts.
- Eight individual approvals and explicit confirmation produced simulated launch 9cf177c5-9a82-4a19-9a74-7c9a30be62b4. The campaign had 25 audit entries. A second launch was rejected. Reload preserved the reference and logout restored 401. This QA launch was removed after verification. The original campaign retained its launch reference and 22 audit entries.
- [GitHub Actions](https://github.com/ManishSamarium/edmo360-campaign-planner/actions/runs/52598467443) passed the Docker Compose setup, build and test suites on the deployed application revision. Live Groq requests were intentionally disabled.