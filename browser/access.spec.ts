import "dotenv/config";
import { test, expect } from "@playwright/test";
test("advisor denied by UI and direct requests", async ({ page }) => {
  await page.goto("/");
  await page
    .getByLabel("University account")
    .selectOption("advisor@example.edu");
  await page.getByLabel("Password").fill(process.env.ADVISOR_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Access denied")).toBeVisible();
  expect((await page.request.get("/api")).status()).toBe(403);
  expect(
    (
      await page.request.post("/api", {
        headers: { "X-Planner": "1" },
        data: { action: "launch", role: "MARKETING" },
      })
    ).status(),
  ).toBe(403);
  await page.getByText("Switch account").click();
  await expect(page.getByLabel("Password")).toBeVisible();
  expect((await page.request.get("/api")).status()).toBe(401);
});
test("message assistant asks for missing information and leaves approval to the planner", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(process.env.MARKETING_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByText("New campaign").click();
  await page.getByText("Plan from a message").click();
  await page
    .getByLabel("Event message")
    .fill(
      "Plan a webinar for the Online MBA on January 14 with a $4,000 budget.",
    );
  await page.getByText("Fill brief").click();
  await expect(page.getByLabel("Paid budget")).toHaveValue("4000");
  await expect(page.getByText(/Can you provide/)).toBeVisible();
  await expect(page.getByText("Approve plan")).toHaveCount(0);
});
