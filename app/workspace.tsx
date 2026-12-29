import { useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Pencil,
  ShieldCheck,
  Users,
  AlertTriangle,
} from "lucide-react";
import {
  brief,
  programs,
  types,
  zones,
  totals,
  planError,
  check,
  type Campaign,
  type Row,
} from "../lib/domain";
import { money, date, Status } from "./dashboard";
import { Assistant } from "./assistant";
import { Asset } from "./asset";
type Run = (action: string, extra?: object) => Promise<void>;
const hints: Record<string, string> = {
  title: "Enter an event title of up to 120 characters.",
  audience: "Describe your audience in up to 120 characters.",
  date: "Choose a valid event date.",
  time: "Choose a start time.",
  goal: "Enter a whole number from 1 to 10,000,000.",
  budget: "Enter whole dollars from 0 to 10,000,000.",
};
export function BriefForm({
  c,
  run,
  cancel,
}: {
  c?: Campaign;
  run: Run;
  cancel: () => void;
}) {
  const target = useRef<HTMLFormElement>(null);
  const [errors, set] = useState<Record<string, string>>({});
  const labels = {
    title: "Event title",
    type: "Event type",
    program: "Academic program",
    date: "Event date",
    time: "Event time",
    zone: "Time zone",
    audience: "Target audience",
    goal: "Registration goal",
    budget: "Paid budget (USD)",
  };
  const options: Record<string, readonly string[]> = {
    type: types,
    program: programs,
    zone: zones,
  };
  const placeholder: Record<string, string> = {
    title: "Online MBA discovery session",
    audience: "Working professionals exploring an MBA",
    budget: "4000",
    goal: "120",
  };
  function field(k: keyof typeof labels) {
    const props = {
      name: k,
      defaultValue: c?.brief[k],
      required: true,
      "aria-invalid": !!errors[k],
      "aria-describedby": errors[k] ? k + "-error" : undefined,
    };
    return (
      <label key={k} className={k}>
        {labels[k]}
        {options[k] ? (
          <select {...props}>
            {options[k].map((o) => (
              <option key={o} value={o}>
                {o.replace("America/", "").replaceAll("_", " ")}
              </option>
            ))}
          </select>
        ) : (
          <input
            {...props}
            placeholder={placeholder[k]}
            type={
              ["goal", "budget"].includes(k)
                ? "number"
                : ["time", "date"].includes(k)
                  ? k
                  : "text"
            }
          />
        )}
        {errors[k] && <em id={k + "-error"}>{errors[k]}</em>}
      </label>
    );
  }
  return (
    <div className="brief">
      <h1>{c ? "Edit" : "New"} event brief</h1>
      <p>
        All fields are required. You can revise the draft before approving your
        plan.
      </p>
      {!c && <Assistant target={target} />}
      <form
        ref={target}
        noValidate
        onInput={(e) => {
          const key = (e.target as HTMLInputElement).name;
          set((old) => ({ ...old, [key]: "" }));
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const raw = Object.fromEntries(new FormData(e.currentTarget));
          const result = brief.safeParse({
            ...raw,
            goal: Number(raw.goal || NaN),
            budget: Number(raw.budget || NaN),
          });
          if (!result.success) {
            const messages = Object.fromEntries(
              result.error.issues.map((i) => [
                i.path[0],
                hints[String(i.path[0])] ?? "Choose an option.",
              ]),
            );
            set(messages);
            target.current
              ?.querySelector<HTMLElement>(
                '[name="' + Object.keys(messages)[0] + '"]',
              )
              ?.focus();
            return;
          }
          if (
            !c ||
            c.stage === "DRAFT" ||
            confirm(
              "Replace the brief and remove the plan, assets and approvals?",
            )
          )
            void run(c ? "edit brief" : "create", { brief: result.data });
        }}
      >
        <section>
          <h2>
            <CalendarDays />
            Event details
          </h2>
          <div className="fields">
            {field("title")}
            {field("type")}
            {field("program")}
            {field("date")}
            {field("time")}
            {field("zone")}
          </div>
          <hr />
          <h2>
            <Users />
            Audience & goals
          </h2>
          <div className="fields">
            {field("audience")}
            {field("goal")}
            {field("budget")}
          </div>
          {Object.values(errors).some(Boolean) && (
            <em role="alert">
              Correct the highlighted fields to save your draft.
            </em>
          )}
          <div className="actions">
            <button type="button" className="soft" onClick={cancel}>
              Cancel
            </button>
            <button>
              Save draft <ArrowRight />
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
export function Workspace({
  c,
  run,
  edit,
}: {
  c: Campaign;
  run: Run;
  edit: () => void;
}) {
  const { brief: b, stage, assets, launch } = c;
  const [editor, setEditor] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const planning = stage === "RECOMMENDATIONS_READY",
    ready = stage === "READY_TO_LAUNCH";
  const step = launch || ready ? 4 : assets.length ? 3 : c.plan.length ? 2 : 1;
  const summary = { ...totals(c.plan), ...(launch ?? {}) };
  const pending = assets.filter((a) => a.status !== "APPROVED");
  const approved = assets.length - pending.length;
  const jump = (name: string) => {
    const el = document.getElementById("asset-" + name);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "start" });
  };
  return (
    <>
      <div className="row heading">
        <h1>{b.title}</h1>
        <Status stage={stage} />
      </div>
      <div className="meta">
        <span>
          <CalendarDays />
          {date(b.date)} · {b.time}{" "}
          {b.zone.replace("America/", "").replaceAll("_", " ")}
        </span>
        <span>
          {b.type} · {b.program}
        </span>
        {!launch && (
          <button disabled={!!editor} className="link" onClick={edit}>
            <Pencil />
            Edit brief
          </button>
        )}
      </div>
      <ol className="steps">
        {["Brief", "Channel plan", "Asset review", "Launch"].map((s, i) => (
          <li
            key={s}
            aria-current={i + 1 === step && !launch ? "step" : undefined}
            className={i + 1 < step || launch ? "done" : ""}
          >
            <span>{i + 1 < step || launch ? <Check /> : i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      {!planning && (
        <section
          className={"overview " + (launch || ready ? "success" : "")}
          id="ready"
          tabIndex={-1}
        >
          <div className="row">
            <h2>
              {launch ? (
                <>
                  <CheckCircle2 />
                  Campaign launched
                </>
              ) : ready ? (
                <>
                  <ShieldCheck />
                  All assets approved
                </>
              ) : step === 1 ? (
                "Event brief"
              ) : step === 2 ? (
                "Plan approved"
              ) : (
                "Asset review"
              )}
            </h2>
            {!launch && step > 1 && (
              <button
                disabled={!!editor}
                className="link"
                onClick={() =>
                  confirm(
                    "Remove all assets and approvals to revise this plan?",
                  ) && run("revise plan")
                }
              >
                Revise plan
              </button>
            )}
          </div>
          {launch && (
            <p className="receipt">
              Simulation reference {launch.id}
              <br />
              {new Date(launch.createdAt).toLocaleString()} · No ads or emails
              were sent.
            </p>
          )}
          <div className="facts">
            <div>
              <small>Target audience</small>
              <strong>{b.audience}</strong>
            </div>
            <div>
              <small>{step === 1 ? "Paid budget" : "Allocated"}</small>
              <strong>{money(step === 1 ? b.budget : summary.budget)}</strong>
            </div>
            <div>
              <small>
                {step === 1 ? "Registration goal" : "Estimated / goal"}
              </small>
              <strong>
                {step === 1 ? b.goal : summary.estimate + " / " + b.goal}
              </strong>
            </div>
          </div>
          {step > 1 && (
            <p>{summary.chosen.map((r) => r.channel).join(" · ")}</p>
          )}
          {step === 1 && (
            <button onClick={() => run("recommend")}>
              Generate recommendations <ArrowRight />
            </button>
          )}
          {stage === "PLAN_APPROVED" && (
            <button onClick={() => run("generate")}>
              Generate assets <ArrowRight />
            </button>
          )}
          {ready && (
            <button
              disabled={!!editor}
              onClick={() => dialog.current?.showModal()}
            >
              Review launch <ArrowRight />
            </button>
          )}
        </section>
      )}
      {planning && <Plan c={c} run={run} />}
      {assets.length > 0 && (
        <div className="review">
          <section className="queue">
            <div className="row">
              <h3>{launch ? "Launched assets" : "Review checklist"}</h3>
              <small>
                {approved} / {assets.length} approved
              </small>
            </div>
            <progress
              aria-label="Assets approved"
              max={assets.length}
              value={approved}
            />
            {assets.map((a) => {
              const done = a.status === "APPROVED",
                blocked = check(a.name, a.content).length > 0,
                Icon = done ? CheckCircle2 : blocked ? AlertTriangle : Clock3;
              return (
                <button
                  key={a.name}
                  className={done ? "checked" : blocked ? "blocked" : ""}
                  onClick={() => jump(a.name)}
                >
                  <Icon />
                  {a.name}
                  <span className="sr-only">
                    {done
                      ? "Approved"
                      : blocked
                        ? "Needs changes"
                        : "Awaiting approval"}
                  </span>
                </button>
              );
            })}
            {editor ? (
              <p>Save or cancel your edit to continue.</p>
            ) : (
              pending.length > 0 && (
                <button className="next" onClick={() => jump(pending[0].name)}>
                  Next pending asset <ArrowRight />
                </button>
              )
            )}
          </section>
          <div className="copies">
            {assets.map((a) => (
              <Asset
                key={a.name}
                editor={editor}
                setEditor={setEditor}
                a={a}
                c={c}
                run={run}
              />
            ))}
          </div>
        </div>
      )}
      <dialog ref={dialog} aria-labelledby="launch-heading">
        <h2 id="launch-heading">Simulate launch?</h2>
        <h3>{b.title}</h3>
        <p>
          {assets.length} approved assets · {summary.chosen.length} channels
        </p>
        <ul>
          {assets.map((a) => (
            <li key={a.name}>
              <CheckCircle2 />
              {a.name}
            </li>
          ))}
        </ul>
        <div className="facts">
          <div>
            <small>Allocated budget</small>
            <strong>{money(summary.budget)}</strong>
          </div>
          <div>
            <small>Estimated registrations</small>
            <strong>{summary.estimate}</strong>
          </div>
        </div>
        <p>
          No ads or emails will be sent. The campaign will be locked after
          confirmation.
        </p>
        <div className="actions">
          <button className="soft" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button
            onClick={() => {
              dialog.current?.close();
              void run("launch", { confirm: true });
            }}
          >
            Confirm launch
          </button>
        </div>
      </dialog>
    </>
  );
}
const colors = [
  "#426db2",
  "#8854ac",
  "#007e76",
  "#ce6e22",
  "#465390",
  "#b53e67",
];
function Plan({ c, run }: { c: Campaign; run: Run }) {
  const [rows, set] = useState(c.plan);
  const plan = rows.map(({ channel, budget, selected }) => ({
    channel,
    budget,
    selected,
  }));
  const invalid = (n: number) => !Number.isInteger(n) || n < 0 || n > 10000000;
  const { chosen, budget, estimate } = totals(
      rows.map((r) => (invalid(r.budget) ? { ...r, budget: 0 } : r)),
    ),
    b = c.brief;
  const error = rows.some((r) => invalid(r.budget))
    ? "Enter whole dollars from 0 to 10,000,000."
    : planError(b, rows);
  function change(r: Row, patch: Partial<Row>) {
    set(rows.map((x) => (x === r ? { ...x, ...patch } : x)));
  }
  return (
    <>
      <section className="projection">
        <div>
          <small>Allocated budget</small>
          <h2>
            {money(budget)} <span>of {money(b.budget)}</span>
          </h2>
          <div className="distribution">
            {rows.map(
              (r, i) =>
                r.selected &&
                !invalid(r.budget) && (
                  <span
                    key={r.channel}
                    title={r.channel + " " + money(r.budget)}
                    style={{
                      background: colors[i],
                      width:
                        (r.budget / Math.max(budget, b.budget, 1)) * 100 + "%",
                    }}
                  />
                ),
            )}
          </div>
          <p>
            {money(Math.abs(b.budget - budget))}{" "}
            {budget > b.budget ? "over budget" : "remaining"}
          </p>
        </div>
        <div>
          <small>Estimated registrations</small>
          <h2>
            {estimate} <span>of {b.goal} goal</span>
            <b>{Math.round((estimate / b.goal) * 100)}%</b>
          </h2>
          <progress
            aria-label="Projected registrations"
            max={b.goal}
            value={estimate}
          />
          <p>
            {estimate === b.goal
              ? "Goal met"
              : Math.abs(b.goal - estimate) +
                (estimate > b.goal ? " above goal" : " short of goal")}
          </p>
        </div>
      </section>
      <div className="row">
        <h2>Channel mix</h2>
        <span>{chosen.length} of 6 selected</span>
      </div>
      <p>
        Estimates use illustrative costs per registration. Results are not
        guaranteed.
      </p>
      <div className="plans">
        {rows.map((r, i) => (
          <section key={r.channel} className={r.selected ? "" : "off"}>
            <label className="channel">
              <input
                type="checkbox"
                checked={r.selected}
                onChange={() => change(r, { selected: !r.selected })}
              />
              {r.channel}
              <i style={{ background: colors[i] }} />
            </label>
            <strong>{r.audience}</strong>
            <p>{r.reason}</p>
            <div className="metrics">
              <label>
                Budget ($)
                <input
                  aria-label={r.channel + " budget in dollars"}
                  aria-invalid={invalid(r.budget)}
                  type="number"
                  min="0"
                  value={Number.isNaN(r.budget) ? "" : r.budget}
                  onChange={(e) =>
                    change(r, { budget: e.target.valueAsNumber })
                  }
                />
              </label>
              <div>
                <small>Cost / reg.</small>
                <strong>{money(r.cost)}</strong>
              </div>
              <div>
                <small>Est. regs.</small>
                <strong>
                  {r.selected && !invalid(r.budget)
                    ? Math.floor(r.budget / r.cost)
                    : "–"}
                </strong>
              </div>
            </div>
          </section>
        ))}
      </div>
      <div className="bar">
        <div aria-live="polite">
          {error ? (
            <em>{error}</em>
          ) : (
            <strong>
              {money(budget)} · {estimate} est. registrations
            </strong>
          )}
        </div>
        <button
          className="soft"
          disabled={!!error}
          onClick={() => run("save plan", { plan })}
        >
          Save allocation
        </button>
        <button
          disabled={!!error}
          onClick={() =>
            confirm(
              "Approve " +
                chosen.length +
                " channels for " +
                money(budget) +
                "?",
            ) && run("approve plan", { plan })
          }
        >
          Approve plan <ArrowRight />
        </button>
      </div>
    </>
  );
}
