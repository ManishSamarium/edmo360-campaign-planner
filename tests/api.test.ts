import "dotenv/config";
import { NextRequest } from "next/server";
import { beforeAll, it, expect, afterAll } from "vitest";
import { randomUUID, createHash } from "node:crypto";
import { canPlan, isDemoAccount } from "../lib/accounts";
import { GET, POST } from "../app/api/route";
import { db } from "../lib/db";
import type { Campaign } from "../lib/domain";
function call(cookie = "", body?: unknown, path = "") {
  const req = new NextRequest("http://localhost/api" + path, {
    headers: { cookie, "Content-Type": "application/json", "X-Planner": "1" },
    method: body ? "POST" : "GET",
    body: JSON.stringify(body),
  });
  return body ? POST(req) : GET(req);
}
async function login(role: string) {
  const res = await call(
    "",
    {
      email: role + "@example.edu",
      password: process.env[role.toUpperCase() + "_PASSWORD"],
    },
    "?auth=login",
  );
  expect(res.status).toBe(200);
  return res.headers.get("set-cookie")!.split(";")[0];
}
let marketing: string, advisor: string;
beforeAll(async () => {
  marketing = await login("marketing");
  advisor = await login("advisor");
}, 20000);
afterAll(async () => {
  await db.$disconnect();
});
it("rejects an additional database account at login and on existing sessions", async () => {
  const email = randomUUID() + "@example.edu";
  const token = randomUUID();
  const hash = (
    await db.user.findUniqueOrThrow({
      where: { email: "marketing@example.edu" },
    })
  ).hash;
  const user = await db.user.create({
    data: {
      email,
      hash,
      role: "MARKETING",
      sessions: {
        create: {
          digest: createHash("sha256").update(token).digest("hex"),
          expires: new Date(Date.now() + 60000),
        },
      },
    },
  });
  try {
    const r = await call(
      "",
      { email, password: process.env.MARKETING_PASSWORD },
      "?auth=login",
    );
    expect(r.status).toBe(401);
    expect(r.headers.has("set-cookie")).toBe(false);
    expect((await call("session=" + token)).status).toBe(403);
    expect(
      (await call("session=" + token, { action: "recommend" })).status,
    ).toBe(403);
  } finally {
    await db.session.deleteMany({ where: { userId: user.id } });
    await db.user.delete({ where: { id: user.id } });
  }
});
it("requires the correct identity and role together", () => {
  expect(canPlan({ email: "advisor@example.edu", role: "MARKETING" })).toBe(
    false,
  );
  expect(
    isDemoAccount({ email: "marketing@example.edu", role: "ADVISOR" }),
  ).toBe(false);
});
it("prevents login payloads from assigning roles", async () => {
  const result = await call(
    "",
    {
      email: "advisor@example.edu",
      password: process.env.ADVISOR_PASSWORD,
      role: "MARKETING",
    },
    "?auth=login",
  );
  expect(result.status).toBe(400);
  expect(result.headers.has("set-cookie")).toBe(false);
});
it("exposes no registration or role assignment commands", async () => {
  const body = {
    action: "register",
    email: "new@example.edu",
    role: "MARKETING",
  };
  expect((await call("", body, "?auth=register")).status).toBe(401);
  expect((await call(marketing, body, "?auth=register")).status).toBe(400);
  expect(
    (
      await call(marketing, {
        action: "assign role",
        email: "advisor@example.edu",
        role: "MARKETING",
      })
    ).status,
  ).toBe(400);
});
it("marketing reads planner", async () =>
  expect((await call(marketing)).status).toBe(200));
it("advisor denied", async () =>
  expect((await call(advisor)).status).toBe(403));
it("rejects anonymous access", async () =>
  expect((await call()).status).toBe(401));
it("rejects spoofed role", async () =>
  expect(
    (await call(advisor, { action: "launch", role: "MARKETING" })).status,
  ).toBe(403));
it("rejects invalid brief via POST", async () =>
  expect((await call(marketing, { action: "create", brief: {} })).status).toBe(
    400,
  ));
it("enforces transitions, reviews, audits and concurrent launch", async () => {
  let c: Campaign;
  async function send(action: string, extra: object = {}, status = 200) {
    const res = await call(marketing, {
      action,
      ...(c ? { id: c.id, version: c.version } : {}),
      ...extra,
    });
    const result = await res.json();
    expect(res.status, JSON.stringify(result.error)).toBe(status);
    if (status === 200) c = result;
  }
  await send("create", {
    brief: {
      title: "MBA discovery day",
      type: "Open house",
      program: "Online MBA",
      audience: "Graduates",
      date: "2031-01-14",
      time: "12:00",
      zone: "UTC",
      goal: 100,
      budget: 4000,
    },
  });
  await send("generate", {}, 409);
  await send("recommend");
  const plan = c!.plan.map(({ channel, budget }) => ({
    channel,
    budget,
    selected: channel === "Google Search Ads",
  }));
  await send(
    "approve plan",
    { plan: plan.map((r) => ({ ...r, budget: 5000 })) },
    409,
  );
  await send("approve plan", { plan });
  await send("generate");
  const name = "Google Search Ads";
  const content = c!.assets.find((a) => a.name === name)!.content;
  await send("edit", {
    name,
    content: { ...content, Headline: "Guaranteed admission" },
  });
  await send("approve", { name }, 409);
  await send("edit", { name, content });
  for (const a of c!.assets) await send("approve", { name: a.name });
  await send("edit", { name, content });
  expect(c!.assets.find((a) => a.name === name)?.status).toBe("DRAFT");
  await send("launch", { confirm: true }, 409);
  await send("approve", { name });
  await send("launch", { confirm: false }, 400);
  const payload = {
    action: "launch",
    id: c!.id,
    version: c!.version,
    confirm: true,
  };
  const results = await Promise.all([
    call(marketing, payload),
    call(marketing, payload),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  const record = await db.campaign.findUniqueOrThrow({
    where: { id: c!.id },
    include: { logs: true, launch: true },
  });
  expect(record.stage).toBe("LAUNCHED");
  expect(record.launch?.id).toBeTruthy();
  expect(record.logs.map((l) => l.action)).toEqual(
    expect.arrayContaining(["approve", "edit", "launch", "Rejected approve"]),
  );
  expect(record.logs.filter((l) => l.action === "launch")).toHaveLength(1);
}, 30000);
