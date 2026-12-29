import "dotenv/config";
import { test, expect } from "@playwright/test";
for (const width of [1366, 390])
  test("Marketing journey " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const fit = async () =>
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
    await page.getByLabel("Password").fill(process.env.MARKETING_PASSWORD!);
    await click("Sign in");
    await click("New campaign");
    const title = "Online MBA · Meet the faculty";
    for (const [name, value] of Object.entries({
      title,
      date: "2031-01-14",
      time: "14:00",
      audience: "Working professionals",
      goal: "120",
      budget: "4000",
    }))
      await page.locator("[name=" + name + "]").fill(value);
    await fit();
    await click("Save draft");
    await page.getByText("Generate recommendations").waitFor();
    await page.reload();
    await page.getByText(title, { exact: true }).first().click();
    await click("Generate recommendations");
    await page.getByText("Approve plan").waitFor();
    await fit();
    await page.screenshot({
      path: width === 1366 ? "docs/plan.png" : "docs/mobile.png",
      fullPage: width === 1366,
    });
    page.on("dialog", (d) => d.accept());
    await click("Approve plan");
    await click("Generate assets");
    for (let i = 8; i > 0; i--) {
      await expect(
        page.getByText("Approve asset", { exact: true }),
      ).toHaveCount(i);
      await click("Approve asset");
    }
    await fit();
    await click("Edit");
    const launch = page.getByRole("button", { name: "Review launch" });
    await expect(launch).toBeDisabled();
    const field = page.locator("textarea").first();
    await field.fill("Unsaved change");
    await page.route(
      "**/api",
      (route) => route.fulfill({ status: 500, json: { error: "Save failed" } }),
      { times: 1 },
    );
    await click("Save changes");
    await expect(page.getByText("Save failed")).toBeVisible();
    await expect(field).toHaveValue("Unsaved change");
    await expect(launch).toBeDisabled();
    await click("Cancel");
    await click("Review launch");
    await click("Confirm launch");
    await expect(page.getByText(/Simulation reference/)).toBeVisible();
    await page.reload();
    await page.getByText(title, { exact: true }).first().click();
    await expect(page.getByText(/Simulation reference/)).toBeVisible();
  });
