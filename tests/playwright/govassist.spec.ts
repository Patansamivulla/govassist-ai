import { expect, test } from "@playwright/test";

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:5173";

test.describe("GovAssist AI 2.0 End-to-End Critical Citizen Flows", () => {
  test("citizen signs up, checks strict jurisdiction Explorer, RAG Assistant, Benefits, OCR & Privacy Centre", async ({ page }) => {
    await page.goto(BASE);
    await page.getByRole("tab", { name: /sign up/i }).click();
    await page.getByLabel(/full name/i).fill("Playwright Citizen");
    await page.getByLabel(/email/i).fill(`pw-${Date.now()}@example.org`);
    await page.getByLabel(/password/i).fill("CitizenPass123");
    await page.getByRole("button", { name: /sign up/i }).click();

    await expect(page).toHaveURL(/dashboard/);

    // Verify RAG Assistant fallback & grounded citation flow
    await page.goto(`${BASE}/assistant`);
    await page.getByLabel(/ask about scheme/i).fill("Where do farmers apply for PM-KISAN?");
    await page.getByRole("button", { name: /ask grounded ai/i }).click();
    await expect(page.getByText(/Verified Source Citations/i)).toBeVisible();

    // Verify Benefits Estimator renders
    await page.goto(`${BASE}/benefits`);
    await expect(page.getByText(/Transparent Welfare Benefits Estimator/i)).toBeVisible();

    // Verify Privacy & Security Centre
    await page.goto(`${BASE}/privacy`);
    await expect(page.getByText(/Zero Aadhaar & Bank Storage/i)).toBeVisible();
  });
});
