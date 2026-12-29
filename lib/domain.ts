import { z } from "zod";
export const types = [
  "Webinar",
  "Open house",
  "Information session",
  "Virtual campus tour",
] as const;
export const programs = [
  "Online MBA",
  "Computer Science",
  "Data Science",
  "Business Administration",
] as const;
export const zones = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "UTC",
] as const;
const text = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine(
    (s) => !s.includes("\0") && !!s.replace(/[\s\u200b-\u200f\ufeff]/g, ""),
    "Enter visible text",
  );
const dollars = z.int().min(0).max(10000000);
export const brief = z.strictObject({
  title: text,
  type: z.enum(types),
  program: z.enum(programs),
  date: z.iso.date(),
  time: z.iso.time({ precision: -1 }),
  zone: z.enum(zones),
  audience: text,
  goal: z.int().positive().max(10000000),
  budget: dollars,
});
export type Brief = z.infer<typeof brief>;
export const channels = [
  "Meta Ads",
  "LinkedIn Ads",
  "Google Search Ads",
  "Retargeting",
  "Organic Social",
  "Email Marketing",
] as const;
export const landing = "Landing page",
  form = "Registration form";
export const allocation = z
  .array(
    z.strictObject({
      channel: z.enum(channels),
      selected: z.boolean(),
      budget: dollars,
    }),
  )
  .length(6)
  .refine(
    (a) => new Set(a.map((x) => x.channel)).size === 6,
    "Include each channel once",
  );
export type Row = {
  channel: string;
  selected: boolean;
  budget: number;
  cost: number;
  audience: string;
  reason: string;
};
export type Copy = Record<string, string>;
export type Creative = { name: string; content: Copy; status: string };
export type Campaign = {
  id: string;
  version: number;
  stage: string;
  brief: Brief;
  plan: Row[];
  assets: Creative[];
  logs: {
    id: string;
    email: string;
    action: string;
    target: string;
    createdAt: string;
    detail: string;
  }[];
  launch: null | {
    id: string;
    createdAt: string;
    budget: number;
    estimate: number;
  };
};
export function totals(plan: Row[]) {
  const chosen = plan.filter((r) => r.selected);
  return {
    chosen,
    budget: chosen.reduce((s, r) => s + r.budget, 0),
    estimate: chosen.reduce((s, r) => s + Math.floor(r.budget / r.cost), 0),
  };
}
export function planError(b: Brief, rows: Row[]) {
  if (
    rows.length !== channels.length ||
    !channels.every((name) => rows.some((r) => r.channel === name)) ||
    rows.some(
      (r) =>
        !Number.isSafeInteger(r.cost) ||
        r.cost <= 0 ||
        !dollars.safeParse(r.budget).success,
    )
  )
    return "Provide all six channels with valid whole-dollar budgets and positive costs";
  const { chosen, budget } = totals(rows);
  return !chosen.length
    ? "Select at least one channel"
    : budget > b.budget
      ? "Reduce the selected budget by $" + (budget - b.budget)
      : "";
}
export const consent =
  "I agree to receive marketing emails from Connected University.";
export const limits: Record<string, Record<string, number>> = {
  "Google Search Ads": { Headline: 30, Description: 90 },
  "Meta Ads": { Headline: 40, "Primary text": 125 },
  "LinkedIn Ads": { Headline: 70, "Primary text": 150 },
  Retargeting: { Headline: 50, Description: 110 },
  "Organic Social": { Headline: 80, Caption: 280 },
  "Email Marketing": { Subject: 70, Body: 500 },
  [landing]: { Headline: 150, Program: 500, Details: 250, Benefits: 400 },
  [form]: { Heading: 160, "Optional question": 150 },
};
export function fields(name: string): Record<string, number> {
  return { ...limits[name], CTA: 40 };
}
export function check(name: string, c: Copy) {
  const errors: string[] = [];
  const allowed = fields(name);
  if (
    !Object.hasOwn(limits, name) ||
    !c ||
    typeof c !== "object" ||
    Object.entries(c).some(
      ([k, v]) =>
        typeof v !== "string" ||
        !(Object.hasOwn(allowed, k) || (name === form && k === "Consent")),
    )
  )
    return ["Unexpected asset structure"];
  for (const [k, n] of Object.entries(fields(name))) {
    if (!c[k]?.replace(/[\s\u200b-\u200f\ufeff]/g, ""))
      errors.push(k + " is required");
    else if (c[k].length > n)
      errors.push(k + " must be at most " + n + " characters");
  }
  if (name === form && c.Consent !== consent)
    errors.push("Include explicit email consent");
  if (prohibited(Object.values(c).join(" ")))
    errors.push("Remove promises of admission or outcomes");
  return errors;
}
export function prohibited(value: string) {
  const words = value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u200b-\u200f\u2060\ufeff]/g, "")
    .replace(/[^a-z0-9%]+/g, " ");
  const promise =
    "(?:guarantee[ds]?|assur(?:ed|es)|promis(?:e|ed|es)|100 *(?:%|percent)|certainty|will (?:get|earn|land|be|receive|secure|graduate)|always (?:get|earn|land|receive))";
  const outcome =
    "(?:admi(?:ssion|tted|t)|accept(?:ance|ed)|job|placement|career|salar(?:y|ies)|employment|graduat|degree|success|scholarship|hired)";
  return (
    /\byou (?:will|ll) (?:graduate|succeed)\b/.test(words) ||
    new RegExp(
      promise + ".{0,42}" + outcome + "|" + outcome + ".{0,32}" + promise,
    ).test(words) ||
    /(?:guaranteed?|assured)(?:admission|acceptance|career|job|salary)/.test(
      words.replaceAll(" ", ""),
    )
  );
}
