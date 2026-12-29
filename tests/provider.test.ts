import { it, expect, vi, afterEach, afterAll } from "vitest";
import { db } from "../lib/db";
import { provider, LLMGenerator } from "../lib/provider";
import { generator } from "../lib/generator";
import { brief } from "../lib/domain";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
afterAll(() => db.$disconnect());
it("keeps free text private, validates model JSON and falls back on malformed output or network error", async () => {
  const b = brief.parse({
    title: "Do not send this",
    type: "Webinar",
    program: "Online MBA",
    date: "2031-01-14",
    time: "12:00",
    zone: "UTC",
    audience: "Private audience",
    budget: 100,
    goal: 5,
  });
  const c = await db.campaign.create({ data: { brief: b } });
  try {
    vi.stubEnv("GROQ_API_KEY", "test-only");
    vi.stubEnv("GROQ_MODEL", "test");
    const cmd = { action: "recommend", id: c.id, version: c.version };
    const pack = {
      reasons: Array(6).fill("Reach people interested in business courses"),
      calls: Array(6).fill("Guaranteed admission"),
      benefits: "Meet faculty",
      question: "What would you like to learn?",
    };
    const mock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          choices: [{ message: { content: JSON.stringify(pack) } }],
        }),
      )
      .mockResolvedValueOnce(
        Response.json({ choices: [{ message: { content: "{}" } }] }),
      )
      .mockRejectedValueOnce(new Error("offline"));
    vi.stubGlobal("fetch", mock);
    const result = await provider(cmd);
    expect(result).toBeInstanceOf(LLMGenerator);
    expect(mock.mock.calls[0][1].body).not.toContain(b.title);
    expect(mock.mock.calls[0][1].body).not.toContain(b.audience);
    expect(result.generateChannelCopy(b, "Meta Ads", false).CTA).toBe(
      "Register now",
    );
    expect(await provider(cmd)).toBe(generator);
    expect(await provider(cmd)).toBe(generator);
  } finally {
    await db.campaign.delete({ where: { id: c.id } });
  }
});
