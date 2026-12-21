# Glimpse Venue

**Turn tours into bookings.** Show couples themselves at a venue using personalized previews and a private gallery. Give venue teams views, shares and date-link clicks to inform follow-up. Do not promise a conversion increase or guaranteed bookings.

## Messaging rule

Lead with the product and the venue's business outcome, never "AI" or "AI-powered". Use personalized previews, private galleries, motion reels and follow-up. This applies to landing copy, pricing, metadata, social cards, tour cards and outreach. Keep plain-language disclosures that previews are digitally generated, not photographs of an actual event, and preserve both partners' consent. Internal provider names, technical settings and asset provenance remain accurate.

## Identity

Use `GlimpseVenueLogo` in React. The paired arches in `lib/brand/src/glimpse.ts`
also appear in the browser icon, email lockups and reel. Use the Glimpse Venue
name in the product. Dreemer Inc. is the corporate owner in the privacy notice.
Keep previously published artwork available at its original URLs for older mail.

## Web palette and typography

The venue layer in `artifacts/wedding-app/src/styles/venue.css` uses dusk
`#191C16`, paper `#FAF8F0`, olive `#535C3B`, pollen `#E6EBAA` and chalk
`#FFFDF6`. Instrument Serif sets the wordmark and large invitations.
Figtree sets body copy, controls and the spaced Venue label.
Shared web, email and reel roles are in `lib/brand/src/tokens.ts`.
Regenerate browser and email exports with `build:venue` using Playwright
Chromium or set `CHROMIUM_PATH` to an installed Chromium executable.

## Media and behavior

Knotting Hill Place is an example venue, not a claimed customer or partner. The user confirmed permission for public use of the official photos and AI video derived from them. Credits remain visible; sources, prompts and generation status are in `docs/venue-cinema-assets.md`.

The before/after couple is an OpenAI-generated fictional example, not a captured customer result. The sales workspace uses labelled sample data. A branded customer motion reel is assembled from the generated gallery stills; do not describe that existing product feature as premium generative video.

The landing-film player is muted, inline, poster-first, pausable, and stops off-screen/in hidden tabs. Reduced-motion and data-saving users are not auto-played. A generated film is not enabled until its actual file has passed visual inspection. Never substitute an animated slideshow and label it premium generated video.

## Archived direction — November 22, 2026

The former landing used architectural dusk: deep plum `#241039`, scene surface `#382052`, lilac `#ded1f0`, amber `#ffc786` and peach `#ffbca3`. Upright Manrope remains readable; no italic headline pairing, technology branding or invented customer proof. The original venue photo is available alongside its clearly disclosed lighting visualization. The interactive comparison is the primary product demonstration; no decorative continuous animation or scroll hijacking. Pricing, privacy and signup inherit quiet lilac/plum surfaces.

## Rebuild and verify

```sh
pnpm --filter @workspace/brand run build
pnpm --filter @workspace/brand run build:venue
pnpm run typecheck
pnpm run test
pnpm run test:reel-encode
pnpm run smoke:security
pnpm run build
```

Check 360, 375, 768 and 1440px layouts, keyboard comparison control, plan selection and CTA routes. Decode the whole video and check actual browser playback. Do not claim physical mobile or field performance verification from a desktop viewport test.

Supabase bucket names and all customer-data/auth/outreach safeguards are outside this visual redesign. Do not rename buckets or relax guards to ship the page.
