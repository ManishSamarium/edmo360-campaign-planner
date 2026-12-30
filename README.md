# EDMO 360 Campaign Planner

Connected University’s marketing team can turn an event brief into a funded channel plan, review channel copy, a landing page and a registration form, then record a simulated launch. No ad accounts, mailing lists or student data are involved.

[Dashboard](docs/dashboard.png) | [Asset review](docs/review.png) | [Desktop plan](docs/plan.png) | [Mobile plan](docs/mobile.png)

## [Open the live application](https://edmo360-campaign-planner-ten.vercel.app)

| Demo account | Demo password | Expected access |
| --- | --- | --- |
| marketing@example.edu | Preview-Marketing-360 | Full planner |
| advisor@example.edu | Preview-Advisor-360 | Access denied |

Only these two email and role pairs can sign in. There is no public registration or role assignment. Choose the Marketing account to try the complete workflow or the Advisor account to check access denial. These credentials are public for this shared assignment demo. Use fictional data only. Other reviewers can see changes. Launches are simulated and never send emails or publish advertisements.

## Run locally

Use Node 22.21+, npm and Docker Compose. Run from the project root in PowerShell.

```powershell
npm ci
npm run env:local
docker compose up -d --wait
npm run setup
npm run dev
```

Open http://localhost:3000. The second command generates a private local password and fills DATABASE_URL and POSTGRES_PASSWORD in .env. It refuses to overwrite an existing file. Keep that file for the lifetime of your local database. Without Docker, replace step three with `node local.mjs` in another terminal and run `node prisma/local-db.mjs` once before setup. This launches PostgreSQL on loopback port 55432 with data in .pg. Only run one database option at a time. The embedded binary is a development convenience. Use managed PostgreSQL for hosting.

For any private installation, set unique MARKETING_PASSWORD and ADVISOR_PASSWORD values before running setup. Setup generates Prisma Client, applies migrations and upserts bcrypt hashes. DATABASE_URL is the PostgreSQL connection string. Keep .env private. Optional GROQ_API_KEY and GROQ_MODEL enable server-side generation together.

## Five-minute review

1. Sign in as Marketing. Choose New campaign and expand Plan from a message. Try “Plan a webinar for the Online MBA on January 14 with a $4,000 budget.” Check the suggested year, enter time, zone, audience and goal, then save. Reload and reopen the draft.
2. Generate recommendations. Toggle LinkedIn and change the Google budget. Try exceeding the cap before approving a valid mix.
3. Generate assets. Edit a Google headline to 31 characters and save. Try removing consent from the form. Regenerate to restore compliant drafts.
4. Approve every asset. Save an edit to an approved asset and observe the renewed review requirement. Approve again, review the summary and confirm launch.
5. Check the launch reference and audit timeline. Sign out, then sign in as Advisor to see access denial.

## Architecture

```mermaid
flowchart LR
  UI[React and Tailwind] --> API[Next App Router /api]
  UI --> Rules[Zod and compliance]
  API --> Auth[Session and role check]
  Auth --> Workflow[Campaign commands]
  Workflow --> Rules
  Workflow --> Text[Template or Groq adapter]
  Workflow --> Prisma[Prisma transaction]
  Prisma --> DB[(PostgreSQL)]
```

Strict TypeScript, React, Lucide and Tailwind keep one application deployable. Native controls and the modal dialog provide keyboard behavior. The browser renders plain text. GET /api loads the shared Marketing workspace. POST /api accepts a strict action-specific payload. Login and logout use POST /api?auth=login and POST /api?auth=logout. JSON requests require X-Planner and a matching Origin when present. There is no cross-origin allowlist. Eight-hour HttpOnly SameSite=Lax cookies carry random session tokens, Secure in production. The database stores their SHA-256 digests. Session lookup reads the current user role. Missing sessions receive 401 and advisors receive 403.

### Records and transitions

User has many Sessions and AuditLogs. Campaign stores a validated JSON brief, stage and version. Each campaign has six Recommendation rows after planning, one Asset per selected channel plus two shared assets after generation, many AuditLogs and at most one Launch. Composite keys prevent duplicate channels and asset names. JSON accommodates differing creative fields. Launch captures server time, reference, budget and estimate. The frozen campaign retains the approved content. Audit rows preserve actor, role, target, action, time and details. The application only appends logs. A PostgreSQL trigger also rejects update, delete and truncate operations. Schema administrators retain control of that trigger.

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> RECOMMENDATIONS_READY : recommend
  RECOMMENDATIONS_READY --> PLAN_APPROVED : approve plan
  PLAN_APPROVED --> ASSETS_IN_REVIEW : generate
  ASSETS_IN_REVIEW --> READY_TO_LAUNCH : approve last asset
  READY_TO_LAUNCH --> ASSETS_IN_REVIEW : edit or regenerate
  READY_TO_LAUNCH --> LAUNCHED : confirm and recheck
