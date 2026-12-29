import {
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Pencil,
  RefreshCw,
  Check,
} from "lucide-react";
import { useState } from "react";
import {
  fields,
  check,
  form,
  landing,
  consent,
  type Campaign,
  type Creative,
  type Copy,
} from "../lib/domain";
function PreviewForm({ content }: { content: Copy }) {
  return (
    <div className="registration">
      <strong>{content.Heading}</strong>
      {[
        "First name",
        "Last name",
        "Email address",
        content["Optional question"] + " (optional)",
      ].map((s) => (
        <label key={s}>
          {s}
          <input disabled />
        </label>
      ))}
      {content.Consent && (
        <label>
          <input type="checkbox" disabled checked={false} />
          {content.Consent}
        </label>
      )}
      <button disabled>{content.CTA}</button>
    </div>
  );
}
export function Asset({
  editor,
  setEditor,
  a,
  c,
  run,
}: {
  editor: string;
  setEditor: (name: string) => void;
  a: Creative;
  c: Campaign;
  run: (s: string, o: object) => Promise<void>;
}) {
  const editing = editor === a.name,
    [copy, change] = useState(a.content);
  const { name } = a,
    errors = check(name, copy);
  const registration = c.assets.find((x) => x.name === form);
  const approved = a.status === "APPROVED";
  return (
    <section className="asset" id={"asset-" + name} tabIndex={-1}>
      <div className="row">
        <h2>{name}</h2>
        <b
          className={
            "badge " +
            (editing
              ? "DRAFT"
              : approved
                ? "READY_TO_LAUNCH"
                : errors.length
                  ? "blocked"
                  : "ASSETS_IN_REVIEW")
          }
        >
          {editing
            ? "Unsaved changes"
            : approved
              ? "Approved"
              : errors.length
                ? "Needs changes"
                : "Draft"}
        </b>
      </div>
      {editing && (
        <>
          {Object.entries(fields(name)).map(([k, n]) => (
            <label key={k} className="counter">
              {k === "CTA" ? "Call to action" : k}
              <small>
                {copy[k]?.length ?? 0} / {n}
              </small>
              <textarea
                aria-invalid={!copy[k]?.trim() || copy[k].length > n}
                rows={n > 150 ? 3 : 2}
                value={copy[k]}
                onChange={(e) => change({ ...copy, [k]: e.target.value })}
              />
            </label>
          ))}
          {name === form && (
            <label>
              <input
                type="checkbox"
                checked={copy.Consent === consent}
                onChange={(e) =>
                  change({ ...copy, Consent: e.target.checked ? consent : "" })
                }
              />
              Include unchecked consent field
            </label>
          )}
        </>
      )}
      <div className="preview">
        <small>PREVIEW</small>
        {name === form ? (
          <PreviewForm content={copy} />
        ) : (
          <>
            <h3>{copy.Headline || copy.Subject}</h3>
            {Object.keys(fields(name))
              .filter((k) => !["Headline", "Subject", "CTA"].includes(k))
              .map((k) => (
                <p key={k}>{copy[k]}</p>
              ))}
            <strong className="cta">
              {copy.CTA} <ArrowRight />
            </strong>
            {name === landing && registration && (
              <details>
                <summary>Registration form preview</summary>
                <PreviewForm content={registration.content} />
              </details>
            )}
          </>
        )}
      </div>
      {errors.length ? (
        <div role="alert">
          {errors.map((e) => (
            <em key={e}>
              <AlertTriangle />
              {e}
            </em>
          ))}
        </div>
      ) : (
        <p className="passed">
          <CheckCircle2 /> Compliance checks passed
        </p>
      )}
      {!c.launch && (
        <div className="assetActions">
          {editing ? (
            <>
              <button
                className="soft"
                onClick={() => {
                  setEditor("");
                  change(a.content);
                }}
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (
                    (name !== form && !approved) ||
                    confirm(
                      name === form
                        ? "Save and revoke form and landing page approvals?"
                        : "Save and revoke this approval?",
                    )
                  ) {
                    await run("edit", { name, content: copy });
                  }
                }}
              >
                Save changes
              </button>
            </>
          ) : (
            <>
              <button
                disabled={!!editor}
                className="soft"
                onClick={() => {
                  setEditor(name);
                  requestAnimationFrame(() =>
                    document
                      .getElementById("asset-" + name)
                      ?.querySelector("textarea")
                      ?.focus(),
                  );
                }}
              >
                <Pencil />
                Edit
              </button>
              <button
                disabled={!!editor}
                className="soft"
                onClick={() =>
                  confirm(
                    name === form
                      ? "Replace the form and revoke form and landing page approvals?"
                      : "Replace this copy and revoke any approval?",
                  ) && run("regenerate", { name })
                }
              >
                <RefreshCw />
                Regenerate
              </button>
              {!approved && (
                <button
                  disabled={!!editor || !!errors.length}
                  onClick={() => run("approve", { name })}
                >
                  <Check />
                  Approve asset
                </button>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
