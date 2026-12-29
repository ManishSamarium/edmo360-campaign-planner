# Local verification · 30 December 2026

Windows, Node 22.21, PostgreSQL 19 on loopback, Prisma 7.10.1 and production Next.js 16.5.3.

| Check | Result |
| --- | --- |
| Migration and user seed | Passed including both migrations on a separate local edmo_test database |
| Strict TypeScript, ESLint and production webpack build | Passed |
| Vitest | 65 passed across six files |
| Playwright Chromium | 6 passed across three files, including failed-save recovery at both widths |
| npm audit | Zero reported vulnerabilities after pinning transitive effect and mysql2 |
| Desktop and mobile | Reviewed 24 states per width in Chromium at 1366 and 390 pixels. Checked overflow, filter results, aligned widths, invalid-field focus and Escape dismissal of the launch dialog |
| Event brief and recommendations | Saved, reloaded, reopened, checked personalized allocations, budget caps and floor estimates |
| Asset review and launch | Generated six channel assets and two shared assets, approved individually, confirmed simulation, reloaded launch record |
| Server gates | Tested 401/403, spoofing, out-of-order actions, prohibited claims, approval revocation, absent confirmation, concurrent launch and audit writes |
| Optional generation | Tested local extraction and provider validation with simulated model responses |

The PostgreSQL adapter emitted a concurrent-query deprecation warning for a future pg major version. Next ignored a parent lockfile outside this repository. Neither failed verification. The rule-based compliance checks require human review. No external marketing operations occurred.

The latest run passed 71 tests. New coverage includes revoked sessions, stale writes, simultaneous edits, stored data drift, immutable audit records, saved allocations, consent dependencies, invalid request bodies and every template variation. Tests use an isolated local PostgreSQL database. Earlier test runs created fictional records in the original local database.

Pending independent verification of Docker Compose, hosted CI, live Groq and Neon/Vercel. No public deployment has been verified.