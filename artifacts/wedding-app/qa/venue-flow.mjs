/** Run against dev:ui-fixture only. No real accounts, uploads or renders. */
import assert from "node:assert/strict";
import path from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const port = Number(process.argv[2] || "8082");
const base = `http://127.0.0.1:${port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (res) => {
    if (res.status() >= 400) console.log(res.status(), new URL(res.url()).pathname);
  });
  const testId = (key) => page.getByTestId(key);
  let uploads = 0;
  let submitted;
  await page.route("**/api/storage/uploads/request-url", (route) => {
    const id = ++uploads;
    return route.fulfill({ json: { uploadURL: `${base}/fake/${id}`, objectPath: `/objects/uploads/${id}` } });
  });
  await page.route("**/fake/*", (route) => route.fulfill({ status: 200, body: "" }));
  await page.route("**/api/venues/willow/sessions", (route) => {
    submitted = route.request().postDataJSON();
    return route.fulfill({ json: { shareToken: "demo", id: 123 }, status: 201 });
  });
  for (const width of [1440, 768, 375, 360]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(base + "/venue");
    await testId("venue-hero-register").waitFor();
    await page.getByRole("button", { name: "Venue", exact: true }).click();
    assert.equal(
      await page.getByRole("button", { name: "Venue", exact: true }).getAttribute("aria-pressed"),
      "true",
    );
    await page.getByRole("button", { name: "View examples" }).click();
    await page.keyboard.press("ArrowRight");
    await page.getByText("First dance", { exact: false }).first().waitFor();
    await page.keyboard.press("Escape");
    await testId("venue-hero-register").click();
    await testId("venue-name-input").waitFor();
    await page.goto(base + "/dashboard");
    await page.getByRole("button", { name: "All steps" }).click();
    await page.getByRole("button", { name: "Next step" }).click();
    await page.goto(base + "/dreemer");
    await page.waitForURL(base + "/");
    await page.getByRole("link", { name: "Glimpse Venue home" }).first().waitFor();
    assert.match(await page.title(), /^Glimpse Venue/);
    assert.doesNotMatch(await page.locator("body").innerText(), /Dreemer|Glimpse Bridal/i);
    assert.equal(await page.locator('a[href*="glimpsebridal"],a[href="/dreemer"]').count(), 0);
    assert.equal(await page.getByRole("link", { name: "Find my gallery" }).getAttribute("href"), "/find-my-gallery");
    await testId("venue-hero-register").waitFor();
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  // Start with an empty photo library. A single unclassified upload must
  // enable invitations and take a couple through the regular render flow.
  let reference;
  let registration;
  await page.route("**/api/venues/willow/media", (route) => {
    if (route.request().method() === "POST") {
      registration = route.request().postDataJSON();
      reference = { ...registration, venueId: 1, id: 27, coverage: "general", createdAt: new Date().toISOString() };
      return route.fulfill({ status: 201, json: reference });
    }
    return route.fulfill({ json: { media: reference ? [reference] : [] } });
  });
  await page.goto(base + "/dashboard?venue=willow#photos");
  await testId("venue-photo-input").setInputFiles(path.resolve(import.meta.dirname, "../public/brand/villa-960.webp"));
  assert.equal(await page.locator(".upload-queue select").count(), 0);
  await testId("venue-photos-upload").click();
  await testId("venue-photo-library").waitFor();
  assert.equal(await testId("venue-photo-library").locator("img").count(), 1);
  assert.deepEqual(registration, { objectKey: "/objects/uploads/1", displayOrder: 0 });
  await testId("venue-share-link").click();
  await testId("invite-email").waitFor();
  const uploadLink = await testId("couple-link-open").getAttribute("href");
  assert.equal(uploadLink, base + "/preview/willow");
  const email = new URL(await testId("invite-email").getAttribute("href"));
  const sms = await testId("invite-text").getAttribute("href");
  assert.equal(email.protocol, "mailto:");
  assert.match(sms, /^sms:/);
  for (const draft of [email.searchParams.get("body"), decodeURIComponent(sms)]) {
    assert.ok(draft.includes(uploadLink));
    assert.match(draft, /The Willow House/);
    assert.match(draft, /video/);
    assert.doesNotMatch(draft, /shareToken|uploadToken|@example/);
  }
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  uploads = 0;
  await page.route("**/api/venues/willow", async (route) => {
    const response = await route.fetch();
    const venue = await response.json();
    await route.fulfill({ response, json: { ...venue, media: [reference] } });
  });
  await page.goto(uploadLink);
  await testId("couple-photo-input").setInputFiles(
    ["compare-couple", "villa-960"].map((name) =>
      path.resolve(import.meta.dirname, `../public/brand/${name}.webp`),
    ),
  );
  await testId("choose-style-button").click();
  await testId("reel-candid").check();
  await testId("reel-height").selectOption("-15");
  await testId("style-couple-email").fill("example@example.test");
  assert.ok(await testId("generate-button").isDisabled());
  await testId("couple-consent").check();
  await testId("style-back-button").click();
  await testId("remove-couple-photo-0").click();
  assert.ok(await testId("choose-style-button").isDisabled());
  await testId("couple-photo-input").setInputFiles(
    path.resolve(import.meta.dirname, "../public/brand/compare-couple.webp"),
  );
  await testId("choose-style-button").click();
  assert.ok(!(await testId("couple-consent").isChecked()));
  assert.equal(await testId("reel-height").inputValue(), "");
  assert.ok(await testId("reel-candid").isChecked());
  await testId("reel-height").selectOption("-12");
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  assert.equal(uploads, 0);
  await testId("couple-consent").check();
  await testId("generate-button").click();
  await page.waitForURL("**/v/demo");
  await page.getByRole("button", { name: "Show image 3", exact: true }).click();
  assert.equal(
    await page.getByRole("button", { name: "Show image 3", exact: true }).getAttribute("aria-pressed"),
    "true",
  );
  await testId("venue-contact-cta").waitFor();
  assert.equal(uploads, 2);
  assert.equal(submitted.reelDirection, "candid");
  assert.equal(submitted.heightDifferenceCm, -12);
  assert.equal(submitted.consent, true);
  assert.equal(submitted.couplePhotoKeys.length, 2);
  assert.equal(submitted.createdVia, "couple_link");
  // Only the owner venue response can authorize this display. The organization
  // stays on an expired trial with no credits for all the following screens.
  await page.route("**/api/org", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    json.organization.creditsBalance = 0;
    Object.assign(json.organization.trial, { daysLeft: 0, expired: true, creditsRemaining: 0 });
    await route.fulfill({ response, json });
  });
  await page.setViewportSize({ width: 1300, height: 850 });
  await page.goto(base + "/dashboard/willow");
  await testId("dash-credits").waitFor();
  assert.equal(await testId("dash-credits").innerText(), "0");
  await testId("dash-credits-upgrade").waitFor();
  assert.equal(await testId("invite-email").count(), 0);

  await page.route("**/api/venues/willow/dashboard", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    json.venue.unlimitedCredits = true;
    await route.fulfill({ response, json });
  });
  await page.reload();
  await testId("dash-credits").waitFor();
  assert.equal(await testId("dash-credits").innerText(), "Unlimited");
  assert.equal(await testId("dash-credits-upgrade").count(), 0);
  await testId("dash-tab-billing").click();
  await page.getByText("Unlimited credits", { exact: true }).waitFor();
  assert.equal(await testId("plan-cards").count(), 0);
  await testId("dash-tab-new").click();
  await testId("owner-start-gallery").waitFor();
  await page.setViewportSize({ width: 360, height: 850 });
  await page.goto(base + "/dashboard/tour/willow");
  await page.getByLabel("Unlimited credits", { exact: true }).waitFor();
  await testId("tour-photo-input").setInputFiles(
    ["compare-couple", "villa-960"].map((name) =>
      path.resolve(import.meta.dirname, `../public/brand/${name}.webp`),
    ),
  );
  await testId("reel-quiet").check();
  await testId("reel-height").selectOption("0");
  await testId("tour-consent-input").check();
  await page.getByRole("button", { name: "Remove couple photo 1" }).click();
  assert.equal(await testId("reel-height").inputValue(), "");
  assert.ok(!(await testId("tour-consent-input").isChecked()));
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log("Venue onboarding, comparison, venue-only navigation, single-photo invitations, unlimited credits, couple flow and tour capture passed.");
} finally {
  await browser.close();
}
