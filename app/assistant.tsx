import { useState, type RefObject } from "react";
import { extract } from "../lib/assistant";
export function Assistant({
  target,
}: {
  target: RefObject<HTMLFormElement | null>;
}) {
  const [message, set] = useState(""),
    [known, remember] = useState<string[]>([]),
    [reply, say] = useState("");
  return (
    <details className="assistant">
      <summary>Plan from a message</summary>
      <section>
        <p>
          Try &ldquo;Plan a webinar for the Online MBA on January 14 with a
          $4,000 budget.&rdquo; Add 14:00 UTC, 100 registrations or audience:
          graduates.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const values = extract(message);
            const keys = new Set([...known, ...Object.keys(values)]);
            remember([...keys]);
            for (const [k, v] of Object.entries(values)) {
              const input = target.current?.elements.namedItem(k);
              if (
                input instanceof HTMLInputElement ||
                input instanceof HTMLSelectElement
              ) {
                input.value = v;
                input.dispatchEvent(new Event("input", { bubbles: true }));
              }
            }
            const missing = [
              "title",
              "type",
              "program",
              "date",
              "time",
              "zone",
              "goal",
              "budget",
              "audience",
            ].filter((k) => !keys.has(k));
            say(
              (Object.keys(values).length
                ? "Updated " + Object.keys(values).join(", ") + ". "
                : "") +
                (missing.length
                  ? "Can you provide " + missing.join(", ") + "? "
                  : "") +
                "Check the brief below, then save to compare channels. Draft generation follows plan approval.",
            );
            set("");
          }}
        >
          <label>
            Event message
            <textarea
              rows={2}
              required
              value={message}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <button>Fill brief</button>
        </form>
        <p aria-live="polite">{reply}</p>
      </section>
    </details>
  );
}
