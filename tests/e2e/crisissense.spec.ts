import { expect, test } from "@playwright/test";

test.describe("CrisisSense End-to-End Operator Workflows", () => {
  test("displays disclaimer banner, allows single triage, human verification, and verified map gate", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByText(/Decision-support prototype only/i)).toBeVisible();

    const demoToggle = page.getByRole("button", { name: /Switch to Demo Rules/i });
    if (await demoToggle.isVisible().catch(() => false)) {
      await demoToggle.click();
    }

    // Navigate to Message Intake
    await page.getByRole("button", { name: /Message Intake/i }).click();
    await page
      .getByLabel(/Citizen Distress Message/i)
      .fill("Haldia Hospital Road par ped gir gaya hai, 3 log ghayal hain turant ambulance bhejo");
    await page.getByRole("button", { name: /Analyze & Queue/i }).click();
    await expect(page.getByText(/Single message processed and added to Triage Queue/i)).toBeVisible();

    // Navigate to Triage Queue and confirm card renders safely
    await page.getByRole("button", { name: /Triage Queue/i }).click();
    await expect(page.getByText("Haldia Hospital Road", { exact: true })).toBeVisible();

    // Confirm incident in Triage Queue and verify it plots on Verified Map
    await page
      .getByRole("button", { name: /^Confirm$/i })
      .first()
      .click();
    await page.getByRole("button", { name: /Verified Map/i }).click();
    await expect(page.getByText(/Verified-Only Gate Active \(1 plotted\)/i)).toBeVisible();
  });

  test("renders Trust panel as Not evaluated initially and evaluates 24-case dataset", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Trust & Quality/i }).click();
    await expect(page.getByText("Not evaluated", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: /Run Evaluation/i }).click();
    await expect(page.getByText(/crisissense-eval-v2\.0/i)).toBeVisible();
    await expect(page.getByText(/Unsupported-Claim Rate/i)).toBeVisible();
  });

  test("reproduces Simulate Night waves, API failure recovery state, and mobile navigation", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");

    // Mobile drawer opens cleanly
    await page.getByRole("button", { name: /Toggle navigation drawer/i }).click();
    await page
      .getByRole("navigation", { name: /Primary command navigation/i })
      .getByRole("button", { name: /Simulate Night/i })
      .click();

    await expect(page.getByText(/Simulate Night — Reproducible Synthetic Replay/i)).toBeVisible();
    await page.getByRole("button", { name: /Next Wave/i }).click();
    await expect(page.getByText(/1 \/ 12/)).toBeVisible();

    // Toggle API failure simulation and submit a message -> honest failed state
    await page.getByRole("button", { name: /Test API Failure/i }).click();
    await page.getByRole("button", { name: /Toggle navigation drawer/i }).click();
    await page
      .getByRole("navigation", { name: /Primary command navigation/i })
      .getByRole("button", { name: /Message Intake/i })
      .click();
    await page
      .getByLabel(/Citizen Distress Message/i)
      .fill("<script>window.__xss=1</script> Durgachak flood emergency");
    await page.getByRole("button", { name: /Analyze & Queue/i }).click();

    await page.getByRole("button", { name: /Toggle navigation drawer/i }).click();
    await page
      .getByRole("navigation", { name: /Primary command navigation/i })
      .getByRole("button", { name: /Triage Queue/i })
      .click();
    await expect(page.getByText("AI Extraction Failed — Manual Review", { exact: true })).toBeVisible();
    const xssExecuted = await page.evaluate(() => (window as unknown as { __xss?: number }).__xss ?? 0);
    expect(xssExecuted).toBe(0);
  });
});
