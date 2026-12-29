import { it, expect } from "vitest";
import { extract } from "../lib/assistant";
it("extracts a brief and rolls January into the next year", () =>
  expect(
    extract(
      "Plan a webinar for the Online MBA on January 14 with a $4,000 budget.",
      new Date(2030, 11, 1),
    ),
  ).toMatchObject({
    date: "2031-01-14",
    budget: "4000",
    program: "Online MBA",
    type: "Webinar",
  }));
it("accepts follow-up details and ignores workflow commands", () =>
  expect(
    extract("launch now 14:30 UTC 120 registrations audience: graduates"),
  ).toEqual({
    time: "14:30",
    zone: "UTC",
    goal: "120",
    audience: "graduates",
  }));