```

Saving a changed brief resets all downstream work. Revising an approved plan removes assets and returns to selection. Asset edits and regeneration return that asset to DRAFT. Only explicit approval sets APPROVED. Each write locks the existing campaign row before loading relations, compares the submitted version and rejects LAUNCHED. Changes to the embedded form also revoke landing page approval. Save allocation persists the current mix before approval. This serializes competing writes. Business-rule rejections preserve the version and append a rejection entry. Stale writes fail with 409. The unique launch constraint adds a second guard. A launch requires confirm=true and fresh checks on all required assets.

### Projection and review assumptions

| Channel | Illustrative USD per registration | Field limits in UTF-16 units |
| --- | ---: | --- |
| Meta Ads | 26 | Headline 40, primary 125 |
| LinkedIn Ads | 58 | Headline 70, primary 150 |
| Google Search Ads | 34 | Headline 30, description 90 |
| Retargeting | 18 | Headline 50, description 110 |
| Organic Social | 12 | Headline 80, caption 280 |
| Email Marketing | 8 | Subject 70, body 500 |

Whole USD only. Default paid shares in table order are 35/15/40/10 percent, or 20/40/30/10 for the MBA or working audiences. Organic and email start at zero. Optional spend there represents production costs and counts against the same cap. Each selected row contributes floor(budget / cost). Rounding may leave dollars unallocated. These are illustrative estimates with no promised results.

All CTAs allow 40 characters. See lib/domain.ts for landing and form limits. The shared detector normalizes case and punctuation and looks for nearby promises and outcome language across fields. Consent requires the canonical opt-in text and renders unchecked. These prototype checks can miss paraphrases or flag legitimate language. Human compliance review remains essential.

### Generation

TemplateGenerator produces two deterministic variations offline. LLMGenerator extends it with structured rationales, CTAs, benefits and an optional question. Only fixed program, type and channel values go to Groq. Free text and account data stay local. Requests run before the write transaction with a four-second timeout. Invalid responses fall back to templates. Approval checks apply to both. The local message helper recognizes supported names, English month/day dates, dollar amounts, 24-hour time, zones, “120 registrations” and “audience: graduates”. It fills the existing form. Users continue through the same recommendation and generation buttons. It cannot approve or launch.

## Verification

The npm test and e2e commands create and migrate a separate local edmo_test database using the Compose or embedded local credentials. The local PostgreSQL role needs database creation permission on first run. Override TEST_DATABASE_URL for different localhost credentials and keep the database name edmo_test. The wrappers use dedicated fictional passwords and disable live generation. Run the suites sequentially. Reseeding revokes prior sessions.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run e2e
npm audit
```

Playwright starts the production server on port 3181. The CI workflow provisions PostgreSQL and runs the same core checks. See [verification notes](VERIFICATION.md).

## Vercel and Neon

The [live demo](https://edmo360-campaign-planner-ten.vercel.app) runs the Next.js frontend and API together on Vercel Hobby with Node.js 22. Neon Free PostgreSQL persists campaigns, sessions, approvals and audit history. The demo uses TemplateGenerator without a paid AI service.

1. Create a Vercel Next.js project with Node.js 22, npm ci and npm run build. Connect a dedicated Neon database to production. Keep preview data separate.
2. Use the direct TLS URL as DATABASE_URL for the initial npm run setup with the two demo passwords supplied through the environment. On Vercel, the Neon integration provides DATABASE_URL_UNPOOLED for that step. Reseeding revokes existing sessions.
3. Use the pooled DATABASE_URL at runtime. Seed passwords are unnecessary at runtime. For later schema changes run npx prisma migrate deploy against the direct connection before deploying.
4. This release used the Vercel CLI from a clean export of main. GitHub pushes run CI. For subsequent releases run vercel deploy --prod from the linked project or connect the repository in Vercel for automatic deployments.

## Scope and next steps

Saved drafts require complete valid briefs. Calendar validation permits past dates and does not resolve daylight-saving gaps. Unsaved allocations and edits live in the browser. The single-institution dashboard loads all campaigns and logs together. Before wider use add pagination, sign-in throttling, session cleanup, institutional SSO and independent review policies. Keep the simulation isolated from live marketing accounts.

## AI disclosure

OpenAI Codex read the assignment, designed the workflow, wrote application code, migrations, tests and documentation, and ran local and hosted verification. The optional runtime provider is separate from this development assistance. Review the transaction in lib/workflow.ts and the API tests before presenting the design.
See the [verification report](VERIFICATION.md) for coverage and remaining limitations.
