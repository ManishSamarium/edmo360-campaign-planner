import { it, expect } from "vitest";
import {
  brief,
  programs,
  types,
  check,
  channels,
  form,
  landing,
  prohibited,
} from "../lib/domain";
import { generate } from "../lib/generator";
it.each([...channels, landing, form])(
  "validates both offline variations of %s across event and program combinations",
  (name) => {
    for (const program of programs)
      for (const type of types) {
        const b = brief.parse({
          type,
          program,
          title: "Explore your options",
          audience: "Working adults",
          goal: 50,
          budget: 0,
          date: "2031-04-22",
          time: "10:00",
          zone: "UTC",
        });
        const original = generate(b, name);
        expect(generate(b, name, 1)).not.toEqual(original);
        for (const copy of [original, generate(b, name, 1)]) {
          expect(check(name, copy)).toEqual([]);
          for (const k of Object.keys(copy))
            expect(
              check(name, { ...copy, [k]: "Guaranteed career success" }),
            ).toContain("Remove promises of admission or outcomes");
        }
      }
  },
);
it.each(["You will graduate", "You'll succeed"])(
  "blocks the direct promise %s",
  (claim) => expect(prohibited(claim)).toBe(true),
);
it("rejects malformed stored creative without throwing", () =>
  expect(check(landing, { Headline: "Welcome", unrecognized: "x" })).toContain(
    "Unexpected asset structure",
  ));
it("allows informational language", () =>
  expect(
    prohibited("Learn about admission requirements and career paths."),
  ).toBe(false));
