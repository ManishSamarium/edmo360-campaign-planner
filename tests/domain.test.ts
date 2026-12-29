import { it, expect } from "vitest";
import { check, brief, channels, totals, form } from "../lib/domain";
import { generator, generate } from "../lib/generator";
export const b = brief.parse({
  title: "Winter preview",
  type: "Webinar",
  program: "Online MBA",
  audience: "Graduates",
  date: "2031-01-14",
  time: "12:00",
  zone: "UTC",
  goal: 100,
  budget: 4000,
});
it.each([
  { budget: -1 },
  { date: "2030-02-30" },
  { time: "25:00" },
  { title: " " },
  { goal: 0 },
  { goal: 1.2 },
])("rejects invalid brief %j", (patch) =>
  expect(brief.safeParse({ ...b, ...patch }).success).toBe(false),
);
it("adapts recommendations", () => {
  const other = generator.generateRecommendations({
    ...b,
    program: "Data Science",
  });
  expect(other[1].budget).toBeLessThan(
    generator.generateRecommendations(b)[1].budget,
  );
  expect(other[0].reason).toContain("Data Science");
});
it("floors per channel and excludes unselected", () => {
  const rows = generator.generateRecommendations(b);
  expect(
    totals(
      rows.map((r, i) => ({
        ...r,
        budget: i === 2 ? 0 : r.cost * 2 - 1,
        selected: i < 3,
      })),
    ).estimate,
  ).toBe(2);
});
const google = (
  Headline: string,
  Description = "Learn about admission requirements.",
) => check(channels[2], { Headline, Description, CTA: "Join" });
it("allows 30 and 90", () =>
  expect(google("a".repeat(30), "b".repeat(90))).toEqual([]));
it("blocks 31", () => expect(google("a".repeat(31))).toHaveLength(1));
it("blocks 91", () => expect(google("a", "b".repeat(91))).toHaveLength(1));
it("allows admission information", () => expect(google("Welcome")).toEqual([]));
it.each([
  "Guaranteed admission",
  "Guaranteed--ACCEPTANCE",
  "100% admission assured",
  "guaranteed job placement",
  "Guaranteed salary",
  "Guaranteed career success",
  "Admission is guaranteed",
])("blocks %s", (claim) => expect(google("Welcome", claim)).toHaveLength(1));
it("requires explicit consent", () =>
  expect(check(form, { ...generate(b, form), Consent: "" })).toHaveLength(1));
