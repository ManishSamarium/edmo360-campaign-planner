import { test, expect } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
for (const width of [1366, 390])
  test("Review screens at " + width, async ({ page, browser }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 900 });
    const inspect = !!process.env.REVIEW;
    const screenshots: string[] = [];
    const dir = "generated/" + process.env.REVIEW;
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const see = async (name: string) => {
      await page.getByText(name, { exact: true }).first().waitFor();
    };
    async function snap(label: string) {
      await page.evaluate(() => document.fonts.ready.then(() => true));
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (overflow > 0) console.log(label, width, overflow);
      expect(overflow, label).toBeLessThanOrEqual(0);
      if (!inspect) return;
      mkdirSync(dir, { recursive: true });
      const buf = await page.screenshot();
      if (
        ["Sign in error", "Review", "Dashboard", "Login", "Confirm"].includes(
          label,
        )
      )
        writeFileSync(dir + "/" + width + label + ".png", buf);
      screenshots.push(
        "<div>" +
          label +
          '<img style="display:block;width:100%" src="data:image/png;base64,' +
          buf.toString("base64") +
          '"></div>',
      );
    }
    let resume!: () => void;
    const paused = new Promise<void>((resolve) => {
      resume = resolve;
    });
    await page.route(
      "**/api",
      async (route) => {
        await paused;
        await route.fulfill({ status: 503, json: { error: "Unavailable" } });
      },
      { times: 1 },
    );
    await page.goto("/");
    await page.getByRole("status").waitFor();
    await snap("Loading");
    resume();
    await see("Retry connection");
    await snap("Offline");
    await click("Retry connection");
    await see("Sign in");
    await snap("Login");
    await page.getByLabel("Password").fill("wrong-password");
    await click("Sign in");
    await see("Invalid email or password");
    await snap("Sign in error");
    await page
      .getByLabel("University account")
      .selectOption("advisor@example.edu");
    await page.getByLabel("Password").fill(process.env.ADVISOR_PASSWORD!);
    await click("Sign in");
    await see("Switch account");
    await snap("Denied");
    await click("Switch account");
    await page
      .getByLabel("University account")
      .selectOption("marketing@example.edu");
    await page.getByLabel("Password").fill(process.env.MARKETING_PASSWORD!);
    await click("Sign in");
    await see("New campaign");
    await snap("Dashboard");
    const widths = await page
      .locator(".stats,.campaignList")
      .evaluateAll((els) => els.map((el) => el.clientWidth));
    expect(Math.abs(widths[0] - widths[1])).toBeLessThan(4);
    await page.getByLabel("Search campaigns").fill("zzzzz-no-match");
    await see("No matching campaigns");
    await snap("Empty search");
    await click("Clear filters");
    await page.getByLabel("Filter by status").selectOption("DRAFT");
    await expect(page.locator(".item .badge:not(.DRAFT)")).toHaveCount(0);
    await page.getByLabel("Filter by status").selectOption("");
    await click("Audit history");
    await snap("History");
    await click("Campaigns");
    await click("New campaign");
    await snap("Brief");
    await click("Save draft");
    await expect(page.locator("[name=title]")).toBeFocused();
    await snap("Validation");
    await page.getByText("Plan from a message").click();
    await snap("Assistant");
    await page.getByText("Plan from a message").click();
    for (const [name, value] of Object.entries({
      title: "Online MBA discovery session",
      audience: "Working professionals",
      date: "2031-01-14",
      time: "14:00",
      goal: "120",
      budget: "4000",
    }))
      await page.locator("[name=" + name + "]").fill(value);
    await click("Save draft");
    await see("Generate recommendations");
    await snap("Draft");
    await click("Edit brief");
    await snap("Edit brief");
    await click("Cancel");
    await click("Generate recommendations");
    await see("Approve plan");
    await snap("Recommendations");
    page.on("dialog", (d) => d.accept());
    await click("Approve plan");
    if (await page.locator("dialog[open]").count())
      await page.locator("dialog[open] button").last().click();
    await see("Generate assets");
    await snap("Approved plan");
    await click("Generate assets");
    await see("Approve asset");
    await page
      .getByText("Approve asset", { exact: true })
      .first()
      .scrollIntoViewIfNeeded();
    await snap("Review");
    await click("Edit");
    await page.locator("textarea").first().fill("Guaranteed admission");
    await expect(
      page.getByText("Remove promises of admission or outcomes"),
    ).toBeVisible();
    await snap("Edit");
    await click("Cancel");
    for (let i = 8; i; i--) {
      await expect(
        page.getByText("Approve asset", { exact: true }),
      ).toHaveCount(i);
      if (i === 6 || i === 2) {
        await page
          .getByText("Approve asset", { exact: true })
          .first()
          .scrollIntoViewIfNeeded();
        if (i === 6) await page.getByText("Registration form preview").click();
        await snap(i === 6 ? "Landing" : "Form");
      }
      await click("Approve asset");
    }
    await see("Review launch");
    await page.evaluate(() => window.scrollTo(0, 0));
    await snap("Ready");
    await click("Review launch");
    await snap("Confirm");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await click("Review launch");
    await click("Confirm launch");
    await page.getByText(/Simulation reference/).waitFor();
    await snap("Launched");
    await page.getByText(/Activity history/).click();
    await page.locator(".history").evaluate((el) => el.scrollIntoView());
    await snap("Timeline");
    await page.route(
      "**/api",
      (route) =>
        route.fulfill({
          json: { email: "marketing@example.edu", campaigns: [] },
        }),
      { times: 1 },
    );
    await page.reload();
    await see("No campaigns yet");
    await snap("Empty dashboard");
    if (inspect) {
      const sheet = await browser.newPage({
        viewport: { width: width > 600 ? 1200 : 900, height: 800 },
      });
      await sheet.setContent(
        '<body style="background:#ccd2d9;display:grid;gap:6px;font:12px Arial;grid-template-columns:repeat(' +
          (width > 600 ? 4 : 6) +
          ',1fr)">' +
          screenshots.join("") +
          "</body>",
      );
      await sheet.screenshot({
        path: dir + "/" + width + ".png",
        fullPage: true,
      });
      await sheet.close();
      writeFileSync(dir + "/" + width + ".html", screenshots.join(""));
    }
  });
