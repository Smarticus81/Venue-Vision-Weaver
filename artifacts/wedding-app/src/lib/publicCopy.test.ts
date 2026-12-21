import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), "utf8");

test("the venue pitch demonstrates the outcome and identifies generated previews", () => {
  const hero = read("../components/landing/Hero.tsx");
  assert.match(hero, /Your venue\.[\s\S]*Their wedding\./);
  assert.match(hero, /AI preview/);
  assert.match(hero, /check their date/);
  assert.match(read("../pages/VenueLandingPage.tsx"), /venue-trial-register/);
});

test("plain-language disclosures and both-partner consent remain", () => {
  const couple = read("../pages/CouplePage.tsx");
  assert.match(couple, /We both agree\./);
  assert.match(couple, /data-testid="couple-consent"/);
  assert.match(couple, /make AI images and a video/);
  assert.match(read("../pages/GallerySharePage.tsx"), /AI preview, imagined at/);
  assert.match(read("../pages/PrivacyPage.tsx"), /OpenAI and Google/);
});
