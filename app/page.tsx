"use client";
import { useEffect, useState } from "react";
import {
  GraduationCap,
  LayoutGrid,
  History,
  LogOut,
  ChevronRight,
  CheckCircle2,
  LoaderCircle,
  ArrowLeft,
  ShieldAlert,
  AlertCircle,
  X,
  Landmark,
} from "lucide-react";
import { Campus } from "./campus";
import { Dashboard, HistoryList } from "./dashboard";
import type { Campaign } from "../lib/domain";
import { BriefForm, Workspace } from "./workspace";
type Data = { email: string; campaigns: Campaign[] };
async function request(body?: unknown, auth = "") {
  const res = await fetch(
    "/api" + auth,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Planner": "1" },
          body: JSON.stringify(body),
        }
      : {},
  );
  return { status: res.status, data: await res.json() };
}
function Brand() {
  return (
    <strong className="brand">
      <GraduationCap size={30} /> EDMO <span>360</span>
    </strong>
  );
}
export default function Home() {
  const [data, set] = useState<Data>(),
    [view, go] = useState("home"),
    [status, code] = useState(0),
    [pending, wait] = useState(""),
    [error, fail] = useState(""),
    [notice, tell] = useState("");
  const [email, choose] = useState("marketing@example.edu");
  async function load() {
    const r = await request();
    code(r.status);
    set(r.status === 200 ? r.data : undefined);
  }
  useEffect(() => {
    let active = true;
    request()
      .then((r) => {
        if (active) {
          code(r.status);
          set(r.status === 200 ? r.data : undefined);
        }
      })
      .catch(() => {
        if (active) code(500);
      });
    return () => {
      active = false;
    };
  }, []);
  function nav(v: string) {
    go(v);
    fail("");
    tell("");
    window.scrollTo(0, 0);
  }
  const c = data?.campaigns.find((x) => x.id === view);
  async function run(action: string, extra: object = {}) {
    wait(action);
    fail("");
    tell("");
    try {
      const auth = ["login", "logout"].includes(action);
      const r = await request(
        auth
          ? extra
          : {
              action,
              ...(c ? { id: c.id, version: c.version } : {}),
              ...extra,
            },
        auth ? "?auth=" + action : "",
      );
      if (r.status !== 200) {
        if (!auth) {
          await load();
          if (r.status === 409 || r.status === 401 || r.status === 403)
            edit(false);
        }
        fail(r.data.error || "The request failed. Try again.");
        return;
      }
      if (auth) {
        nav("home");
        await load();
        return;
      }
      if (data)
        set({
          ...data,
          campaigns: [
            r.data,
            ...data.campaigns.filter((x) => x.id !== r.data.id),
          ],
        });
      if (action === "edit brief") edit(false);
      if (
        [
          "create",
          "edit brief",
          "recommend",
          "approve plan",
          "generate",
          "launch",
          "revise plan",
        ].includes(action)
      )
        nav(r.data.id);
      const updated: Campaign = r.data;
      const name = "name" in extra ? String(extra.name) : "";
      if (["approve", "edit", "regenerate"].includes(action)) {
        const target =
          action === "approve"
            ? updated.assets.find((a) => a.status !== "APPROVED")?.name
            : name;
        requestAnimationFrame(() => {
          const el = document.getElementById(
            target ? "asset-" + target : "ready",
          );
          el?.focus({ preventScroll: true });
          el?.scrollIntoView({ block: "start" });
        });
      }
      const feedback: Record<string, string> = {
        approve: name + " approved",
        edit: "Changes saved for review",
        regenerate: "New draft ready",
        "save plan": "Allocation saved",
        create: "Draft saved",
        "edit brief": "Brief updated",
      };
      tell(feedback[action] ?? "");
    } catch {
      fail("Connection interrupted. Refresh before retrying.");
    } finally {
      wait("");
    }
  }
  const [editing, edit] = useState(false);
  const busy = !!pending;
  const loading: Record<string, string> = {
    login: "Signing in",
    logout: "Signing out",
    recommend: "Preparing recommendations",
    generate: "Generating assets",
    regenerate: "Regenerating copy",
    approve: "Checking and approving",
    launch: "Recording launch",
  };
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => tell(""), 2500);
    return () => clearTimeout(id);
  }, [notice]);
  const message = (
    <div className="alerts" aria-live="polite">
      {error ? (
        <div role="alert">
          <AlertCircle />
          <span>{error}</span>
          <button aria-label="Dismiss error" onClick={() => fail("")}>
            <X />
          </button>
        </div>
      ) : busy ? (
        <div>
          <LoaderCircle className="spin" />
          {loading[pending] ?? "Saving changes"}…
        </div>
      ) : notice ? (
        <div>
          <CheckCircle2 />
          {notice}
        </div>
      ) : null}
    </div>
  );
  if (!data)
    return (
      <main className="entry">
        <Campus />
        <section className="login">
          <Brand />
          <div className="school">
            <Landmark />
            Connected University
          </div>
          {status === 401 ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run("login", {
                  email,
                  password: new FormData(e.currentTarget).get("password"),
                });
              }}
            >
              <h1>Campaign planner</h1>
              <p>Sign in with a demo account to continue.</p>
              <label>
                University account
                <select
                  autoComplete="username"
                  value={email}
                  onChange={(e) => {
                    choose(e.target.value);
                    fail("");
                  }}
                >
                  <option>marketing@example.edu</option>
                  <option>advisor@example.edu</option>
                </select>
              </label>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  aria-invalid={!!error}
                  onChange={() => fail("")}
                />
              </label>
              <button disabled={busy}>
                Sign in <ChevronRight />
              </button>
            </form>
          ) : status === 403 ? (
            <>
              <ShieldAlert className="denied" />
              <h1>Access denied</h1>
              <p>
                Only Marketing can open the campaign planner. Switch to a
                Marketing account to continue.
              </p>
              <button disabled={busy} onClick={() => run("logout")}>
                Switch account
              </button>
            </>
          ) : status ? (
            <>
              <h1>Unable to connect</h1>
              <p>Check your connection and try again.</p>
              <button onClick={() => location.reload()}>
                Retry connection
              </button>
            </>
          ) : (
            <div className="loading" role="status">
              <LoaderCircle className="spin" />
              Loading workspace…
            </div>
          )}
          {message}
        </section>
      </main>
    );
  return (
    <div className="shell">
      <aside inert={busy}>
        <Brand />
        <div className="school">
          <Landmark />
          Connected University
        </div>
        <nav aria-label="Workspace">
          {(
            [
              ["home", "Campaigns", LayoutGrid],
              ["history", "Audit history", History],
            ] as const
          ).map(([id, title, Icon]) => (
            <button
              key={id}
              aria-current={
                (view === "history") === (id === "history") ? "page" : undefined
              }
              onClick={() => {
                edit(false);
                nav(id);
              }}
            >
              <Icon />
              {title}
            </button>
          ))}
        </nav>
        <footer>
          <div className="user">
            <span>M</span>
            <div>
              Marketing<small>{data.email}</small>
            </div>
          </div>
          <button
            onClick={() => {
              edit(false);
              void run("logout");
            }}
          >
            <LogOut />
            Sign out
          </button>
        </footer>
      </aside>
      <main className="desk">
        <header>
          {c || view === "new" ? (
            <button
              className="link"
              disabled={busy}
              onClick={() => {
                edit(false);
                nav("home");
              }}
            >
              <ArrowLeft />
              All campaigns
            </button>
          ) : (
            <span>
              Marketing <ChevronRight /> Campaign planner
            </span>
          )}
          <b className="simulation" title="No real ads or emails will be sent">
            Simulation
          </b>
        </header>
        {message}
        <fieldset disabled={busy} aria-busy={busy}>
          {view === "history" ? (
            <>
              <h1>Audit history</h1>
              <p>Campaign decisions and changes, newest first.</p>
              <HistoryList campaigns={data.campaigns} />
            </>
          ) : view === "new" || (c && editing) ? (
            <BriefForm
              key={c?.version}
              c={c}
              run={run}
              cancel={() => {
                edit(false);
                nav(c?.id ?? "home");
              }}
            />
          ) : c ? (
            <>
              <Workspace
                key={c.id + c.version}
                c={c}
                run={run}
                edit={() => {
                  nav(c.id);
                  edit(true);
                }}
              />
              <details className="history">
                <summary>Activity history ({c.logs.length})</summary>
                <HistoryList campaigns={[c]} />
              </details>
            </>
          ) : (
            <Dashboard all={data.campaigns} nav={nav} />
          )}
        </fieldset>
      </main>
    </div>
  );
}
