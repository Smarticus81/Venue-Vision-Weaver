import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), "utf8");

test("the venue pitch demonstrates the outcome and identifies generated previews", () => {
  const hero = read("../components/landing/Hero.tsx");
  assert.match(hero, /Your venue\.[\s\S]*Their wedding\./);
  assert.match(hero, /Digital preview/);
  assert.match(hero, /check their date/);
  assert.match(read("../pages/VenueLandingPage.tsx"), /venue-trial-register/);
});

test("plain-language disclosures and both-partner consent remain", () => {
  const couple = read("../pages/CouplePage.tsx");
  assert.match(couple, /We both agree\./);
  assert.match(couple, /data-testid="couple-consent"/);
  assert.match(couple, /digitally create images and a video/);
  assert.match(read("../pages/GallerySharePage.tsx"), /Digital preview at/);
  assert.match(read("../pages/PrivacyPage.tsx"), /OpenAI and Google/);
});

test("public copy describes previews without technology labels", () => {
  const app = new URL("../../", import.meta.url);
  const pages = ["index.html"];
  for (const dir of ["src/", "public/"]) {
    for (const file of readdirSync(new URL(dir, app), { recursive: true })) {
      if (/\.(tsx?|html|webmanifest|json|vtt|txt|svg)$/i.test(file) && !file.includes(".test.")) {
        pages.push(dir + file);
      }
    }
  }
  for (const page of pages) {
    const source = readFileSync(new URL(page, app), "utf8");
    assert.doesNotMatch(source, /\b(?:ai|artificial[\s-]+intelligence)\b/i, page);
  }
});
