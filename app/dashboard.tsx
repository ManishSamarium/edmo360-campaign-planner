import { useState } from "react";
import {
  LayoutGrid,
  Radio,
  ShieldCheck,
  Clock3,
  Plus,
  Search,
  ChevronRight,
  CalendarDays,
  ClipboardList,
  CheckCircle2,
  AlertCircle,
  History,
} from "lucide-react";
import type { Campaign } from "../lib/domain";
export const money = (n: number) => "$" + n.toLocaleString("en-US");
export const date = (s: string) =>
  new Date(s + "T12:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const stages: Record<string, string> = {
  DRAFT: "Draft",
  RECOMMENDATIONS_READY: "Plan review",
  PLAN_APPROVED: "Plan approved",
  ASSETS_IN_REVIEW: "Asset review",
  READY_TO_LAUNCH: "Ready to launch",
  LAUNCHED: "Launched",
};
export function Status({ stage }: { stage: string }) {
  return <b className={"badge " + stage}>{stages[stage]}</b>;
}
export function Dashboard({
  all,
  nav,
}: {
  all: Campaign[];
  nav: (view: string) => void;
}) {
  const [query, search] = useState(""),
    [stage, filter] = useState("");
  const shown = all.filter(
    (c) =>
      (!stage || stage === c.stage) &&
      [c.brief.title, c.brief.program, c.brief.type]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <div className="row title">
        <h1>Campaigns</h1>
        <button onClick={() => nav("new")}>
          <Plus />
          New campaign
        </button>
      </div>
      <div className="stats">
        {(
          [
            ["All campaigns", "", LayoutGrid],
            ["Asset review", "ASSETS_IN_REVIEW", Clock3],
            ["Ready to launch", "READY_TO_LAUNCH", ShieldCheck],
            ["Launched", "LAUNCHED", Radio],
          ] as const
        ).map(([s, id, Icon]) => (
          <button
            aria-pressed={id === stage}
            key={s}
            onClick={() => filter(stage === id ? "" : id)}
          >
            <span>
              <Icon />
              {s}
            </span>
            <strong>
              {id ? all.filter((c) => c.stage === id).length : all.length}
            </strong>
          </button>
        ))}
      </div>
      <section className="campaignList">
        <div className="row tools">
          <h2>Event plans</h2>
          <div className="filters">
            <label className="search">
              <Search />
              <input
                type="search"
                aria-label="Search campaigns"
                placeholder="Search campaigns"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <select
              aria-label="Filter by status"
              value={stage}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">All statuses</option>
              {Object.entries(stages).map(([id, s]) => (
                <option value={id} key={id}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="columns">
          <span>Event & program</span>
          <span>Event date</span>
          <span>Budget</span>
          <span>Status</span>
        </div>
        {shown.map((c) => (
          <button className="item" key={c.id} onClick={() => nav(c.id)}>
            <span className="event">
              <strong>{c.brief.title}</strong>
              <small>
                {c.brief.program} · {c.brief.type}
              </small>
            </span>
            <span>
              <CalendarDays />
              {date(c.brief.date)}
            </span>
            <span>{money(c.brief.budget)}</span>
            <Status stage={c.stage} />
            <ChevronRight />
          </button>
        ))}
        {!shown.length && (
          <div className="empty">
            <ClipboardList />
            <h2>{all.length ? "No matching campaigns" : "No campaigns yet"}</h2>
            {all.length ? (
              <button
                className="soft"
                onClick={() => {
                  filter("");
                  search("");
                }}
              >
                Clear filters
              </button>
            ) : (
              <p>Create your first campaign to compare six channels.</p>
            )}
          </div>
        )}
      </section>
    </>
  );
}
const verbs: Record<string, string> = {
  "approve plan": "Approved plan",
  approve: "Approved",
  create: "Created draft",
  recommend: "Generated recommendations",
  generate: "Generated assets",
  launch: "Simulated launch",
  edit: "Edited",
  regenerate: "Regenerated",
  "save plan": "Saved allocation",
  "edit brief": "Updated brief",
  "revise plan": "Reopened plan",
};
export function HistoryList({ campaigns }: { campaigns: Campaign[] }) {
  const [limit, show] = useState(30);
  const logs = campaigns
    .flatMap((c) => c.logs.map((l) => ({ ...l, title: c.brief.title })))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <section className="timeline">
      <ol>
        {!logs.length && <li>No activity yet</li>}
        {logs.slice(0, limit).map((l) => {
          const Icon = l.action.startsWith("Rejected")
            ? AlertCircle
            : l.action.startsWith("approve")
              ? CheckCircle2
              : History;
          return (
            <li key={l.id}>
              <Icon />
              <div>
                <strong>
                  {verbs[l.action] ?? l.action}
                  {l.target !== "Campaign" ? " · " + l.target : ""}
                </strong>
                {campaigns.length > 1 && <p>{l.title}</p>}
                <small>
                  {l.email} · {l.detail}
                </small>
              </div>
              <time dateTime={l.createdAt}>
                {new Date(l.createdAt).toLocaleString("en-US", {
                  dateStyle: "medium",
                  timeStyle: "medium",
                })}
              </time>
            </li>
          );
        })}
      </ol>
      {logs.length > limit && (
        <button className="soft" onClick={() => show(limit + 30)}>
          Show older activity
        </button>
      )}
    </section>
  );
}
