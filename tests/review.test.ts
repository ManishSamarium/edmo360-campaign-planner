import "dotenv/config";
import { beforeAll, afterAll, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { GET, POST } from "../app/api/route";
import { db } from "../lib/db";
import {
  type Campaign,
  form,
  landing,
  check,
  channels,
  prohibited,
} from "../lib/domain";
import { perform } from "../lib/workflow";
const brief = {
  title: "Engineering discovery",
  type: "Webinar",
  program: "Computer Science",
  audience: "Applicants",
  goal: 50,
  budget: 1000,
  date: "2031-04-22",
  time: "10:00",
  zone: "UTC",
};
let cookie = "";
function request(
  body?: object,
  session = cookie,
  path = "",
  headers: Record<string, string> = {},
) {
  const r = new NextRequest("http://localhost/api" + path, {
    method: body ? "POST" : "GET",
    headers: {
      cookie: session,
      "content-type": "application/json",
      "x-planner": "1",
      ...headers,
    },
    body: JSON.stringify(body),
  });
  return body ? POST(r) : GET(r);
}
async function signIn() {
  const result = await request(
    {
      email: "marketing@example.edu",
      password: process.env.MARKETING_PASSWORD,
    },
    "",
    "?auth=login",
  );
  expect(result.status).toBe(200);
  const value = result.headers.get("set-cookie")!;
  expect(value).toMatch(/HttpOnly/i);
  expect(value).toMatch(/SameSite=Lax/i);
  return value.split(";")[0];
}
beforeAll(async () => {
  cookie = await signIn();
});
afterAll(async () => {
  await request({}, cookie, "?auth=logout");
  await db.$disconnect();
});
function command(c: Campaign, action: string, extra: object = {}) {
  return { id: c.id, version: c.version, action, ...extra };
}
async function send(
  c: Campaign,
  action: string,
  extra: object = {},
  status = 200,
): Promise<Campaign> {
  const r = await request(command(c, action, extra));
  const data = await r.json();
  expect(r.status, JSON.stringify(data.error)).toBe(status);
  return status === 200 ? data : c;
}
async function start() {
  const r = await request({ action: "create", brief });
  expect(r.status).toBe(200);
  return send(await r.json(), "recommend");
}
const allocation = (c: Campaign) =>
  c.plan.map(({ channel }) => ({
    channel,
    budget: channel === channels[2] ? 600 : 0,
    selected: channel === channels[2],
  }));
async function generated() {
  const c = await start();
  return send(
    await send(c, "approve plan", { plan: allocation(c) }),
    "generate",
  );
}
async function ready() {
  let c = await generated();
  for (const a of c.assets) c = await send(c, "approve", { name: a.name });
  expect(c.stage).toBe("READY_TO_LAUNCH");
  return c;
}
it("bounds bodies even without Content-Length", async () => {
  expect(
    (
      await request({
        action: "create",
        brief: { ...brief, title: "x".repeat(65000) },
      })
    ).status,
  ).toBe(413);
});
it("does not return session or account internals", async () => {
  const data = await (await request()).json();
  expect(Object.keys(data).sort()).toEqual(["campaigns", "email"]);
  expect(JSON.stringify(data)).not.toMatch(/"(hash|digest|password|session)":/);
});
it("enforces exact Google limits through the API", async () => {
  let c = await generated();
  const name = channels[2],
    content = c.assets.find((a) => a.name === name)!.content;
  for (const invalid of [
    { Headline: "x".repeat(31) },
    { Description: "x".repeat(91) },
  ]) {
    c = await send(c, "edit", { name, content: { ...content, ...invalid } });
    await send(c, "approve", { name }, 409);
  }
  c = await send(c, "edit", {
    name,
    content: {
      ...content,
      Headline: "x".repeat(30),
      Description: "x".repeat(90),
    },
  });
  await send(c, "approve", { name });
});
it("rejects anonymous writes before decoding the command", async () => {
  expect(
    (await POST(new NextRequest("http://localhost/api", { method: "POST" })))
      .status,
  ).toBe(401);
});
it("rejects foreign origins and missing CSRF header", async () => {
  for (const headers of [
    { origin: "https://other.example.edu", "x-planner": "1" },
    { "x-planner": "", origin: "http://localhost" },
  ])
    expect(
      (await request({ action: "create", brief }, cookie, "", headers)).status,
    ).toBe(403);
});
it("rejects a revoked session even when the caller already resolved the user", async () => {
  const other = await signIn();
  const digest = createHash("sha256").update(other.split("=")[1]).digest("hex");
  const session = await db.session.findUniqueOrThrow({
    where: { digest },
    include: { user: true },
  });
  await request({}, other, "?auth=logout");
  expect((await request(undefined, other)).status).toBe(401);
  await expect(
    perform({ ...session.user, digest }, { action: "create", brief }),
  ).rejects.toMatchObject({ status: 401 });
});
it("expires cookies server-side", async () => {
  const other = await signIn();
  const digest = createHash("sha256").update(other.split("=")[1]).digest("hex");
  await db.session.update({
    where: { digest },
    data: { expires: new Date(0) },
  });
  expect((await request(undefined, other)).status).toBe(401);
});
it("keeps a saved allocation across GET and rejects stale writes", async () => {
  const c = await start(),
    plan = allocation(c);
  const saved = await send(c, "save plan", { plan });
  expect(saved.stage).toBe("RECOMMENDATIONS_READY");
  await send(c, "approve plan", { plan }, 409);
  const read = (await (await request()).json()).campaigns.find(
    (x: Campaign) => x.id === c.id,
  );
  expect(
    read.plan.map(
      ({ channel, budget, selected }: Campaign["plan"][number]) => ({
        channel,
        budget,
        selected,
      }),
    ),
  ).toEqual(plan);
});
it("rejects duplicate rows, client costs and an empty selection", async () => {
  const c = await start(),
    plan = allocation(c);
  await send(c, "approve plan", { plan: plan.map(() => plan[0]) }, 400);
  await send(
    c,
    "approve plan",
    { plan: plan.map((x) => ({ ...x, cost: 1 })) },
    400,
  );
  await send(
    c,
    "approve plan",
    { plan: plan.map((x) => ({ ...x, selected: false })) },
    409,
  );
});
it("rejections never touch campaign version or timestamp and audit cannot be edited", async () => {
  const c = await start(),
    where = { id: c.id };
  const before = await db.campaign.findUniqueOrThrow({ where });
  await send(c, "generate", {}, 409);
  expect(await db.campaign.findUniqueOrThrow({ where })).toEqual(before);
  const log = await db.auditLog.findFirstOrThrow({
    where: { campaignId: c.id, action: "Rejected generate" },
  });
  expect(log.email).toBe("marketing@example.edu");
  await expect(
    db.auditLog.update({ where: { id: log.id }, data: { detail: "changed" } }),
  ).rejects.toThrow(/append-only/);
});
it("concurrent edits cannot silently overwrite each other", async () => {
  const c = await generated(),
    { name, content } = c.assets[0];
  const result = await Promise.all(
    ["A", "B"].map((CTA) =>
      request(command(c, "edit", { name, content: { ...content, CTA } })),
    ),
  );
  expect(result.map((r) => r.status).sort()).toEqual([200, 409]);
});
it("form changes invalidate both approvals and reject removed consent", async () => {
  let c = await ready();
  const content = { ...c.assets.find((a) => a.name === form)!.content };
  delete content.Consent;
  c = await send(c, "edit", { name: form, content });
  expect(
    c.assets
      .filter((a) => a.status === "DRAFT")
      .map((a) => a.name)
      .sort(),
  ).toEqual([landing, form].sort());
  await send(c, "approve", { name: form }, 409);
  await send(c, "launch", { confirm: true }, 409);
});
it("regeneration returns an approved ad to review with different content", async () => {
  const c = await ready(),
    name = channels[2];
  const updated = await send(c, "regenerate", { name });
  const a = updated.assets.find((x) => x.name === name)!;
  expect(a.status).toBe("DRAFT");
  expect(a.content).not.toEqual(c.assets.find((x) => x.name === name)!.content);
  await send(updated, "launch", { confirm: true }, 409);
});
it("revising a plan and changing a brief clear dependent approvals", async () => {
  let c = await send(await ready(), "revise plan");
  expect(c.assets).toEqual([]);
  await send(c, "generate", {}, 409);
  c = await send(
    await send(c, "approve plan", { plan: allocation(c) }),
    "generate",
  );
  c = await send(c, "edit brief", { brief: { ...brief, goal: 75 } });
  expect(c).toMatchObject({ stage: "DRAFT", assets: [], plan: [] });
});
it.each(["missing asset", "missing channel", "changed copy"])(
  "launch fails closed after stored data drift: %s",
  async (kind) => {
    const c = await ready(),
      campaignId = c.id;
    if (kind === "missing asset")
      await db.asset.deleteMany({ where: { campaignId, name: form } });
    if (kind === "missing channel")
      await db.recommendation.deleteMany({
        where: { campaignId, channel: channels[2] },
      });
    if (kind === "changed copy")
      await db.asset.updateMany({
        where: { campaignId, name: landing },
        data: {
          content: {
            ...c.assets.find((a) => a.name === landing)!.content,
            Benefits: "Guaranteed admission",
          },
        },
      });
    await send(c, "launch", { confirm: true }, 409);
    expect(await db.launch.count({ where: { campaignId } })).toBe(0);
  },
);
it("launched campaigns stay frozen even with their current version", async () => {
  const c = await send(await ready(), "launch", { confirm: true });
  for (const [action, extra] of [
    ["edit brief", { brief }],
    ["regenerate", { name: form }],
    ["revise plan", {}],
    ["launch", { confirm: true }],
  ] as const)
    await send(c, action, extra, 409);
});
it.each([
  "100 percent admission",
  "Guaran\u200bteed job",
  "Guaranteed  salaries",
  "You will receive admission",
  "GUARAN-TEED acceptance",
])("detects %s", (s) => expect(prohibited(s)).toBe(true));
it("checks each field of selected ad, landing and form", async () => {
  const c = await generated();
  for (const a of c.assets)
    for (const k of Object.keys(a.content))
      expect(
        check(a.name, { ...a.content, [k]: "Guaranteed admission" }),
      ).toContain("Remove promises of admission or outcomes");
});
