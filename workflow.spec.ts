import { test, expect } from "@playwright/test";
import { today, roles } from "./lib/shared";
test("five roles on mobile and desktop", async ({ page }) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 6000 });
  const field = (name: string) => page.locator('[name="' + name + '"]');
  const row = (id: string) =>
    page
      .locator("button.line")
      .filter({ hasText: id })
      .first()
      .click({ timeout: 6000 });
  async function login(i: number) {
    await page.goto("/");
    await click(roles[i]);
    await expect(page.locator("header")).toContainText(roles[i]);
    for (const width of [360, 1366]) {
      await page.setViewportSize({ width, height: 800 });
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBe(width);
    }
  }
  async function done(name: string) {
    await click(name);
    await expect(page.locator("dialog")).not.toBeVisible();
  }
  await login(0);
  await page.setViewportSize({ width: 360, height: 800 });
  await click("Book a tanker");
  await field("zone").selectOption({ label: "Gulshan" });
  await field("address").fill("Test house 100");
  await field("phone").fill("03001112222");
  await field("day").fill(today());
  await done("Book tanker");
  await expect(page.locator("button.line").first()).toContainText("Pending");
  const id = await page.locator("button.line span").first().innerText();
  await click("Open navigation");
  await click("Sign out");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await login(1);
  await row(id);
  await done("Approve");
  await click("Sign out");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await login(3);
  await row(id);
  await field("tanker").selectOption({ index: 1 });
  await field("driver").selectOption({ index: 1 });
  await done("Assign");
  await expect(page.locator("button.line").first()).toContainText("Assigned");
  await row(id);
  await done("Record filling");
  await expect(page.locator("button.line").first()).toContainText("Filled");
  await row(id);
  await done("Record departure");
  await click("Sign out");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await field("email").fill("driver2@paanilink.test");
  await field("password").fill("Paani@2026");
  await click("Sign in");
  await row(id);
  await done("Start trip");
  await expect(page.locator("button.line").first()).toContainText("In transit");
  await row(id);
  await done("Mark delivered");
  await click("Sign out");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await login(0);
  await row(id);
  await done("Confirm delivery");
  await click("Sign out");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await login(4);
  await row("In transit");
  await click("Close");
  await click("Sign out");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await login(0);
  await row("Delivered");
  await click("Dispute");
  await field("reason").fill("Short delivery");
  await done("Dispute");
  await click("Sign out");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await login(2);
  await click("Disputes");
  await row("Disputed");
  await click("Resolve");
  await field("reason").fill("Checked with customer");
  await done("Resolve");
  await click("Subsidies");
  await row("Pending");
  await done("Grant");
  await click("Sign out");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
});
test("registration, cancellation, failed trip and payment", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 6000 });
  const field = (name: string) => page.locator('[name="' + name + '"]');
  const row = (id: string) =>
    page
      .locator("button.line")
      .filter({ hasText: id })
      .first()
      .click({ timeout: 6000 });
  async function done(name: string) {
    await click(name);
    await expect(page.locator("dialog")).not.toBeVisible();
  }
  await page.goto("/");
  await click("Create account");
  await field("name").fill("Test User");
  await field("email").fill("sample" + Date.now() + "@example.test");
  await field("password").fill("Example-1234");
  await click("Register");
  await click("Book a tanker");
  await field("zone").selectOption({ label: "Clifton" });
  await field("address").fill("Sample street");
  await field("phone").fill("03001112222");
  await field("day").fill(today());
  await done("Book tanker");
  await row("Pending");
  await click("Cancel");
  await done("Yes, cancel booking");
  await expect(page.locator("button.line")).toContainText("Cancelled");
  await click("Sign out");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await click("Administrator");
  await click("Billing");
  await row("#PL-0001");
  await done("Mark unpaid");
  await expect(
    page.locator("button.line").filter({ hasText: "#PL-0001" }),
  ).toContainText("Unpaid");
  await row("#PL-0001");
  await done("Mark paid");
  await click("Sign out");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await click("Driver");
  await row("In transit");
  await click("Report failure");
  await field("reason").fill("Road closed");
  await done("Report failure");
  await expect(page.locator("button.line").first()).toContainText("Failed");
});
