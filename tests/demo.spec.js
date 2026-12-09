import { test, expect } from "@playwright/test";
import { installAuthMock } from "./fixtures/auth-mock.js";
import { sampleDate } from "../src/nationwide.js";

// Every request after entering the demo must stay on the app's own origin.
function watchRequests(page) {
  const external = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.origin !== "http://127.0.0.1:4173") external.push(r.url());
  });
  return external;
}

test("a visitor books freight end to end across both demo sides without any server", async ({
  page,
}) => {
  await installAuthMock(page, { emailOtpEnabled: false, googleEnabled: false });
  await page.goto("/");
  await page.getByRole("button", { name: "I ship freight" }).click();
  await expect(page).toHaveURL(/\?demo=business$/);
  const external = watchRequests(page);
  await expect(
    page.getByRole("region", { name: "Demo", exact: true }),
  ).toContainText("Business view");
  // Post a load as the business.
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("button", { name: "Load board" }).click();
  await page
    .getByRole("button", { name: "Post a shipment", exact: true })
    .click();
  for (const [label, value] of [
    ["Business name", "Demo Supply Co."],
    ["Pickup city and state", "Boston, MA"],
    ["Delivery city and state", "Albany, NY"],
    ["Pickup date", sampleDate(2)],
    ["Delivery date", sampleDate(3)],
    ["Pickup street address", "1 Test St"],
    ["Delivery street address", "2 Test Ave"],
    ["Shipping contact name", "Demo Shipper"],
    ["Shipping contact email", "shipper@example.com"],
    ["Shipping contact phone", "555-010-1000"],
  ])
    await page.getByLabel(label, { exact: true }).fill(value);
  await page
    .getByRole("button", { name: "Review listing", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Publish to member load board" })
    .click();
  await expect(
    page.locator(".market-listing").filter({ hasText: "Boston" }),
  ).toBeVisible();
  // The demo business also starts with a listing holding two sample quotes.
  await expect(
    page.locator(".market-listing").filter({ hasText: "Hartford" }),
  ).toContainText(/2 requests/i);
  // Switch sides and quote the new load as the carrier.
  await page.getByRole("button", { name: "Try the carrier side" }).click();
  await expect(page).toHaveURL(/\?demo=carrier$/);
  await expect(
    page.locator(".market-listing").filter({ hasText: "Granite State" }),
  ).toBeVisible();
  await page.locator(".market-listing").filter({ hasText: "Boston" }).click();
  await expect(page.getByText("Pickup: 1 Test St")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Submit a quote", exact: true })
    .click();
  for (const [label, value] of [
    ["Carrier / LLC name", "Demo Carrier LLC"],
    ["Your quote (USD)", "650"],
    ["Carrier contact name", "Demo Driver"],
    ["Carrier contact email", "driver@example.com"],
    ["Carrier contact phone", "555-010-2000"],
  ])
    await page.getByLabel(label, { exact: true }).fill(value);
  await page
    .getByRole("button", { name: "Review request", exact: true })
    .click();
  await page.getByRole("button", { name: "Send request to business" }).click();
  await expect(
    page.getByText("Request sent to the business.", { exact: false }),
  ).toBeVisible();
  // Back to the business side to confirm that carrier.
  await page.getByRole("button", { name: "Try the business side" }).click();
  await nav.getByRole("button", { name: "Load board" }).click();
  await page.locator(".market-listing").filter({ hasText: "Boston" }).click();
  await expect(page.getByText("Demo Carrier LLC · $650.00")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Confirm carrier booking" }).click();
  await expect(
    page.getByText("Carrier confirmed.", { exact: false }),
  ).toBeVisible();
  // The carrier now sees the private pickup details and the job.
  await page.getByRole("button", { name: "Try the carrier side" }).click();
  await nav.getByRole("button", { name: "My jobs", exact: true }).click();
  await page.locator(".market-listing").filter({ hasText: "Boston" }).click();
  await expect(page.getByText("Pickup: 1 Test St")).toBeVisible();
  expect(external).toEqual([]);
});

test("reset restores sample data and exit returns to sign-in", async ({
  page,
}) => {
  await page.goto("/?demo=business");
  const added = page.locator(".shipment-row").filter({ hasText: "Omaha" });
  await expect(added).toHaveCount(0);
  await page.getByRole("button", { name: "New shipment", exact: true }).click();
  await page.getByLabel("Pickup location").fill("Denver, CO");
  await page.getByLabel("Delivery location").fill("Omaha, NE");
  await page.getByLabel("Pickup date").fill(sampleDate(1));
  await page.getByLabel("Delivery date").fill(sampleDate(2));
  await page.getByRole("button", { name: "Create shipment draft" }).click();
  await expect(added).toHaveCount(1);
  await page.reload();
  await expect(added).toHaveCount(1);
  await page.getByRole("button", { name: "Reset demo" }).click();
  await expect(added).toHaveCount(0);
  await page.getByRole("button", { name: "Exit demo" }).click();
  await expect(page).not.toHaveURL(/demo=/);
  await expect(
    page.getByRole("button", { name: "I ship freight" }),
  ).toBeVisible();
});

test("the demo never shows admin tools or real-account banking", async ({
  page,
}) => {
  await page.goto("/?demo=business");
  await expect(page.getByRole("button", { name: "Admin Login" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Billing", exact: true }).click();
  await expect(page.getByText("It isn’t available in the demo.")).toBeVisible();
  await expect(page.getByText("Business · Demo plan")).toBeVisible();
});

test("an unknown demo value falls back to normal sign-in", async ({ page }) => {
  await page.goto("/?demo=admin");
  await expect(
    page.getByRole("region", { name: "Demo", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "I ship freight" }),
  ).toBeVisible();
});
