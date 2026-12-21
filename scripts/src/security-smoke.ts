import assert from "node:assert/strict";
import fs from "node:fs";
import sharp from "sharp";

const uploadTokenModule = (await import(
  new URL("../../artifacts/api-server/src/lib/uploadToken.ts", import.meta.url).href
)) as {
  createCoupleUploadToken: (venueSlug: string, now?: number) => string;
  verifyCoupleUploadToken: (token: string, venueSlug: string, now?: number) => boolean;
};

const { createCoupleUploadToken, verifyCoupleUploadToken } = uploadTokenModule;

const objectAccessModule = (await import(
  new URL("../../artifacts/api-server/src/lib/objectAccess.ts", import.meta.url).href
)) as {
  canReadVenueMediaReference: (params: {
    publicVenueSlug?: string | null;
    venueSlug: string;
    callerOrgId?: number | null;
    venueOrganizationId?: number | null;
  }) => boolean;
};

const { canReadVenueMediaReference } = objectAccessModule;

const venueMediaCoverageModule = (await import(
  new URL("../../artifacts/api-server/src/lib/venueMediaCoverage.ts", import.meta.url).href
)) as {
  VENUE_MEDIA_COVERAGES: readonly string[];
  venueMediaCoverageStatus: (media: Array<{ coverage?: string | null }>) => {
    ready: boolean;
    missing: string[];
  };
  preferredVenueCoveragesForScene: (sceneId: string) => string[];
};

const {
  VENUE_MEDIA_COVERAGES,
  venueMediaCoverageStatus,
  preferredVenueCoveragesForScene,
} = venueMediaCoverageModule;

const venueReferenceSelectorModule = (await import(
  new URL("../../artifacts/api-server/src/lib/venueReferenceSelector.ts", import.meta.url).href
)) as {
  rankVenueReferencesForScene: (
    scene: {
      id: string;
      title: string;
      aspectRatio: "1:1" | "3:4" | "4:3" | "16:9" | "9:16";
      coupleAction: string;
      venueBeat: string;
    },
    venueRefs: Array<{ buffer: Buffer; mimeType: string; coverage?: string | null }>,
  ) => Promise<number[]>;
};

const { rankVenueReferencesForScene } = venueReferenceSelectorModule;

const galleryQualityModule = (await import(
  new URL("../../artifacts/api-server/src/lib/galleryQuality.ts", import.meta.url).href
)) as {
  GalleryQualityError: new (
    message: string,
    report: {
      likenessScore: number;
      partnerOneLikenessScore: number;
      partnerTwoLikenessScore: number;
      partnerIdentitySeparation: boolean;
      venueScore: number;
      compositionScore: number;
      exactlyTwoPartners: boolean;
      facesVisible: boolean;
      extraPeople: boolean;
      textArtifacts: boolean;
      pass: boolean;
      reasons: string[];
    },
    generated: { buffer: Buffer; mimeType: string },
    generatedModel: string,
  ) => Error;
  qualityRetryGuidanceForError: (err: unknown) => string | null;
};

const { GalleryQualityError, qualityRetryGuidanceForError } = galleryQualityModule;

const stillImageModule = (await import(
  new URL("../../artifacts/api-server/src/lib/stillImageClient.ts", import.meta.url).href
)) as {
  configuredImageModels: () => string[];
  generateCinematicStillWithMetadata: (params: {
    prompt: string;
    coupleReference: { buffer: Buffer; mimeType: string };
    coupleReferences?: { buffer: Buffer; mimeType: string }[];
    venueReference: { buffer: Buffer; mimeType: string; coverage?: string | null };
    venueReferences?: { buffer: Buffer; mimeType: string; coverage?: string | null }[];
    aspectRatio: "1:1" | "3:4" | "4:3" | "16:9" | "9:16";
  }) => Promise<{ buffer: Buffer; model: string }>;
};

const { configuredImageModels, generateCinematicStillWithMetadata } = stillImageModule;

const motionReelModule = (await import(
  new URL("../../artifacts/api-server/src/lib/motionReel.ts", import.meta.url).href
)) as {
  assertUsableMotionReel: (buffer: Buffer) => void;
  buildReelTitleCard: (options: { venueName?: string | null }) => Promise<Buffer | null>;
  ffmpegExecutable: () => string;
};

const { assertUsableMotionReel, buildReelTitleCard, ffmpegExecutable } = motionReelModule;

const envValidationModule = (await import(
  new URL("../../artifacts/api-server/src/lib/envValidation.ts", import.meta.url).href
)) as {
  validateProductionEnvironment: (env: Record<string, string | undefined>) => string[];
};

const { validateProductionEnvironment } = envValidationModule;

const httpSecurityModule = (await import(
  new URL("../../artifacts/api-server/src/lib/httpSecurity.ts", import.meta.url).href
)) as {
  allowedCorsOrigins: (env: NodeJS.ProcessEnv) => Set<string>;
  isCorsOriginAllowed: (origin: string | undefined, env: NodeJS.ProcessEnv) => boolean;
};

const { allowedCorsOrigins, isCorsOriginAllowed } = httpSecurityModule;

const rateLimitModule = (await import(
  new URL("../../artifacts/api-server/src/lib/rateLimit.ts", import.meta.url).href
)) as {
  clientKey: (req: {
    ip?: string;
    socket: { remoteAddress?: string };
    headers: Record<string, string | string[] | undefined>;
  }) => string;
};

const { clientKey } = rateLimitModule;

const trustProxyModule = (await import(
  new URL("../../artifacts/api-server/src/lib/trustProxy.ts", import.meta.url).href
)) as {
  trustProxySetting: (env?: NodeJS.ProcessEnv) => boolean | number | string;
};

const { trustProxySetting } = trustProxyModule;

const sessionCleanupModule = (await import(
  new URL("../../artifacts/api-server/src/lib/sessionCleanupConfig.ts", import.meta.url).href
)) as {
  uploadIntentCleanupBatchSize: (env?: NodeJS.ProcessEnv) => number;
};

const { uploadIntentCleanupBatchSize } = sessionCleanupModule;

const sessionVisibilityModule = (await import(
  new URL("../../artifacts/api-server/src/lib/sessionVisibility.ts", import.meta.url).href
)) as {
  canExposeGeneratedAssetsToSharePage: (status: string) => boolean;
  canReadGeneratedAssetWithShareToken: (
    status: string,
    assets: Array<{ assetType: string; displayOrder: number }>,
  ) => boolean;
  hasCompletePublicGalleryAssets: (
    assets: Array<{ assetType: string; displayOrder: number }>,
  ) => boolean;
};

const {
  canExposeGeneratedAssetsToSharePage,
  canReadGeneratedAssetWithShareToken,
  hasCompletePublicGalleryAssets,
} = sessionVisibilityModule;

const referenceQualityModule = (await import(
  new URL("../../artifacts/api-server/src/lib/referenceImageQuality.ts", import.meta.url).href
)) as {
  assertReferenceImageQuality: (params: {
    buffer: Buffer;
    label: string;
    minEdgePx: number;
    profile: "couple" | "venue";
  }) => Promise<{ perceptualHash: string; sharpness: number; brightness: number; contrast: number }>;
  hammingDistance: (a: string, b: string) => number;
};

const { assertReferenceImageQuality, hammingDistance } = referenceQualityModule;

const venueResponseModule = (await import(
  new URL("../../artifacts/api-server/src/lib/venueResponse.ts", import.meta.url).href
)) as {
  ownerVenueResponse: (venue: {
    id: number;
    name: string;
    slug: string;
    tagline: string | null;
    description: string | null;
    ownerEmail: string | null;
    organizationId: number | null;
    contactEmail: string | null;
    contactPhone: string | null;
    websiteUrl: string | null;
    bookingUrl: string | null;
    incentiveText: string | null;
    tourCardDownloadedAt: Date | null;
    websiteImportedAt: Date | null;
    reviewBeforeSend: boolean;
    plan: string;
    creditsBalance: number;
    stripeCustomerId: string | null;
    stripeSubscriptionId: string | null;
    billingPeriodEnd: Date | null;
    createdAt: Date;
  }) => Record<string, unknown>;
};

const { ownerVenueResponse } = venueResponseModule;

const originalEnv = {
  NODE_ENV: process.env.NODE_ENV,
  UPLOAD_TOKEN_SECRET: process.env.UPLOAD_TOKEN_SECRET,
  SESSION_SECRET: process.env.SESSION_SECRET,
  OWNER_SESSION_SECRET: process.env.OWNER_SESSION_SECRET,
  GOOGLE_AI_API_KEY: process.env.GOOGLE_AI_API_KEY,
  GEMINI_API_BASE_URL: process.env.GEMINI_API_BASE_URL,
  GEMINI_IMAGE_MODELS: process.env.GEMINI_IMAGE_MODELS,
  GEMINI_IMAGE_MODEL: process.env.GEMINI_IMAGE_MODEL,
  NANO_BANANA_MODEL: process.env.NANO_BANANA_MODEL,
  GEMINI_IMAGE_FALLBACK_MODELS: process.env.GEMINI_IMAGE_FALLBACK_MODELS,
  IMAGE_MODELS: process.env.IMAGE_MODELS,
  IMAGE_MODEL: process.env.IMAGE_MODEL,
  IMAGE_FALLBACK_MODELS: process.env.IMAGE_FALLBACK_MODELS,
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  OPENAI_API_BASE_URL: process.env.OPENAI_API_BASE_URL,
  OPENAI_IMAGE_SIZE: process.env.OPENAI_IMAGE_SIZE,
  OPENAI_IMAGE_QUALITY: process.env.OPENAI_IMAGE_QUALITY,
  OPENAI_IMAGE_INPUT_FIDELITY: process.env.OPENAI_IMAGE_INPUT_FIDELITY,
  OPENAI_IMAGE_OUTPUT_FORMAT: process.env.OPENAI_IMAGE_OUTPUT_FORMAT,
  FFMPEG_PATH: process.env.FFMPEG_PATH,
};
const originalFetch = globalThis.fetch;

const objectStorageSource = fs.readFileSync(
  new URL("../../artifacts/api-server/src/lib/objectStorage.ts", import.meta.url),
  "utf8",
);
const storageRouteSource = fs.readFileSync(
  new URL("../../artifacts/api-server/src/routes/storage.ts", import.meta.url),
  "utf8",
);
const gallerySessionPipelineSource = fs.readFileSync(
  new URL("../../artifacts/api-server/src/lib/gallerySessionPipeline.ts", import.meta.url),
  "utf8",
);
const rateLimitSource = fs.readFileSync(
  new URL("../../artifacts/api-server/src/lib/rateLimit.ts", import.meta.url),
  "utf8",
);

function restoreEnv(): void {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

function svgImage(label: string): Buffer {
  const filler = "x".repeat(45_000);
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">` +
      `<rect width="1024" height="1024" fill="#f4efe8"/>` +
      `<circle cx="512" cy="420" r="220" fill="#b8955a" opacity="0.55"/>` +
      `<text x="512" y="532" font-size="72" text-anchor="middle" fill="#24211d">${label}</text>` +
      `<!--${filler}-->` +
      `</svg>`,
    "utf8",
  );
}

async function referenceQualityImage(kind: "good" | "dark" | "washed" | "blurry"): Promise<Buffer> {
  if (kind === "dark") {
    return sharp({
      create: {
        width: 1024,
        height: 1024,
        channels: 3,
        background: "#080808",
      },
    })
      .jpeg()
      .toBuffer();
  }
  if (kind === "washed") {
    return sharp({
      create: {
        width: 1024,
        height: 1024,
        channels: 3,
        background: "#fbfbfb",
      },
    })
      .jpeg()
      .toBuffer();
  }

  const cells: string[] = [];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const fill = (x + y) % 2 === 0 ? "#f2eadf" : "#4d3428";
      cells.push(`<rect x="${x * 64}" y="${y * 64}" width="64" height="64" fill="${fill}"/>`);
    }
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">` +
    cells.join("") +
    `<circle cx="512" cy="512" r="190" fill="#c08a6a"/>` +
    `<path d="M330 725 C460 600 560 600 700 725" fill="none" stroke="#1e1714" stroke-width="38" stroke-linecap="round"/>` +
    `</svg>`;
  const image = sharp(Buffer.from(svg)).jpeg();
  return (kind === "blurry" ? image.blur(30) : image).toBuffer();
}

try {
  process.env.NODE_ENV = "test";
  process.env.UPLOAD_TOKEN_SECRET = "test-secret-one";
  delete process.env.SESSION_SECRET;
  delete process.env.OWNER_SESSION_SECRET;
  delete process.env.GEMINI_IMAGE_MODELS;
  delete process.env.GEMINI_IMAGE_MODEL;
  delete process.env.NANO_BANANA_MODEL;
  delete process.env.GEMINI_IMAGE_FALLBACK_MODELS;
  delete process.env.IMAGE_MODELS;
  delete process.env.IMAGE_MODEL;
  delete process.env.IMAGE_FALLBACK_MODELS;
  delete process.env.OPENAI_IMAGE_SIZE;
  delete process.env.OPENAI_IMAGE_QUALITY;
  delete process.env.OPENAI_IMAGE_INPUT_FIDELITY;
  delete process.env.OPENAI_IMAGE_OUTPUT_FORMAT;

  const now = 1_000;
  const slug = "rosewood-estate";
  const token = createCoupleUploadToken(slug, now);

  assert.equal(verifyCoupleUploadToken(token, slug, now), true, "valid upload token");
  assert.equal(
    verifyCoupleUploadToken(token, "other-venue", now),
    false,
    "token is scoped to one venue",
  );
  assert.equal(
    verifyCoupleUploadToken(token, slug, now + 21 * 60 * 1_000),
    false,
    "token expires after the upload window",
  );
  assert.equal(verifyCoupleUploadToken("not-a-token", slug, now), false, "malformed token");

  const [encoded, signature] = token.split(".");
  assert.ok(encoded && signature, "token has payload and signature");
  const tamperedPayload = Buffer.from(`couple:${slug}:999999999`, "utf8").toString("base64url");
  assert.equal(
    verifyCoupleUploadToken(`${tamperedPayload}.${signature}`, slug, now),
    false,
    "tampered payload is rejected",
  );
  assert.equal(
    verifyCoupleUploadToken(`${encoded}.bad-signature`, slug, now),
    false,
    "tampered signature is rejected",
  );

  process.env.UPLOAD_TOKEN_SECRET = "test-secret-two";
  assert.equal(
    verifyCoupleUploadToken(token, slug, now),
    false,
    "secret rotation invalidates old upload tokens",
  );

  assert.equal(
    canReadVenueMediaReference({ publicVenueSlug: slug, venueSlug: slug }),
    true,
    "public venue media reads require the matching venue slug context",
  );
  assert.equal(
    canReadVenueMediaReference({ publicVenueSlug: "other-venue", venueSlug: slug }),
    false,
    "public venue media reads reject mismatched venue slug context",
  );
  assert.equal(
    canReadVenueMediaReference({
      venueSlug: slug,
      callerOrgId: 7,
      venueOrganizationId: 7,
    }),
    true,
    "organization members can read their own org's venue media",
  );
  assert.equal(
    canReadVenueMediaReference({
      venueSlug: slug,
      callerOrgId: 8,
      venueOrganizationId: 7,
    }),
    false,
    "members of other organizations cannot read venue media by object path",
  );
  assert.equal(
    canReadVenueMediaReference({
      venueSlug: slug,
      callerOrgId: 7,
      venueOrganizationId: null,
    }),
    false,
    "org members cannot read media of venues that have no organization",
  );
  assert.deepEqual(
    VENUE_MEDIA_COVERAGES,
    ["exterior", "ceremony", "reception", "detail", "natural_light"],
    "venue media coverage contract captures the five required venue reference roles",
  );
  assert.equal(
    venueMediaCoverageStatus(VENUE_MEDIA_COVERAGES.map((coverage) => ({ coverage }))).ready,
    true,
    "venue media coverage is ready only when every required role is present",
  );
  assert.deepEqual(
    venueMediaCoverageStatus([
      { coverage: "exterior" },
      { coverage: "ceremony" },
      { coverage: "reception" },
      { coverage: "detail" },
    ]).missing,
    ["natural_light"],
    "venue media coverage reports the specific missing reference role",
  );
  assert.deepEqual(
    preferredVenueCoveragesForScene("grand-venue").slice(0, 3),
    ["exterior", "ceremony", "reception"],
    "grand venue scenes prioritize broad venue anchor coverage before visual fallback ranking",
  );
  const originalGoogleKeyForSelector = process.env.GOOGLE_AI_API_KEY;
  const originalGeminiKeyForSelector = process.env.GEMINI_API_KEY;
  delete process.env.GOOGLE_AI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const shuffledVenueRefs = [
      { buffer: Buffer.from("detail"), mimeType: "image/jpeg", coverage: "detail" },
      { buffer: Buffer.from("reception"), mimeType: "image/jpeg", coverage: "reception" },
      { buffer: Buffer.from("exterior"), mimeType: "image/jpeg", coverage: "exterior" },
      { buffer: Buffer.from("natural"), mimeType: "image/jpeg", coverage: "natural_light" },
      { buffer: Buffer.from("ceremony"), mimeType: "image/jpeg", coverage: "ceremony" },
    ];
    assert.deepEqual(
      (
        await rankVenueReferencesForScene(
          {
            id: "grand-venue",
            title: "Grand Venue",
            aspectRatio: "16:9",
            coupleAction: "Wide architecture with couple",
            venueBeat: "The venue dominates the frame.",
          },
          shuffledVenueRefs,
        )
      ).slice(0, 4),
      [2, 4, 1, 3],
      "venue reference selector fallback ranks shuffled media by scene-specific coverage metadata",
    );
  } finally {
    if (originalGoogleKeyForSelector === undefined) {
      delete process.env.GOOGLE_AI_API_KEY;
    } else {
      process.env.GOOGLE_AI_API_KEY = originalGoogleKeyForSelector;
    }
    if (originalGeminiKeyForSelector === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalGeminiKeyForSelector;
    }
  }

  const productionEnv = {
    NODE_ENV: "production",
    PORT: "5000",
    DATABASE_URL: "postgresql://user:pass@aws-0-us.pooler.supabase.com:5432/postgres?sslmode=require",
    APP_BASE_URL: "https://dreemer.examplevenue.com",
    UPLOAD_TOKEN_SECRET: "long-upload-token-secret",
    SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "sb_service_role_live_key_123",
    CLERK_SECRET_KEY: "sk_live_1234567890abcdef",
    CLERK_PUBLISHABLE_KEY: "pk_live_1234567890abcdef",
    CLERK_WEBHOOK_SIGNING_SECRET: "whsec_1234567890abcdef",
    CONTROL_PLANE_OPERATOR_EMAILS: "ops@examplevenue.com,founder@examplevenue.com",
    STRIPE_SECRET_KEY: "sk_live_1234567890abcdef",
    STRIPE_WEBHOOK_SECRET: "whsec_1234567890abcdef",
    STRIPE_PRICE_STARTER_MONTHLY: "price_123starter",
    STRIPE_PRICE_GROWTH_MONTHLY: "price_123growth",
    STRIPE_PRICE_CREDIT_PACK_10: "price_123pack10",
    RESEND_API_KEY: "re_live_real",
    EMAIL_FROM: "Dreemer <noreply@examplevenue.com>",
    OPENAI_API_KEY: "sk-proj-production-like-key-123",
    GOOGLE_AI_API_KEY: "AIzaProductionLikeKey123",
    IMAGE_MODEL: "gpt-image-2.6-sunburst",
    IMAGE_FALLBACK_MODELS: "gpt-image-2.6-flare,gemini-3-pro-image",
    OPENAI_IMAGE_QUALITY: "high",
    GEMINI_QUALITY_MODEL: "gemini-helium",
    GEMINI_IMAGE_SIZE: "2K",
    GALLERY_FRAME_ATTEMPTS: "4",
    GALLERY_QUALITY_GATE: "on",
    GENERATED_IMAGE_MIN_EDGE_PX: "1024",
    GENERATED_IMAGE_MIN_CONTRAST: "8",
    GENERATED_IMAGE_MIN_SHARPNESS: "6",
  };
  assert.deepEqual(
    validateProductionEnvironment(productionEnv),
    [],
    "complete production environment passes startup readiness validation",
  );

  const clerklessProductionEnv = {
    ...productionEnv,
    CLERK_SECRET_KEY: "",
    CLERK_PUBLISHABLE_KEY: "",
    CLERK_WEBHOOK_SIGNING_SECRET: "",
  };
  const clerklessErrors = validateProductionEnvironment(clerklessProductionEnv);
  for (const expected of [
    "CLERK_SECRET_KEY must be set",
    "CLERK_WEBHOOK_SIGNING_SECRET must be set",
    "CLERK_PUBLISHABLE_KEY (or VITE_CLERK_PUBLISHABLE_KEY) must be set",
  ]) {
    assert.ok(
      clerklessErrors.includes(expected),
      `production boot refuses to start without Clerk (owner sign-in and billing are Clerk-gated): ${expected}`,
    );
  }

  assert.ok(
    validateProductionEnvironment({ ...productionEnv, CONTROL_PLANE_OPERATOR_EMAILS: "" }).includes(
      "CONTROL_PLANE_OPERATOR_EMAILS must be set",
    ),
    "production boot requires an explicit control-plane operator allowlist",
  );
  assert.ok(
    validateProductionEnvironment({
      ...productionEnv,
      CONTROL_PLANE_OPERATOR_EMAILS: "ops@examplevenue.com,not-an-email",
    }).some((error) => error.includes("CONTROL_PLANE_OPERATOR_EMAILS must be comma-separated email addresses")),
    "operator allowlist entries must all be email addresses",
  );
  assert.ok(
    validateProductionEnvironment({ ...productionEnv, XAI_API_KEY: "xai-live-key-123" }).includes(
      "RESEND_WEBHOOK_SECRET must be set when XAI_API_KEY enables the control plane",
    ),
    "a live control plane (outreach can email real people) requires verifiable Resend webhooks",
  );
  assert.deepEqual(
    validateProductionEnvironment({
      ...productionEnv,
      XAI_API_KEY: "xai-live-key-123",
      RESEND_WEBHOOK_SECRET: "whsec_resendsecret123",
    }),
    [],
    "a live control plane with a Resend webhook secret passes startup validation",
  );

  const testKeyClerkEnv = {
    ...productionEnv,
    CLERK_SECRET_KEY: "sk_test_1234567890abcdef",
    CLERK_PUBLISHABLE_KEY: "pk_test_1234567890abcdef",
  };
  assert.deepEqual(
    validateProductionEnvironment(testKeyClerkEnv),
    [],
    "Clerk development-instance keys are accepted so staging deploys can boot",
  );

  const brokenProductionEnv = {
    ...productionEnv,
    APP_BASE_URL: "http://localhost:5000",
    GOOGLE_AI_API_KEY: "",
    GEMINI_API_KEY: "",
    SUPABASE_URL: "https://YOUR-PROJECT.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
    GALLERY_QUALITY_GATE: "off",
    GALLERY_MIN_LIKENESS_SCORE: "0.6",
    GALLERY_MIN_PARTNER_LIKENESS_SCORE: "0.6",
    GALLERY_MIN_VENUE_SCORE: "0.6",
    GALLERY_MIN_COMPOSITION_SCORE: "0.6",
    GALLERY_FRAME_ATTEMPTS: "1",
    GENERATED_IMAGE_MIN_EDGE_PX: "512",
    GENERATED_IMAGE_MIN_CONTRAST: "2",
    GENERATED_IMAGE_MIN_SHARPNESS: "2",
    OPENAI_API_KEY: "",
    IMAGE_MODEL: "gemini-2.5-flash-image",
    IMAGE_FALLBACK_MODELS: "gpt-image-2.6-flare",
    OPENAI_IMAGE_QUALITY: "ultra",
    GEMINI_QUALITY_MODEL: "gemini-2.5-flash",
    GEMINI_IMAGE_SIZE: "2k",
    GEMINI_API_BASE_URL: "https://generativelanguage.googleapis.com/v1",
    EMAIL_FROM: "Dreemer <onboarding@resend.dev>",
    CLERK_SECRET_KEY: "not-a-clerk-secret",
    CLERK_PUBLISHABLE_KEY: "not-a-clerk-publishable-key",
    STRIPE_SECRET_KEY: "sk_test_placeholder",
    STRIPE_PRICE_STARTER_MONTHLY: "price_starter",
  };
  const envErrors = validateProductionEnvironment(brokenProductionEnv);
  assert.ok(
    envErrors.some((error) => error.includes("APP_BASE_URL must use https")),
    "production env rejects localhost/non-https public URLs",
  );
  assert.ok(
    envErrors.some((error) => error.includes("GOOGLE_AI_API_KEY or GEMINI_API_KEY")),
    "production env requires Gemini credentials",
  );
  assert.ok(
    envErrors.some((error) => error.includes("Configure Supabase storage")),
    "production env requires private object storage",
  );
  assert.ok(
    envErrors.some((error) => error.includes("SUPABASE_URL")),
    "production env rejects placeholder Supabase project URLs",
  );
  assert.ok(
    envErrors.some((error) => error.includes("CLERK_SECRET_KEY must be a Clerk secret key")),
    "production env rejects malformed Clerk secret keys when set",
  );
  assert.ok(
    envErrors.some((error) => error.includes("CLERK_PUBLISHABLE_KEY")),
    "production env rejects malformed Clerk publishable keys when set",
  );
  assert.ok(
    envErrors.some((error) => error.includes("live Stripe secret key")),
    "production env requires live Stripe secret keys",
  );
  assert.ok(
    envErrors.some((error) => error.includes("STRIPE_PRICE_STARTER_MONTHLY")),
    "production env rejects fake Stripe price labels",
  );
  assert.ok(
    envErrors.some((error) => error.includes("GALLERY_QUALITY_GATE")),
    "production env keeps automated quality review enabled",
  );
  assert.ok(
    envErrors.some((error) => error.includes("must start with gpt-image-2.6-sunburst")),
    "production env requires the precision gpt-image model first for likeness quality",
  );
  assert.ok(
    envErrors.some((error) =>
      error.includes("supported GPT Image or Gemini image models"),
    ),
    "production env rejects lower-reference image fallbacks",
  );
  assert.ok(
    envErrors.some((error) => error.includes("OPENAI_API_KEY must be set")),
    "production env requires an OpenAI key when the chain renders with gpt-image models",
  );
  assert.ok(
    envErrors.some((error) => error.includes("OPENAI_IMAGE_QUALITY must be one of")),
    "production env rejects unsupported gpt-image quality settings",
  );
  assert.ok(
    envErrors.some((error) => error.includes("GALLERY_MIN_LIKENESS_SCORE")),
    "production env refuses weakened overall likeness thresholds",
  );
  assert.ok(
    envErrors.some((error) => error.includes("GALLERY_MIN_PARTNER_LIKENESS_SCORE")),
    "production env refuses weakened per-partner likeness thresholds",
  );
  assert.ok(
    envErrors.some((error) => error.includes("GALLERY_MIN_VENUE_SCORE")),
    "production env refuses weakened venue preservation thresholds",
  );
  assert.ok(
    envErrors.some((error) => error.includes("GALLERY_FRAME_ATTEMPTS")),
    "production env requires enough retries for likeness repair",
  );
  assert.ok(
    envErrors.some((error) => error.includes("GENERATED_IMAGE_MIN_EDGE_PX")),
    "production env requires high-resolution generated images",
  );
  assert.ok(
    envErrors.some((error) => error.includes("GENERATED_IMAGE_MIN_CONTRAST")),
    "production env requires a generated-image contrast floor",
  );
  assert.ok(
    envErrors.some((error) => error.includes("GENERATED_IMAGE_MIN_SHARPNESS")),
    "production env requires a generated-image sharpness floor",
  );
  assert.ok(
    envErrors.some((error) => error.includes("GEMINI_QUALITY_MODEL")),
    "production env requires a Pro quality judge",
  );
  assert.ok(
    envErrors.some((error) => error.includes("v1beta Gemini API")),
    "production env rejects v1 Gemini API base URLs that lack image generation config",
  );

  const corsEnv = {
    NODE_ENV: "production",
    APP_BASE_URL: "https://dreemer.examplevenue.com",
    RAILWAY_PUBLIC_DOMAIN: "dreemer-production.up.railway.app",
    CORS_ALLOWED_ORIGINS: "https://admin.examplevenue.com, https://kiosk.examplevenue.com/path",
  } as NodeJS.ProcessEnv;
  assert.deepEqual(
    [...allowedCorsOrigins(corsEnv)].sort(),
    [
      "https://admin.examplevenue.com",
      "https://dreemer-production.up.railway.app",
      "https://dreemer.examplevenue.com",
      "https://kiosk.examplevenue.com",
    ],
    "CORS allowlist normalizes configured production origins",
  );
  assert.equal(
    isCorsOriginAllowed("https://dreemer.examplevenue.com", corsEnv),
    true,
    "production CORS allows the configured public app origin",
  );
  assert.equal(
    isCorsOriginAllowed("https://evil.example", corsEnv),
    false,
    "production CORS rejects untrusted browser origins",
  );
  assert.equal(
    isCorsOriginAllowed(undefined, corsEnv),
    true,
    "production CORS still allows same-origin/server-to-server requests without an Origin header",
  );
  assert.equal(
    isCorsOriginAllowed("https://evil.example", { NODE_ENV: "development" } as NodeJS.ProcessEnv),
    true,
    "development CORS stays permissive for local tooling",
  );
  assert.equal(
    clientKey({
      ip: "10.0.0.7",
      socket: { remoteAddress: "10.0.0.8" },
      headers: { "x-forwarded-for": "203.0.113.1, 198.51.100.2" },
    }),
    "10.0.0.7",
    "rate limiting uses Express trusted client IP instead of spoofable forwarded headers",
  );
  assert.equal(
    clientKey({
      ip: "::ffff:192.0.2.10",
      socket: {},
      headers: {},
    }),
    "192.0.2.10",
    "rate limiting normalizes IPv4-mapped IPv6 client addresses",
  );
  assert.equal(
    trustProxySetting({ NODE_ENV: "production", RAILWAY_PUBLIC_DOMAIN: "dreemer.up.railway.app" } as NodeJS.ProcessEnv),
    1,
    "Railway production deployments trust exactly one proxy hop for req.ip",
  );
  assert.equal(
    trustProxySetting({ TRUST_PROXY: "2" } as NodeJS.ProcessEnv),
    2,
    "TRUST_PROXY can override proxy hop count explicitly",
  );
  assert.equal(
    uploadIntentCleanupBatchSize({} as NodeJS.ProcessEnv),
    100,
    "expired upload-intent cleanup defaults to a bounded batch",
  );
  assert.equal(
    uploadIntentCleanupBatchSize({ UPLOAD_INTENT_CLEANUP_BATCH_SIZE: "2" } as NodeJS.ProcessEnv),
    10,
    "expired upload-intent cleanup refuses dangerously tiny batches",
  );
  assert.equal(
    uploadIntentCleanupBatchSize({ UPLOAD_INTENT_CLEANUP_BATCH_SIZE: "5000" } as NodeJS.ProcessEnv),
    1000,
    "expired upload-intent cleanup caps startup work",
  );
  assert.equal(
    canExposeGeneratedAssetsToSharePage("processing"),
    false,
    "share-token session responses do not expose partial generated assets while processing",
  );
  assert.equal(
    canReadGeneratedAssetWithShareToken("processing", [
      { assetType: "image", displayOrder: 1 },
      { assetType: "image", displayOrder: 2 },
      { assetType: "image", displayOrder: 3 },
      { assetType: "image", displayOrder: 4 },
      { assetType: "video", displayOrder: 0 },
    ]),
    false,
    "share-token object reads reject generated assets until the gallery is ready",
  );
  assert.equal(
    hasCompletePublicGalleryAssets([
      { assetType: "image", displayOrder: 1 },
      { assetType: "image", displayOrder: 2 },
      { assetType: "image", displayOrder: 3 },
      { assetType: "video", displayOrder: 0 },
    ]),
    false,
    "public gallery visibility rejects incomplete V1 asset bundles",
  );
  assert.equal(
    hasCompletePublicGalleryAssets([
      { assetType: "video", displayOrder: 0 },
      { assetType: "image", displayOrder: 1 },
      { assetType: "image", displayOrder: 1 },
      { assetType: "image", displayOrder: 2 },
      { assetType: "image", displayOrder: 3 },
    ]),
    false,
    "public gallery visibility rejects duplicate still display slots",
  );
  assert.equal(
    hasCompletePublicGalleryAssets([
      { assetType: "video", displayOrder: 0 },
      { assetType: "image", displayOrder: 1 },
      { assetType: "image", displayOrder: 2 },
      { assetType: "image", displayOrder: 3 },
      { assetType: "image", displayOrder: 4 },
      { assetType: "image", displayOrder: 4 },
    ]),
    false,
    "public gallery visibility rejects extra stills beyond the four-frame V1 contract",
  );
  assert.equal(
    hasCompletePublicGalleryAssets([
      { assetType: "video", displayOrder: 0 },
      { assetType: "video", displayOrder: 0 },
      { assetType: "image", displayOrder: 1 },
      { assetType: "image", displayOrder: 2 },
      { assetType: "image", displayOrder: 3 },
      { assetType: "image", displayOrder: 4 },
    ]),
    false,
    "public gallery visibility rejects extra reels beyond the single motion reel V1 contract",
  );
  const completeGalleryAssets = [
    { assetType: "video", displayOrder: 0 },
    { assetType: "image", displayOrder: 1 },
    { assetType: "image", displayOrder: 2 },
    { assetType: "image", displayOrder: 3 },
    { assetType: "image", displayOrder: 4 },
  ];
  assert.equal(
    hasCompletePublicGalleryAssets(completeGalleryAssets),
    true,
    "public gallery visibility accepts four stills plus one motion reel",
  );
  const resetStuckSessionSource = fs.readFileSync(
    new URL("../../scripts/reset-stuck-session.cjs", import.meta.url),
    "utf8",
  );
  assert.match(
    resetStuckSessionSource,
    /mode === "ready"[\s\S]*COUNT\(\*\) AS total_assets[\s\S]*asset_type = 'image' AND display_order IN \(1, 2, 3, 4\)[\s\S]*asset_type = 'video' AND display_order = 0[\s\S]*total_assets = 5[\s\S]*required_stills = 4[\s\S]*required_reels = 1/s,
    "manual stuck-session ready reset requires the complete V1 gallery bundle",
  );
  assert.equal(
    canExposeGeneratedAssetsToSharePage("ready"),
    true,
    "share-token session responses expose generated assets after the gallery is ready",
  );
  assert.equal(
    canReadGeneratedAssetWithShareToken("ready", completeGalleryAssets),
    true,
    "share-token object reads allow generated assets after the ready gallery has a complete asset bundle",
  );
  const titleCard = await buildReelTitleCard({ venueName: "Willow & Stone <Estate>" });
  assert.ok(titleCard, "branded motion reel title card is produced when a venue name exists");
  const titleCardMeta = await sharp(titleCard).metadata();
  assert.equal(titleCardMeta.width, 1280, "motion reel title card uses 16:9 HD width");
  assert.equal(titleCardMeta.height, 720, "motion reel title card uses 16:9 HD height");
  await assert.rejects(
    async () => assertUsableMotionReel(Buffer.from("not-an-mp4")),
    /unusably small|valid MP4/,
    "motion reel validator rejects invalid stored video buffers",
  );
  delete process.env.FFMPEG_PATH;
  assert.equal(ffmpegExecutable(), "ffmpeg", "motion reel renderer uses PATH ffmpeg by default");
  process.env.FFMPEG_PATH = "C:/tools/ffmpeg/bin/ffmpeg.exe";
  assert.equal(
    ffmpegExecutable(),
    "C:/tools/ffmpeg/bin/ffmpeg.exe",
    "motion reel renderer honors FFMPEG_PATH for production deployments",
  );
  const creditsSchema = fs.readFileSync(
    new URL("../../lib/db/src/schema/credits.ts", import.meta.url),
    "utf8",
  );
  const bootstrapSql = fs.readFileSync(
    new URL("../../supabase/bootstrap.sql", import.meta.url),
    "utf8",
  );
  const productionPreflightSql = fs.readFileSync(
    new URL("../../supabase/production-v1-preflight.sql", import.meta.url),
    "utf8",
  );
  assert.match(
    creditsSchema,
    /credit_transactions_stripe_event_id_unique[\s\S]*IS NOT NULL/,
    "Drizzle credit schema keeps Stripe event idempotency unique only for non-null event IDs",
  );
  assert.match(
    bootstrapSql,
    /credit_transactions_stripe_event_id_unique[\s\S]*WHERE stripe_event_id IS NOT NULL/i,
    "Supabase bootstrap keeps billing event idempotency unique only for non-null event IDs",
  );
  assert.match(
    bootstrapSql,
    /CREATE TABLE IF NOT EXISTS organizations[\s\S]*clerk_org_id TEXT NOT NULL UNIQUE[\s\S]*credits_balance INTEGER NOT NULL DEFAULT 5[\s\S]*ADD COLUMN IF NOT EXISTS organization_id INTEGER REFERENCES organizations\(id\)/i,
    "Supabase bootstrap provisions the Clerk-backed billing organization and links venues to it",
  );
  assert.match(
    bootstrapSql,
    /generated_assets_object_key_unique[\s\S]*ON generated_assets \(object_key\)[\s\S]*generated_assets_session_slot_unique[\s\S]*ON generated_assets \(session_id, asset_type, display_order\)/i,
    "Supabase bootstrap enforces unique generated asset object keys and one asset per session slot",
  );
  assert.match(
    bootstrapSql,
    /CREATE TABLE IF NOT EXISTS upload_intents[\s\S]*object_key TEXT NOT NULL[\s\S]*venue_id INTEGER NOT NULL REFERENCES venues\(id\)[\s\S]*purpose TEXT NOT NULL[\s\S]*consumed_at TIMESTAMP/i,
    "Supabase bootstrap records authorized upload intents before objects can be attached to venues or sessions",
  );
  assert.match(
    bootstrapSql,
    /CREATE TABLE IF NOT EXISTS venue_media[\s\S]*coverage TEXT NOT NULL DEFAULT 'detail'[\s\S]*ALTER TABLE venue_media[\s\S]*ADD COLUMN IF NOT EXISTS coverage TEXT NOT NULL DEFAULT 'detail'/i,
    "Supabase bootstrap persists required venue photo coverage metadata",
  );
  assert.match(
    bootstrapSql,
    /owner_email TEXT NOT NULL[\s\S]*ALTER TABLE venues[\s\S]*ALTER COLUMN owner_email SET NOT NULL[\s\S]*couple_email TEXT NOT NULL[\s\S]*share_token TEXT NOT NULL UNIQUE[\s\S]*ALTER TABLE couple_sessions[\s\S]*ALTER COLUMN couple_email SET NOT NULL[\s\S]*ALTER COLUMN share_token SET NOT NULL/i,
    "Supabase bootstrap enforces owner email, couple email, and share token nullability required by V1",
  );
  assert.match(
    productionPreflightSql,
    /venues_missing_owner_email[\s\S]*couple_sessions_missing_couple_email[\s\S]*couple_sessions_missing_share_token[\s\S]*duplicate_generated_asset_object_keys[\s\S]*duplicate_generated_asset_session_slots/s,
    "production V1 preflight reports legacy rows that would block required identity and gallery asset constraints",
  );
  assert.match(
    productionPreflightSql,
    /venue_media_missing_or_invalid_coverage[\s\S]*venues_missing_required_media_coverage/s,
    "production V1 preflight reports venues that need explicit media coverage before launch",
  );
  const uploadSchema = fs.readFileSync(
    new URL("../../lib/db/src/schema/uploads.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    uploadSchema,
    /uploadIntentsTable[\s\S]*objectKey: text\("object_key"\)\.notNull\(\)[\s\S]*venueId: integer\("venue_id"\)\.notNull\(\)[\s\S]*purpose: text\("purpose"\)\.notNull\(\)[\s\S]*consumedAt: timestamp\("consumed_at"\)/s,
    "Drizzle schema includes venue-scoped upload intents with purpose and consumed state",
  );
  assert.match(
    objectStorageSource,
    /assertNormalizedUploadObjectPath\(objectPath: string\)[\s\S]*\/objects\\\/uploads[\s\S]*objectPath\.includes\("\.\."\)[\s\S]*objectPath\.includes\("\\\\"\)[\s\S]*invalid private upload object path/s,
    "object storage validates normalized private upload object paths",
  );
  const storageRoute = fs.readFileSync(
    new URL("../../artifacts/api-server/src/routes/storage.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    storageRoute,
    /requireOrgVenue\(req, res, venueSlug\)[\s\S]*verifyCoupleUploadToken\(uploadToken, venueSlug, now\)[\s\S]*uploadIntentCapExceeded\(venueId[\s\S]*db\.insert\(uploadIntentsTable\)\.values\({[\s\S]*objectKey: objectPath[\s\S]*venueId[\s\S]*purpose[\s\S]*contentType[\s\S]*sizeBytes: size[\s\S]*expiresAt/s,
    "upload URL requests authenticate owner/couple context, cap intents per venue, and persist venue-scoped upload intents",
  );
  assert.match(
    storageRouteSource,
    /normalizeObjectEntityPath\(uploadURL\);\s*assertNormalizedUploadObjectPath\(objectPath\);[\s\S]*db\.insert\(uploadIntentsTable\)/s,
    "upload URL route validates normalized object paths before storing upload intents",
  );
  assert.match(
    gallerySessionPipelineSource,
    /normalizeObjectEntityPath\(uploadURL\);\s*assertNormalizedUploadObjectPath\(objectKey\);[\s\S]*fetch\(uploadURL/s,
    "gallery generation validates normalized object paths before uploading generated assets",
  );
  assert.match(
    gallerySessionPipelineSource,
    /selectVenueMediaForGeneration\(media:[\s\S]*for \(const coverage of VENUE_MEDIA_COVERAGES\)[\s\S]*media\.find\(\(item\) => item\.coverage === coverage\)[\s\S]*selected\.slice\(0, MAX_VENUE_REFERENCES_FOR_GALLERY\)[\s\S]*selectVenueMediaForGeneration\(venueMedia\)\.map/s,
    "gallery generation includes one venue media item per required coverage before filling extra reference slots",
  );
  assert.equal(
    /venueMedia\.slice\(0, MAX_VENUE_REFERENCES_FOR_GALLERY\)\.map/.test(gallerySessionPipelineSource),
    false,
    "gallery generation does not pre-slice venue media before preserving required coverage",
  );
  const uploadHookSource = fs.readFileSync(
    new URL("../../lib/object-storage-web/src/use-upload.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    uploadHookSource,
    /MAX_IMAGE_UPLOAD_BYTES = 50 \* 1024 \* 1024[\s\S]*MIN_IMAGE_EDGE_PX = 256[\s\S]*assertValidImageUpload\(file\)[\s\S]*fetch\(`\$\{basePath\}\/uploads\/request-url`/s,
    "shared upload hook validates image type, size, and dimensions before requesting upload URLs",
  );
  const databaseReadinessSource = fs.readFileSync(
    new URL("../../artifacts/api-server/src/lib/databaseReadiness.ts", import.meta.url),
    "utf8",
  );
  // Behaviour, not source text: the readiness contract is exported as data
  // plus pure evaluators, so feed them introspection rows and check verdicts.
  process.env.DATABASE_URL ??= "postgresql://smoke:smoke@localhost:5432/smoke";
  const readiness = (await import(
    new URL("../../artifacts/api-server/src/lib/databaseReadiness.ts", import.meta.url).href
  )) as {
    REQUIRED_DATABASE_TABLES: readonly string[];
    REQUIRED_DATABASE_COLUMNS: Record<string, readonly string[]>;
    REQUIRED_DATABASE_NOT_NULL_COLUMNS: Record<string, readonly string[]>;
    REQUIRED_DATABASE_INDEXES: ReadonlyArray<{
      table: string;
      name?: string;
      label: string;
      requiredFragments: readonly string[];
    }>;
    evaluateMissingTables: (rows: Array<{ table_name: string }>) => string[];
    evaluateMissingColumns: (
      rows: Array<{ table_name: string; column_name: string; is_nullable: "YES" | "NO" }>,
    ) => string[];
    evaluateNullableColumns: (
      rows: Array<{ table_name: string; column_name: string; is_nullable: "YES" | "NO" }>,
    ) => string[];
    evaluateMissingIndexes: (
      rows: Array<{ tablename: string; indexname: string; indexdef: string }>,
    ) => string[];
    evaluateRowLevelSecurity: (rows: Array<{ tablename: string; rowsecurity: boolean }>) => string[];
  };
  for (const table of [
    "organizations",
    "venues",
    "venue_media",
    "upload_intents",
    "couple_sessions",
    "generated_assets",
    "credit_transactions",
    "control_outreach_emails",
    "control_email_suppressions",
  ]) {
    assert.ok(
      readiness.evaluateMissingTables([]).includes(table),
      `database readiness reports a missing ${table} table (upload security, billing and outreach depend on it)`,
    );
  }
  assert.deepEqual(
    readiness.evaluateMissingTables(
      readiness.REQUIRED_DATABASE_TABLES.map((table) => ({ table_name: table })),
    ),
    [],
    "database readiness passes once every required table exists",
  );
  const missingColumnsOnEmptyDb = readiness.evaluateMissingColumns([]);
  for (const column of [
    "organizations.clerk_org_id",
    "venues.organization_id",
    "generated_assets.quality_report",
    "credit_transactions.organization_id",
    "credit_transactions.stripe_event_id",
    "control_outreach_emails.unsubscribe_token",
    "venue_media.coverage",
  ]) {
    assert.ok(
      missingColumnsOnEmptyDb.includes(column),
      `database readiness checks launch-critical organization, billing-ledger, outreach, and gallery metadata columns: ${column}`,
    );
  }
  const nullableFixture = (
    [
      ["organizations", "clerk_org_id"],
      ["venues", "owner_email"],
      ["venue_media", "coverage"],
      ["couple_sessions", "couple_email"],
      ["couple_sessions", "share_token"],
      ["control_outreach_emails", "unsubscribe_token"],
    ] as const
  ).map(([table_name, column_name]) => ({ table_name, column_name, is_nullable: "YES" as const }));
  assert.deepEqual(
    readiness.evaluateNullableColumns(nullableFixture).sort(),
    nullableFixture.map((row) => `${row.table_name}.${row.column_name}`).sort(),
    "database readiness checks launch-critical organization, venue owner, media coverage, session identity, and outreach not-null column constraints",
  );
  const missingIndexesOnEmptyDb = readiness.evaluateMissingIndexes([]);
  for (const label of [
    "organizations.clerk_org_id.unique",
    "venues.slug.unique",
    "upload_intents.object_key.unique",
    "generated_assets.object_key.unique",
    "generated_assets.session_id_asset_type_display_order.unique",
    "credit_transactions.stripe_event_id.partial_unique",
    "control_prospects.email.unique",
    "control_email_suppressions.email.unique",
  ]) {
    assert.ok(
      missingIndexesOnEmptyDb.includes(label),
      `database readiness checks organization, public slug, upload, gallery asset, outreach suppression, and Stripe webhook uniqueness indexes: ${label}`,
    );
  }
  const completeIndexes = readiness.REQUIRED_DATABASE_INDEXES.map((required, index) => ({
    tablename: required.table,
    indexname: required.name ?? `smoke_index_${index}`,
    indexdef: `CREATE ${required.requiredFragments.join(" ")} INDEX`,
  }));
  assert.deepEqual(
    readiness.evaluateMissingIndexes(completeIndexes),
    [],
    "database readiness passes once every required index exists",
  );
  assert.deepEqual(
    readiness.evaluateMissingIndexes(
      completeIndexes.map((index) =>
        index.indexname === "credit_transactions_stripe_event_id_unique"
          ? {
              ...index,
              indexdef:
                "CREATE UNIQUE INDEX credit_transactions_stripe_event_id_unique ON credit_transactions (stripe_event_id)",
            }
          : index,
      ),
    ),
    ["credit_transactions.stripe_event_id.partial_unique"],
    "database readiness rejects a Stripe event-id index that is not partial (WHERE stripe_event_id IS NOT NULL)",
  );
  assert.deepEqual(
    readiness.evaluateRowLevelSecurity([
      { tablename: "venues", rowsecurity: true },
      { tablename: "organizations", rowsecurity: false },
    ]),
    ["organizations"],
    "database readiness reports public tables with row-level security switched off",
  );
  assert.match(
    databaseReadinessSource,
    /missingRequiredDatabaseSchema\(\)[\s\S]*missingRequiredDatabaseTables\(\)[\s\S]*missingRequiredDatabaseColumns\(\)[\s\S]*nullableRequiredDatabaseColumns\(\)[\s\S]*missingRequiredDatabaseIndexes\(\)/s,
    "database readiness exposes a full schema contract for production deployment checks",
  );
  const healthRoute = fs.readFileSync(
    new URL("../../artifacts/api-server/src/routes/health.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    healthRoute,
    /missingRequiredDatabaseSchema\(\)[\s\S]*checks\.database = missingSchema\.length === 0 \? "ok" : "degraded"/s,
    "readiness endpoint degrades when required production database schema items are missing",
  );
  assert.match(
    healthRoute,
    /function productionImageModelChainReady[\s\S]*isProductionImageModelChain\(configuredImageModels\(\)\)[\s\S]*imageModel: productionImageModelChainReady\(\) \? "ok" : "degraded"/s,
    "readiness endpoint degrades when the production image model chain leaves the supported gpt-image / Gemini 3 models",
  );
  const { isProductionImageModelChain } = envValidationModule as unknown as {
    isProductionImageModelChain: (models: readonly string[]) => boolean;
  };
  assert.equal(
    isProductionImageModelChain(["gpt-image-2.6-sunburst", "gpt-image-2.6-flare", "gemini-nano-banana-3"]),
    true,
    "the shared image-chain policy accepts gpt-image-2.6-sunburst first with supported fallbacks",
  );
  for (const chain of [
    ["gemini-3-pro-image", "gpt-image-2.6-sunburst"],
    ["gpt-image-2.6-sunburst", "gemini-2.5-flash-image"],
    ["gpt-image-1"],
  ]) {
    assert.equal(
      isProductionImageModelChain(chain),
      false,
      `the shared image-chain policy (boot validation and /readyz) rejects ${chain.join(",")}`,
    );
  }
  const healthModule = (await import(
    new URL("../../artifacts/api-server/src/routes/health.ts", import.meta.url).href
  )) as {
    readinessTokenMatches: (
      presented: string | string[] | undefined,
      env?: Record<string, string | undefined>,
    ) => boolean;
  };
  const readinessTokenEnv = { READINESS_DETAIL_TOKEN: "readiness-detail-token-0123456789" };
  assert.equal(
    healthModule.readinessTokenMatches("readiness-detail-token-0123456789", readinessTokenEnv),
    true,
    "readiness details open for the exact READINESS_DETAIL_TOKEN",
  );
  assert.equal(
    healthModule.readinessTokenMatches("readiness-detail-token-wrong-value", readinessTokenEnv),
    false,
    "readiness details stay hidden for a wrong token",
  );
  assert.equal(
    healthModule.readinessTokenMatches("short", { READINESS_DETAIL_TOKEN: "short" }),
    false,
    "readiness detail tokens shorter than 16 characters are never accepted",
  );
  assert.equal(
    healthModule.readinessTokenMatches(undefined, readinessTokenEnv),
    false,
    "readiness details stay hidden without a token",
  );
  assert.match(
    healthRoute,
    /readinessDetailAuthorized[\s\S]*readinessTokenMatches\(req\.headers\["x-readiness-token"\]\)[\s\S]*isOperatorRequest\(req\)[\s\S]*withDetails \? \{ \.\.\.data, details \} : data/s,
    "readiness reasons are only returned to operators or token holders",
  );
  {
    const operatorAuth = (await import(
      new URL("../../artifacts/api-server/src/control-plane/operatorAuth.ts", import.meta.url).href
    )) as {
      operatorAccessDecision: (
        email: string,
        env: Record<string, string | undefined>,
      ) => { kind: string; reason?: string };
    };
    const allowlist = { CONTROL_PLANE_OPERATOR_EMAILS: "Ops@Example.com, founder@example.com" };
    assert.equal(
      operatorAuth.operatorAccessDecision("ops@example.com", allowlist).kind,
      "allowed",
      "operators on the allowlist reach the control plane (case-insensitive)",
    );
    assert.equal(
      operatorAuth.operatorAccessDecision("owner@venue.com", allowlist).kind,
      "forbidden",
      "signed-in venue owners who are not on the allowlist are refused",
    );
    assert.equal(
      operatorAuth.operatorAccessDecision("anyone@example.com", { NODE_ENV: "development" }).kind,
      "not_configured",
      "an empty operator allowlist admits nobody (fails closed)",
    );
    assert.equal(
      operatorAuth.operatorAccessDecision("anyone@example.com", {
        NODE_ENV: "production",
        CONTROL_PLANE_DEV_OPEN: "true",
      }).kind,
      "not_configured",
      "CONTROL_PLANE_DEV_OPEN never opens the control plane in production",
    );
    assert.equal(
      operatorAuth.operatorAccessDecision("dev@example.com", {
        NODE_ENV: "development",
        CONTROL_PLANE_DEV_OPEN: "true",
      }).kind,
      "allowed",
      "CONTROL_PLANE_DEV_OPEN=true opens the control plane only on a non-production machine",
    );
    const controlRoutes = ["controlPlane.ts", "controlProspects.ts", "controlGrowth.ts"].map((name) =>
      fs.readFileSync(new URL(`../../artifacts/api-server/src/routes/${name}`, import.meta.url), "utf8"),
    );
    for (const source of controlRoutes) {
      const handlers = source.split(/(?=router\.(?:get|post|put|patch|delete)\()/).slice(1);
      assert.ok(handlers.length > 0, "control-plane route files register handlers");
      for (const handler of handlers) {
        const path = /router\.\w+\(\s*"([^"]+)"/.exec(handler)?.[1] ?? "?";
        assert.match(
          handler,
          /await (?:requireOperator|operatorMutation)\(req, res\)/,
          `control-plane route ${path} gates every request behind the operator allowlist`,
        );
      }
    }
    const operatorAccessSource = fs.readFileSync(
      new URL("../../artifacts/api-server/src/routes/operatorAccess.ts", import.meta.url),
      "utf8",
    );
    assert.match(
      operatorAccessSource,
      /res\.json\(\{ operator: await isOperatorRequest\(req\) \}\)/,
      "GET /operator/access answers only a boolean from the same allowlist check as the console",
    );
    const actionsSource = fs.readFileSync(
      new URL("../../artifacts/api-server/src/control-plane/actions.ts", import.meta.url),
      "utf8",
    );
    assert.match(
      actionsSource,
      /update_policy: \{[\s\S]*?alwaysRequiresApproval: true/,
      "update_policy always waits for an operator, so agents cannot loosen their own guardrails in autonomous mode",
    );
    const studioSource = fs.readFileSync(
      new URL("../../artifacts/api-server/src/control-plane/outreach/studio.ts", import.meta.url),
      "utf8",
    );
    assert.match(
      studioSource,
      /forceApproval: input\.actor\.startsWith\("operator:"\)/,
      "an operator's hand-made draft waits for that operator's review even in autonomous mode",
    );
  }
  {
    const sessionsSource = fs.readFileSync(
      new URL("../../artifacts/api-server/src/routes/sessions.ts", import.meta.url),
      "utf8",
    );
    const recoveryQuery = /export function recoverableSessionsQuery[\s\S]*?\n}\n/.exec(sessionsSource)?.[0] ?? "";
    assert.match(
      recoveryQuery,
      /eq\(sql`lower\(\$\{coupleSessionsTable\.coupleEmail\}\)`, normalizedEmail\)[\s\S]*eq\(coupleSessionsTable\.kind, "couple"\)/,
      "gallery recovery matches the stored couple email exactly (case-insensitive) and only for couple sessions",
    );
    assert.doesNotMatch(
      recoveryQuery,
      /\b(?:ilike|like)\b/i,
      "gallery recovery never uses LIKE/ILIKE, so _ and % in an address cannot widen the match",
    );
    assert.match(
      sessionsSource,
      /router\.post\("\/sessions\/recover"[\s\S]*rateLimit\(`recover:ip:[\s\S]*rateLimit\(`recover:email:[\s\S]*res\.json\(\{ accepted: true \}\)/,
      "gallery recovery is rate limited per IP and per inbox and never reveals whether the email exists",
    );
  }
  const productionVerifier = fs.readFileSync(
    new URL("../../scripts/src/verify-production.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    productionVerifier,
    /checkDatabaseSchema[\s\S]*missingRequiredDatabaseSchema\(\)[\s\S]*Missing required schema items[\s\S]*tables, columns, and indexes[\s\S]*await checkDatabaseSchema\(\)/s,
    "production verifier checks required database tables, columns, and indexes before launch",
  );
  assert.match(
    productionVerifier,
    /checkSecuritySmoke[\s\S]*security-smoke\.ts[\s\S]*Gallery, auth, storage, billing, and source-contract smoke suite passed[\s\S]*await checkSecuritySmoke\(\)/s,
    "production verifier runs the source-contract smoke suite before launch",
  );
  assert.match(
    productionVerifier,
    /railwayUsesDockerfile[\s\S]*dockerfileInstallsFfmpeg[\s\S]*Railway deploys the Dockerfile and the Dockerfile installs ffmpeg[\s\S]*live --url readiness check still verifies runtime ffmpeg/s,
    "production verifier accepts Dockerfile-provisioned ffmpeg while preserving live runtime readiness verification",
  );
  assert.match(
    productionVerifier,
    /function checkGalleryQaEvidence[\s\S]*--skip-qa[\s\S]*--qa-report[\s\S]*manual-acceptance\.json[\s\S]*summary\?\.automatedPass !== true[\s\S]*manual acceptance is not true[\s\S]*checkGalleryQaEvidence\(\)/s,
    "production verifier requires automated gallery QA evidence and manual acceptance before launch",
  );
  assert.match(
    productionVerifier,
    /inputs\?: \{[\s\S]*consentConfirmed\?: unknown;[\s\S]*couple\?: unknown;[\s\S]*venue\?: unknown;[\s\S]*consentConfirmed !== true[\s\S]*consented couple and venue references/s,
    "production verifier requires gallery QA reports to confirm consented references",
  );
  assert.match(
    productionVerifier,
    /function isSha256[\s\S]*\^\[a-f0-9\]\{64\}\$[\s\S]*hasValidReferenceFingerprints\(report\.inputs\?\.couple, 2, 3\)[\s\S]*hasValidReferenceFingerprints\(report\.inputs\?\.venue, 5\)/s,
    "production verifier requires agent-readable SHA-256 fingerprints for QA input references",
  );
  const envExample = fs.readFileSync(new URL("../../.env.example", import.meta.url), "utf8");
  const railwayEnvTemplate = fs.readFileSync(
    new URL("../../railway.env.template", import.meta.url),
    "utf8",
  );
  const galleryQaDocs = fs.readFileSync(
    new URL("../../docs/gallery-qa.md", import.meta.url),
    "utf8",
  );
  const galleryQaSource = fs.readFileSync(
    new URL("../../artifacts/api-server/src/tools/galleryQa.ts", import.meta.url),
    "utf8",
  );
  const openApiSpec = fs.readFileSync(
    new URL("../../lib/api-spec/openapi.yaml", import.meta.url),
    "utf8",
  );
  const productionReadinessDocs = fs.readFileSync(
    new URL("../../docs/production-readiness.md", import.meta.url),
    "utf8",
  );
  for (const [label, source] of [
    [".env.example", envExample],
    ["railway.env.template", railwayEnvTemplate],
    ["gallery QA docs", galleryQaDocs],
  ] as const) {
    assert.match(
      source,
      /GALLERY_FRAME_ATTEMPTS=4[\s\S]*GALLERY_MIN_LIKENESS_SCORE=0\.82[\s\S]*GALLERY_MIN_PARTNER_LIKENESS_SCORE=0\.78[\s\S]*GALLERY_MIN_VENUE_SCORE=0\.80[\s\S]*GALLERY_MIN_COMPOSITION_SCORE=0\.74/s,
      `${label} documents the production likeness and venue quality floor`,
    );
    assert.match(
      source,
      /GENERATED_IMAGE_MIN_CONTRAST=8[\s\S]*GENERATED_IMAGE_MIN_SHARPNESS=6/s,
      `${label} documents the generated-output local quality floor`,
    );
  }
  {
    // Both env templates document the same keys (set or commented out), and
    // every key production boot validation requires is in them.
    const envKeys = (source: string) =>
      [...source.matchAll(/^#? ?([A-Z][A-Z0-9_]+)=/gm)].map((match) => match[1]!).sort();
    const exampleKeys = [...new Set(envKeys(envExample))];
    const railwayKeys = [...new Set(envKeys(railwayEnvTemplate))];
    assert.deepEqual(
      exampleKeys.filter((key) => !railwayKeys.includes(key)),
      [],
      ".env.example keys missing from railway.env.template",
    );
    assert.deepEqual(
      railwayKeys.filter((key) => !exampleKeys.includes(key)),
      [],
      "railway.env.template keys missing from .env.example",
    );
    for (const key of Object.keys(productionEnv).filter((key) => key !== "NODE_ENV")) {
      assert.ok(exampleKeys.includes(key), `env templates document the production key ${key}`);
    }
  }
  assert.match(
    railwayEnvTemplate,
    /UPLOAD_TOKEN_SECRET=generate-a-second-long-random-string[\s\S]*SUPABASE_STORAGE_BUCKET=glimpse[\s\S]*SUPABASE_PUBLIC_BUCKET=glimpse-public/s,
    "Railway env template includes authenticated upload token secret and the Supabase storage buckets",
  );
  assert.match(
    openApiSpec,
    /VenueMediaItem:[\s\S]*required: \[id, venueId, objectKey, coverage, displayOrder, createdAt\][\s\S]*VenueMediaCoverage:[\s\S]*enum: \[exterior, ceremony, reception, detail, natural_light\][\s\S]*AddVenueMediaBody:[\s\S]*required: \[objectKey, coverage\]/s,
    "OpenAPI requires venue media coverage metadata in media responses and owner upload registration",
  );
  assert.match(
    productionReadinessDocs,
    /production-v1-preflight\.sql[\s\S]*row_count[\s\S]*owner emails[\s\S]*share tokens[\s\S]*venue media coverage metadata[\s\S]*unique\s+generated\s+gallery\s+asset slots/s,
    "production readiness docs require legacy data preflight before the stricter V1 schema contract",
  );
  assert.match(
    productionReadinessDocs,
    /source-contract smoke tests[\s\S]*gallery-only flow[\s\S]*protected\s+storage[\s\S]*billing-event idempotency[\s\S]*quality thresholds/s,
    "production readiness docs include the smoke suite in the runtime launch gate",
  );
  assert.match(
    productionReadinessDocs,
    /workstation without ffmpeg[\s\S]*railway\.toml[\s\S]*Dockerfile[\s\S]*installs ffmpeg[\s\S]*post-deploy `?--url`? readiness check remains mandatory/s,
    "production readiness docs explain Dockerfile-provisioned ffmpeg and live runtime verification",
  );
  assert.match(
    productionReadinessDocs,
    /fewer than 4 frame attempts/,
    "production readiness docs require the production retry floor",
  );
  assert.ok(
    productionReadinessDocs.includes("saved live gallery QA evidence") &&
      productionReadinessDocs.includes("quality-report.json") &&
      productionReadinessDocs.includes("input SHA-256 fingerprints") &&
      productionReadinessDocs.includes("manual acceptance marker") &&
      productionReadinessDocs.includes("manual-acceptance.json") &&
      productionReadinessDocs.includes("--skip-qa") &&
      productionReadinessDocs.includes("not claiming production"),
    "production readiness docs require saved gallery QA evidence and manual acceptance",
  );
  assert.match(
    galleryQaDocs,
    /manual-acceptance\.json[\s\S]*"accepted": true[\s\S]*reviewedBy[\s\S]*production verifier expects the QA report to pass automatically/s,
    "gallery QA docs explain manual acceptance evidence for the production verifier",
  );
  assert.match(
    galleryQaDocs,
    /--consent-confirmed[\s\S]*quality-report\.json[\s\S]*authorized for[\s\S]*inputs\.consentConfirmed/s,
    "gallery QA docs require consent confirmation evidence for production-gated QA",
  );
  assert.match(
    galleryQaDocs,
    /SHA-256 fingerprints[\s\S]*Agentic reviewers[\s\S]*exact consented images[\s\S]*valid SHA-256 fingerprints/s,
    "gallery QA docs explain agentic reviewer fingerprint evidence",
  );
  assert.match(
    galleryQaSource,
    /import\("\.\.\/lib\/referenceImage\.js"\)[\s\S]*assertInputs\(coupleRefs, venueRefs\);\s*await assertReferenceImagesValid\(coupleRefs, venueRefs\);/s,
    "gallery QA harness applies the same production reference-image validation as live sessions",
  );
  assert.match(
    galleryQaSource,
    /--consent-confirmed[\s\S]*!consentConfirmed && !allowNonpassing[\s\S]*Gallery QA requires --consent-confirmed[\s\S]*consentConfirmed: options\.consentConfirmed/s,
    "gallery QA harness records explicit consent confirmation for production-gated runs",
  );
  assert.match(
    galleryQaSource,
    /summarizeQaAttemptCounts\(report\.renderAttempts\)[\s\S]*renderAttempts: \[\][\s\S]*appendQaAttempt\(report\.renderAttempts, attempt\)[\s\S]*catch \(err\)[\s\S]*report\.summary = summarizeQa\(report\)/s,
    "QA summary and failure reports retain the run-wide attempt log, including failed scenes",
  );
  assert.match(
    galleryQaSource,
    /createHash\("sha256"\)\.update\(buffer\)\.digest\("hex"\)[\s\S]*couple: coupleRefs\.map[\s\S]*sha256: ref\.sha256[\s\S]*venue: venueRefs\.map[\s\S]*sha256: ref\.sha256/s,
    "gallery QA harness records SHA-256 fingerprints for agentic QA evidence",
  );
  assert.match(
    galleryQaSource,
    /VENUE_QA_COVERAGE_ORDER = \[[\s\S]*"exterior"[\s\S]*"ceremony"[\s\S]*"reception"[\s\S]*"detail"[\s\S]*"natural_light"[\s\S]*withVenueCoverage\(rawVenueRefs\)[\s\S]*coverage: venueRefs\[index\]!\.coverage \?\? null/s,
    "gallery QA harness tags local venue references with the same coverage roles used by production generation",
  );
  assert.match(
    galleryQaDocs,
    /same production reference validation as live sessions[\s\S]*at least 256px on each side[\s\S]*couple references must not be near-duplicates/s,
    "gallery QA docs explain the live-session reference quality requirements",
  );
  assert.match(
    galleryQaDocs,
    /exterior\/facade, ceremony, reception, architectural detail, and natural-light views[\s\S]*local QA harness uses the filename\/order convention above to mirror those coverage slots/s,
    "gallery QA docs explain local venue ordering mirrors production coverage metadata",
  );
  const couplePreviewSource = fs.readFileSync(
    new URL("../../artifacts/wedding-app/src/pages/CouplePage.tsx", import.meta.url),
    "utf8",
  );
  assert.match(
    couplePreviewSource,
    /COUPLE_REFERENCE_ROLES = \["Together", "Partner A", "Partner B"\][\s\S]*distinct angles or expressions/s,
    "couple upload UI guides couples toward ordered partner-specific likeness references",
  );
  assert.match(
    galleryQaDocs,
    /photo 1 both partners together, photo 2 Partner A face-forward, and photo 3 Partner B face-forward/s,
    "gallery QA docs mirror the couple likeness reference guidance",
  );
  const serverIndex = fs.readFileSync(
    new URL("../../artifacts/api-server/src/index.ts", import.meta.url),
    "utf8",
  );
  const orgAuthSource = fs.readFileSync(
    new URL("../../artifacts/api-server/src/lib/orgAuth.ts", import.meta.url),
    "utf8",
  );
  const venueRoutesSource = fs.readFileSync(
    new URL("../../artifacts/api-server/src/routes/venues.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    orgAuthSource,
    /isOwnerMutationOriginAllowed\(req[\s\S]*process\.env\.NODE_ENV !== "production"[\s\S]*isCorsOriginAllowed\(origin\)[\s\S]*refererOrigin[\s\S]*return false/s,
    "owner mutation guard rejects missing or untrusted production origins",
  );
  assert.match(
    orgAuthSource,
    /requireOrgVenue\(req: Request, res: Response, slug: string\)[\s\S]*requireOwnerMutationOrigin\(req, res\)[\s\S]*requireOrg\(req, res\)[\s\S]*eq\(venuesTable\.organizationId, ctx\.org\.id\)/s,
    "venue authorization checks request origin, then requires a Clerk session with an active organization that owns the venue",
  );
  assert.match(
    venueRoutesSource,
    /router\.post\("\/venues"[\s\S]*requireOwnerMutationOrigin\(req, res\)[\s\S]*requireOrg\(req, res\)[\s\S]*organizationId: ctx\.org\.id/s,
    "venue creation requires an authenticated organization and attaches the venue to it",
  );
  assert.ok(
    !/owners\/(login|logout|password-login|login-link|recover)|OWNER_SESSION_COOKIE/.test(venueRoutesSource),
    "legacy owner cookie/password/magic-link endpoints are fully removed (Clerk owns auth)",
  );
  assert.match(
    serverIndex,
    /cleanupExpiredUploadIntents[\s\S]*uploadIntentCleanupBatchSize\(\)[\s\S]*isNull\(uploadIntentsTable\.consumedAt\)[\s\S]*lt\(uploadIntentsTable\.expiresAt, new Date\(\)\)[\s\S]*deleteObjectEntity\(intent\.objectKey\)[\s\S]*delete\(uploadIntentsTable\)[\s\S]*cleanupExpiredUploadIntents\(\)/s,
    "server startup deletes expired unconsumed upload intents and their orphaned storage objects",
  );
  // Stale processing sessions are failed and refunded by the session
  // worker's reaper through the guarded failSession path. Accepted frames are
  // kept (a retry renders only the failed scenes) and stay private because the
  // share page only exposes a ready session's complete bundle.
  assert.doesNotMatch(
    serverIndex,
    /cleanupOrphanedSessions|delete\(generatedAssetsTable\)/,
    "server startup no longer deletes generated assets or fails sessions outside the guarded reaper path",
  );
  {
    const sessionWorkerModule = (await import(
      new URL("../../artifacts/api-server/src/lib/sessionWorker.ts", import.meta.url).href
    )) as {
      REAPER_GRACE_MS: number;
      createSessionWorker: (
        deps: {
          listPendingIds: (limit: number) => Promise<number[]>;
          processSession: (id: number, opts: { signal: AbortSignal }) => Promise<void>;
          failSession: (id: number, err: Error) => Promise<void>;
          reapStale: (cutoff: Date, excludeIds: number[], err: Error) => Promise<number[]>;
          now: () => number;
        },
        config: { maxConcurrent: number; deadlineMs: number; reapIntervalMs?: number },
      ) => { tick: () => Promise<void> };
    };
    const reapCutoffs: number[] = [];
    const bootNow = Date.parse("2026-10-09T12:00:00Z");
    const worker = sessionWorkerModule.createSessionWorker(
      {
        listPendingIds: async () => [],
        processSession: async () => {},
        failSession: async () => {},
        reapStale: async (cutoff) => {
          reapCutoffs.push(cutoff.getTime());
          return [];
        },
        now: () => bootNow,
      },
      { maxConcurrent: 2, deadlineMs: 900_000 },
    );
    await worker.tick();
    assert.deepEqual(
      reapCutoffs,
      [bootNow - 900_000 - sessionWorkerModule.REAPER_GRACE_MS],
      "the first worker tick after boot reaps sessions stuck in processing past the deadline plus grace",
    );
    const pipelineSource = fs.readFileSync(
      new URL("../../artifacts/api-server/src/lib/gallerySessionPipeline.ts", import.meta.url),
      "utf8",
    );
    assert.match(
      pipelineSource,
      /export async function reapStaleSessions[\s\S]*coalesce\(\$\{coupleSessionsTable\.startedAt\}, \$\{coupleSessionsTable\.createdAt\}\)[\s\S]*await failSession\(row, err\)/,
      "the reaper keys on started_at and fails and refunds through the guarded failSession path",
    );
  }
  assert.doesNotMatch(
    serverIndex,
    /ownerLoginTokensTable|ownerSessionsTable|cleanupExpiredOwnerAuth/,
    "server startup no longer touches the retired owner-auth tables (Clerk owns owner sign-in)",
  );
  assert.match(
    rateLimitSource,
    /pruneExpiredBuckets\(now: number\)[\s\S]*rateBuckets\.size < 10_000[\s\S]*rateBuckets\.delete\(key\)[\s\S]*pruneExpiredBuckets\(now\)/s,
    "in-memory rate limiter prunes expired buckets to avoid unbounded growth on long-lived instances",
  );
  const sessionsRoute = fs.readFileSync(
    new URL("../../artifacts/api-server/src/routes/sessions.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    sessionsRoute,
    /session = await db\.transaction[\s\S]*update\(organizationsTable\)[\s\S]*gte\(organizationsTable\.creditsBalance, neededCredits\)[\s\S]*update\(uploadIntentsTable\)[\s\S]*insert\(coupleSessionsTable\)[\s\S]*creditsCharged: neededCredits[\s\S]*insert\(coupleMediaTable\)[\s\S]*creditTransactionsTable/s,
    "session creation atomically checks/debits credits, consumes upload intents, creates the gallery, records couple media, and stores the debit",
  );
  assert.match(
    sessionsRoute,
    /findGalleryStyle\(styleId\)/,
    "session creation rejects invalid gallery styles before charging credits",
  );
  assert.match(
    sessionsRoute,
    /const guard = await runSessionCreateGuards\([\s\S]*liveGuardDeps\(\)[\s\S]*if \(!guard\.ok\)[\s\S]*return;[\s\S]*const normalizedEmail[\s\S]*session = await db\.transaction/s,
    "session creation runs every guard (readiness, caps, trial clock, Turnstile, upload intents) before the debit transaction",
  );
  {
    const sessionsModule = (await import(
      new URL("../../artifacts/api-server/src/routes/sessions.ts", import.meta.url).href
    )) as {
      runSessionCreateGuards: (
        input: {
          venueId: number;
          clientIp: string;
          couplePhotoKeys: string[];
          turnstileToken: string | null | undefined;
          neededCredits: number;
        },
        deps: Record<string, (...args: never[]) => unknown>,
      ) => Promise<{ ok: boolean; status?: number; body?: { code?: string } }>;
    };
    const touched: string[] = [];
    const guardDeps = (media: Array<{ coverage: string }>) => ({
      rateLimit: () => true,
      loadVenueMedia: async () => media,
      countVenueSessionsToday: async () => 0,
      countVenueSessionsLastHour: async () => 0,
      assertCanSpend: async () => {
        touched.push("spend");
        return { ok: true };
      },
      verifyTurnstile: async () => ({ ok: true }),
      validatePhotos: async () => {
        touched.push("photos");
      },
    });
    const guardInput = {
      venueId: 1,
      clientIp: "203.0.113.9",
      couplePhotoKeys: ["/objects/uploads/a", "/objects/uploads/b"],
      turnstileToken: null,
      neededCredits: 1,
    };
    const notReady = await sessionsModule.runSessionCreateGuards(
      guardInput,
      guardDeps([{ coverage: "exterior" }, { coverage: "ceremony" }]),
    );
    assert.equal(notReady.ok, false, "session guards refuse a venue without its reference photos");
    assert.equal(notReady.status, 409);
    assert.equal(notReady.body?.code, "venue_not_ready");
    assert.deepEqual(
      touched,
      [],
      "session creation blocks venues without media before checking credits or touching couple uploads",
    );
    const readyMedia = VENUE_MEDIA_COVERAGES.map((coverage) => ({ coverage }));
    while (readyMedia.length < 5) readyMedia.push({ coverage: "detail" });
    const ready = await sessionsModule.runSessionCreateGuards(guardInput, guardDeps(readyMedia));
    assert.equal(ready.ok, true, "session guards pass a ready venue with credits and valid photos");
    assert.deepEqual(touched, ["spend", "photos"], "credit check runs before photo download and validation");
  }
  assert.match(
    sessionsRoute,
    /session\.status !== "ready"[\s\S]*hasReadyEmailGalleryBundle\(session\.id\)[\s\S]*This gallery is not ready to email yet/s,
    "manual gallery email sends are blocked until the ready session has a complete public gallery bundle",
  );
  assert.match(
    sessionsRoute,
    /assertUploadIntentAvailable\(objectKey, venueId, "couple"\)[\s\S]*update\(uploadIntentsTable\)[\s\S]*set\({ consumedAt: new Date\(\) }\)[\s\S]*eq\(uploadIntentsTable\.purpose, "couple"\)[\s\S]*isNull\(uploadIntentsTable\.consumedAt\)[\s\S]*gte\(uploadIntentsTable\.expiresAt, new Date\(\)\)[\s\S]*insert\(coupleMediaTable\)/s,
    "couple session creation only attaches authorized, unexpired, unused couple upload intents",
  );
  assert.doesNotMatch(
    sessionsRoute,
    /router\.get\("\/venues\/:slug\/sessions"/,
    "the owner session list is served only by the org-scoped venue dashboard (venues.ts), never by an unscoped sessions route",
  );
  const venuesRoute = fs.readFileSync(
    new URL("../../artifacts/api-server/src/routes/venues.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    venuesRoute,
    /assertUploadIntentAvailable\(body\.data\.objectKey, venue\.id, "venue"\)[\s\S]*update\(uploadIntentsTable\)[\s\S]*set\({ consumedAt: new Date\(\) }\)[\s\S]*eq\(uploadIntentsTable\.purpose, "venue"\)[\s\S]*insert\(venueMediaTable\)/s,
    "venue media registration only attaches authorized, unexpired, unused venue upload intents",
  );
  assert.match(
    venuesRoute,
    /insert\(venueMediaTable\)[\s\S]*coverage: body\.data\.coverage[\s\S]*displayOrder: body\.data\.displayOrder/s,
    "venue media registration stores owner-selected coverage metadata for generation reference selection",
  );
  assert.match(
    venuesRoute,
    /assertVenueMediaDistinct[\s\S]*hammingDistance\(newQuality\.perceptualHash, existingQuality\.perceptualHash\)[\s\S]*looks nearly identical[\s\S]*assertVenueMediaDistinct\(venue\.id, body\.data\.objectKey, newQuality\)[\s\S]*insert\(venueMediaTable\)/s,
    "venue media registration rejects near-duplicate venue photos before they can satisfy the five-photo coverage gate",
  );
  assert.match(
    venuesRoute,
    /GET \/venues\/:slug\/media \(owner session\)[\s\S]*router\.get\("\/venues\/:slug\/media"[\s\S]*const venue = await requireOrgVenue\(req, res, params\.data\.slug\);[\s\S]*where\(eq\(venueMediaTable\.venueId, venue\.id\)\)/s,
    "venue media management list is owner-session protected",
  );
  assert.match(
    venuesRoute,
    /createUpdateVenueMediaHandler[\s\S]*authorizeVenue: requireOrgVenue[\s\S]*await deps\.authorizeVenue\(req, res, params\.data\.slug\)[\s\S]*if \(!venue\) return;[\s\S]*deps\.updateCoverage\(venue\.id, params\.data\.mediaId, body\.data\.coverage\)[\s\S]*router\.patch\("\/venues\/:slug\/media\/:mediaId", createUpdateVenueMediaHandler\(\)\)/s,
    "photo retag route binds the Clerk/organization/origin guard before its scoped update",
  );
  assert.match(
    venuesRoute,
    /DELETE \/venues\/:slug\/media\/:mediaId \(owner session\)[\s\S]*select\(\)[\s\S]*eq\(venueMediaTable\.venueId, venue\.id\)[\s\S]*deleteObjectEntity\(media\.objectKey\)[\s\S]*delete\(venueMediaTable\)/s,
    "venue media deletion removes the backing storage object before deleting the database row",
  );
  assert.match(
    venuesRoute,
    /readyGalleryThumbnailObjectKey\(sessionId: number, status: string\)[\s\S]*hasCompletePublicGalleryAssets\(assets\)[\s\S]*displayOrder === 1[\s\S]*readyGalleryThumbnailObjectKey\(session\.id, session\.status\)/s,
    "venue dashboard summaries only show thumbnails for ready sessions with a complete V1 gallery bundle",
  );
  assert.ok(
    !/createOwnerLoginLink|sendOwnerRecoveryEmail|sendOwnerLoginEmail/.test(venuesRoute),
    "venue routes contain no legacy magic-link or owner recovery email flows (Clerk owns auth)",
  );
  assert.match(
    openApiSpec,
    /\/sessions\/\{id\}:[\s\S]*\$ref: "#\/components\/schemas\/OwnerSessionDetailResponse"[\s\S]*\/sessions\/by-token\/\{shareToken\}:[\s\S]*Never returns PII like coupleEmail[\s\S]*\$ref: "#\/components\/schemas\/SessionDetailResponse"[\s\S]*OwnerSessionDetailResponse:[\s\S]*Only returned from owner-session protected endpoints/s,
    "OpenAPI separates owner session detail with coupleEmail from public token session detail",
  );
  const appUrlSource = fs.readFileSync(
    new URL("../../artifacts/api-server/src/lib/appUrl.ts", import.meta.url),
    "utf8",
  );
  const billingRoute = fs.readFileSync(
    new URL("../../artifacts/api-server/src/routes/billing.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    appUrlSource,
    /ownerProfileUrlForSlug\(slug: string\): string[\s\S]*\/profile\/\$\{slug\}/s,
    "external owner URL helper emits profile URLs",
  );
  assert.match(
    billingRoute,
    /router\.post\("\/org\/billing\/checkout"[\s\S]*requireOwnerMutationOrigin\(req, res\)[\s\S]*requireOrg\(req, res\)[\s\S]*organizationId: String\(ctx\.org\.id\)[\s\S]*router\.post\("\/org\/billing\/portal"[\s\S]*requireOrg\(req, res\)/s,
    "Stripe checkout and portal are organization-scoped and origin-guarded",
  );
  assert.match(
    billingRoute,
    /handleStripeWebhook[\s\S]*constructEvent\(req\.body as Buffer, sig, webhookSecret\)[\s\S]*runStripeWebhookEvent\(event, createDbBillingStore\(\)\)/s,
    "Stripe webhook verifies signatures, records event ids first and grants organization credits additively",
  );
  assert.match(
    billingRoute,
    /recordStripeEvent\(event\)[\s\S]*processStripeEvent\(event, store\)[\s\S]*forgetStripeEvent\(event\.id\)/s,
    "Stripe events are recorded before acting and released on failure",
  );
  assert.ok(!/setOrgCreditsBalance\(/.test(billingRoute), "webhooks never SET an organization balance");
  {
    // Replay deliveries against an in-memory store: the same event id must
    // grant once, and a failed delivery must release its id for the retry.
    const billingModule = (await import(
      new URL("../../artifacts/api-server/src/routes/billing.ts", import.meta.url).href
    )) as {
      runStripeWebhookEvent: (
        event: { id: string; type: string; data: { object: unknown } },
        store: Record<string, unknown>,
      ) => Promise<{ status: number; body: Record<string, unknown> }>;
    };
    type SmokeOrg = Record<string, unknown> & { id: number; creditsBalance: number };
    const org: SmokeOrg = {
      id: 41,
      name: "Smoke Barn",
      plan: "trial",
      creditsBalance: 2,
      stripeCustomerId: "cus_smoke",
      stripeSubscriptionId: null,
      billingPeriodEnd: null,
      subscriptionStatus: null,
      cancelAtPeriodEnd: false,
      firstPaidAt: null,
      churnedAt: null,
      contactEmail: null,
    };
    const recorded = new Set<string>();
    const grants: Array<{ amount: number; eventId: string }> = [];
    let failNextLookup = false;
    const store = {
      async retrieveCharge() { throw new Error("unexpected risk lookup in billing smoke"); },
      async retrieveInvoice() { throw new Error("unexpected risk lookup in billing smoke"); },
      async listPaidInvoiceIds() { return []; },
      async recordRiskReview() { throw new Error("unexpected risk write in billing smoke"); },
      async recordStripeEvent(event: { id: string }) {
        if (recorded.has(event.id)) return false;
        recorded.add(event.id);
        return true;
      },
      async forgetStripeEvent(eventId: string) {
        recorded.delete(eventId);
      },
      async findOrgById(id: number) {
        if (failNextLookup) {
          failNextLookup = false;
          throw new Error("database blip");
        }
        return id === org.id ? { ...org } : null;
      },
      async findOrgByCustomerId() {
        return null;
      },
      async findOrgBySubscriptionId() {
        return null;
      },
      async updateOrg(_id: number, patch: Record<string, unknown>) {
        Object.assign(org, patch);
        return { ...org };
      },
      async grantPackCredits(_orgId: number, amount: number, eventId: string) {
        grants.push({ amount, eventId });
        org.creditsBalance += amount;
        return org.creditsBalance;
      },
      async grantPlanCredits() {
        throw new Error("no plan grant expected in this smoke");
      },
      async recordBillingEvent() {},
      async recordFunnelEvent() {},
      async recordAudit() {},
      async retrieveSubscription() {
        return null;
      },
      now: () => new Date("2026-10-08T12:00:00Z"),
    };
    const packEvent = {
      id: "evt_smoke_pack",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_smoke",
          object: "checkout.session",
          customer: "cus_smoke",
          mode: "payment",
          payment_status: "paid",
          amount_total: 5900,
          subscription: null,
          metadata: { organizationId: String(org.id), product: "credit_pack" },
        },
      },
    };
    assert.equal((await billingModule.runStripeWebhookEvent(packEvent, store)).status, 200);
    assert.equal(
      (await billingModule.runStripeWebhookEvent(packEvent, store)).body.duplicate,
      true,
      "a replayed Stripe event id is acknowledged without acting",
    );
    assert.equal(grants.length, 1, "Stripe webhook grants organization credits idempotently by event id");
    assert.equal(org.creditsBalance, 2 + grants[0]!.amount, "pack credits are added to the balance, never SET");

    failNextLookup = true;
    const retryEvent = { ...packEvent, id: "evt_smoke_retry" };
    assert.equal(
      (await billingModule.runStripeWebhookEvent(retryEvent, store)).status,
      500,
      "a failed Stripe delivery answers 500 so Stripe retries",
    );
    assert.equal(recorded.has("evt_smoke_retry"), false, "a failed delivery releases its event id");
    assert.equal((await billingModule.runStripeWebhookEvent(retryEvent, store)).status, 200);
    assert.equal(grants.length, 2, "Stripe's retry of a failed delivery is processed once");
  }
  assert.match(
    billingRoute,
    /success_url: `\$\{base\}\/dashboard\?billing=success`[\s\S]*cancel_url: `\$\{base\}\/dashboard\?billing=cancel`[\s\S]*return_url: `\$\{getAppBaseUrl\(\)\}\/dashboard`/s,
    "Stripe checkout and portal return members to the organization dashboard",
  );
  assert.match(
    billingRoute,
    /handleClerkWebhook[\s\S]*new Webhook\(secret\)[\s\S]*webhook\.verify\(payload[\s\S]*organization\.created/s,
    "Clerk webhook verifies svix signatures and stays scoped to organization sync",
  );
  assert.match(
    billingRoute,
    /router\.get\("\/org"[\s\S]*requireOrg\(req, res\)[\s\S]*eq\(venuesTable\.organizationId, ctx\.org\.id\)/s,
    "organization summary endpoint is Clerk-org protected and lists only the caller's venues",
  );
  const galleryGenerationSource = fs.readFileSync(
    new URL("../../artifacts/api-server/src/lib/galleryGeneration.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    galleryGenerationSource,
    /hasCompletePublicGalleryAssets\(publicAssets\)[\s\S]*refusing to mark session ready[\s\S]*update\(coupleSessionsTable\)[\s\S]*status: "ready"/s,
    "gallery generation refuses to mark sessions ready before the complete V1 asset bundle exists",
  );
  const appSource = fs.readFileSync(
    new URL("../../artifacts/api-server/src/app.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    appSource,
    /canExposeGeneratedAssetsToSharePage\(session\.status, session\.deliveryHoldReason\)[\s\S]*hasCompletePublicGalleryAssets\(generatedAssets\)[\s\S]*thumbnailAsset[\s\S]*displayOrder === 1/s,
    "share-page Open Graph thumbnails are only emitted for ready, unheld sessions with a complete public gallery bundle",
  );
  const spaRouteSource = fs.readFileSync(
    new URL("../../artifacts/wedding-app/src/App.tsx", import.meta.url),
    "utf8",
  );
  const venueLandingSource = fs.readFileSync(
    new URL("../../artifacts/wedding-app/src/pages/VenueLandingPage.tsx", import.meta.url),
    "utf8",
  );
  const venueOwnerPageSource = fs.readFileSync(
    new URL("../../artifacts/wedding-app/src/pages/VenueOwnerPage.tsx", import.meta.url),
    "utf8",
  );
  assert.match(
    spaRouteSource,
    /Route path="\/"[\s\S]*VenueLandingPage[\s\S]*Route path="\/owner"[\s\S]*Redirect to="\/login"[\s\S]*Route path="\/profile\/:slug"[\s\S]*Redirect to="\/dashboard"/s,
    "main site is venue-facing and legacy owner entry opens profile access separately from couple preview URLs",
  );
  assert.ok(
    venueLandingSource.includes("/create-venue") && venueLandingSource.includes("/login"),
    "venue landing page routes venues to workspace creation and Clerk sign-in",
  );
  const dashboardFile = (name: string) =>
    fs.readFileSync(
      new URL(`../../artifacts/wedding-app/src/pages/dashboard/${name}`, import.meta.url),
      "utf8",
    );
  assert.match(
    dashboardFile("photoQueue.ts"),
    /COVERAGE_TILES[\s\S]*"exterior"[\s\S]*"ceremony"[\s\S]*"reception"[\s\S]*"detail"[\s\S]*"natural_light"/s,
    "owner dashboard offers one labelled tile per required venue coverage",
  );
  assert.match(
    dashboardFile("VenuePhotos.tsx"),
    /registerPhoto = async \(objectKey: string, coverage: Coverage, displayOrder: number\)[\s\S]*addMedia\.mutateAsync\(\{ slug, data: \{ objectKey, coverage, displayOrder \} \}\)/s,
    "owner dashboard registers venue photos with explicit coverage metadata",
  );
  assert.match(
    venueOwnerPageSource,
    /OrgGate[\s\S]*useGetOrganization/s,
    "owner dashboard is organization-gated",
  );
  assert.match(
    dashboardFile("useBilling.ts"),
    /useCreateOrgBillingCheckout[\s\S]*useCreateOrgBillingPortal[\s\S]*checkout\.mutate\(\s*\{ data: \{ product \} \}/s,
    "owner dashboard drives Stripe checkout, credit packs, and the billing portal through the org-scoped API",
  );
  const couplePageSource = fs.readFileSync(
    new URL("../../artifacts/wedding-app/src/pages/CouplePage.tsx", import.meta.url),
    "utf8",
  );
  const sharePageSource = fs.readFileSync(
    new URL("../../artifacts/wedding-app/src/pages/GallerySharePage.tsx", import.meta.url),
    "utf8",
  );
  assert.equal(
    /film|approval|approve|veo|dialogue|extended/i.test(`${couplePageSource}\n${sharePageSource}`),
    false,
    "couple-facing gallery pages do not expose legacy film, approval, dialogue, extended, or Veo language",
  );
  assert.equal(
    /out of credits|top up|billing|subscription|owner profile|dashboard|create-venue|\/profile|\/dashboard/i.test(couplePageSource),
    false,
    "couple preview page does not expose owner, billing, or venue-profile mechanics",
  );
  assert.match(
    couplePageSource,
    /temporarily unavailable for new galleries[\s\S]*venue team/s,
    "couple preview page uses neutral availability language when the venue cannot start sessions",
  );

  const createdAt = new Date("2026-06-20T12:00:00.000Z");
  const billingPeriodEnd = new Date("2026-07-20T12:00:00.000Z");
  assert.deepEqual(
    ownerVenueResponse({
      id: 42,
      name: "The Glass House",
      slug: "glass-house",
      tagline: "Light, vows, and city views",
      description: "A venue profile",
      ownerEmail: "owner@example.com",
      contactEmail: "events@example.com",
      contactPhone: "555-0100",
      websiteUrl: "https://example.com/",
      bookingUrl: "https://example.com/tours",
      organizationId: 7,
      incentiveText: "Mention Dreemer for a free tasting",
      tourCardDownloadedAt: null,
      websiteImportedAt: null,
      reviewBeforeSend: true,
      plan: "growth",
      creditsBalance: 17,
      stripeCustomerId: "cus_123",
      stripeSubscriptionId: "sub_123",
      billingPeriodEnd,
      createdAt,
    }),
    {
      id: 42,
      name: "The Glass House",
      slug: "glass-house",
      tagline: "Light, vows, and city views",
      description: "A venue profile",
      ownerEmail: "owner@example.com",
      contactEmail: "events@example.com",
      contactPhone: "555-0100",
      websiteUrl: "https://example.com/",
      bookingUrl: "https://example.com/tours",
      organizationId: 7,
      incentiveText: "Mention Dreemer for a free tasting",
      tourCardDownloadedAt: null,
      websiteImportedAt: null,
      reviewBeforeSend: true,
      plan: "growth",
      unlimitedCredits: false,
      creditsBalance: 17,
      billingPeriodEnd,
      createdAt,
    },
    "owner venue responses preserve profile, owner, billing, and credit fields without Stripe IDs",
  );

  const retryGuidance = qualityRetryGuidanceForError(
    new GalleryQualityError("failed", {
      likenessScore: 0.62,
      partnerOneLikenessScore: 0.81,
      partnerTwoLikenessScore: 0.42,
      partnerIdentitySeparation: false,
      venueScore: 0.51,
      compositionScore: 0.68,
      exactlyTwoPartners: false,
      facesVisible: false,
      extraPeople: true,
      textArtifacts: false,
      pass: false,
      reasons: ["partner two looked generic", "venue became a generic ballroom"],
    }, { buffer: Buffer.alloc(4), mimeType: "image/jpeg" }, "gemini-3-pro-image"),
  );
  assert.ok(retryGuidance?.includes("partner two likeness"), "retry guidance targets weak partner likeness");
  assert.ok(
    retryGuidance?.includes("two distinct real partners"),
    "retry guidance targets merged or duplicated partner identities",
  );
  assert.ok(retryGuidance?.includes("exact venue architecture"), "retry guidance targets venue drift");
  assert.ok(retryGuidance?.includes("exactly the two partners"), "retry guidance targets missing or extra people");
  const galleryQualitySource = fs.readFileSync(
    new URL("../../artifacts/api-server/src/lib/galleryQuality.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    galleryQualitySource,
    /venueCoverageSummary[\s\S]*VENUE REFERENCE \$\{index \+ 1\}: \$\{label\}[\s\S]*Venue reference coverage roles:[\s\S]*VENUE REFERENCE \$\{index \+ 1\}\$\{coverage \? `: \$\{coverage\}` : ""\}/s,
    "gallery quality judge sees explicit venue coverage roles when scoring venue preservation",
  );

  const goodReference = await referenceQualityImage("good");
  const goodQuality = await assertReferenceImageQuality({
    buffer: goodReference,
    label: "Couple photo 1",
    minEdgePx: 256,
    profile: "couple",
  });
  assert.ok(goodQuality.sharpness > 14, "clear synthetic couple reference passes sharpness gate");
  assert.equal(
    hammingDistance(goodQuality.perceptualHash, goodQuality.perceptualHash),
    0,
    "perceptual hash reports exact duplicate references",
  );

  await assert.rejects(
    async () =>
      assertReferenceImageQuality({
        buffer: await referenceQualityImage("dark"),
        label: "Couple photo 2",
        minEdgePx: 256,
        profile: "couple",
      }),
    /too dark/,
    "reference quality gate rejects underexposed couple photos",
  );
  await assert.rejects(
    async () =>
      assertReferenceImageQuality({
        buffer: await referenceQualityImage("washed"),
        label: "Venue photo",
        minEdgePx: 256,
        profile: "venue",
      }),
    /washed out/,
    "reference quality gate rejects overexposed venue photos",
  );
  await assert.rejects(
    async () =>
      assertReferenceImageQuality({
        buffer: await referenceQualityImage("blurry"),
        label: "Couple photo 3",
        minEdgePx: 256,
        profile: "couple",
      }),
    /blurry/,
    "reference quality gate rejects blurry likeness references",
  );

  delete process.env.UPLOAD_TOKEN_SECRET;
  delete process.env.SESSION_SECRET;
  delete process.env.OWNER_SESSION_SECRET;
  process.env.NODE_ENV = "production";
  assert.throws(
    () => createCoupleUploadToken(slug, now),
    /UPLOAD_TOKEN_SECRET/,
    "production refuses to mint upload tokens without a secret",
  );

  process.env.NODE_ENV = "test";
  assert.deepEqual(
    configuredImageModels(),
    ["gpt-image-2.6-sunburst", "gpt-image-2.6-flare", "gemini-nano-banana-3"],
    "default image model chain leads with gpt-image-2.6-sunburst and keeps Gemini as a fallback",
  );

  process.env.IMAGE_MODEL = "new-style-primary";
  process.env.IMAGE_FALLBACK_MODELS = "new-style-fallback";
  assert.deepEqual(
    configuredImageModels(),
    ["new-style-primary", "new-style-fallback"],
    "provider-neutral IMAGE_MODEL/IMAGE_FALLBACK_MODELS drive the chain",
  );
  delete process.env.IMAGE_MODEL;
  delete process.env.IMAGE_FALLBACK_MODELS;

  process.env.GEMINI_IMAGE_MODEL = "primary-image-model";
  process.env.GEMINI_IMAGE_FALLBACK_MODELS = "fallback-one, fallback-two, fallback-one";
  assert.deepEqual(
    configuredImageModels(),
    ["primary-image-model", "fallback-one", "fallback-two"],
    "primary/fallback env vars produce a de-duplicated ordered model chain",
  );

  process.env.GEMINI_IMAGE_MODELS = "explicit-a, explicit-b";
  assert.deepEqual(
    configuredImageModels(),
    ["explicit-a", "explicit-b"],
    "GEMINI_IMAGE_MODELS overrides the complete ordered model chain",
  );

  process.env.GOOGLE_AI_API_KEY = "test-key";
  process.env.GEMINI_API_BASE_URL = "https://mock-gemini.invalid/v1beta";
  process.env.GEMINI_IMAGE_MODELS = "gemini-3-pro-image";
  delete process.env.GEMINI_IMAGE_MODEL;
  delete process.env.GEMINI_IMAGE_FALLBACK_MODELS;

  const generated = svgImage("generated");
  const reference = { buffer: svgImage("reference"), mimeType: "image/svg+xml" };
  const coupleReferences = Array.from({ length: 3 }, (_, index) => ({
    buffer: svgImage(`couple-${index + 1}`),
    mimeType: "image/svg+xml",
  }));
  const venueCoverageOrder = [
    "exterior",
    "ceremony",
    "reception",
    "detail",
    "natural_light",
  ] as const;
  const venueReferences = Array.from({ length: 20 }, (_, index) => ({
    buffer: svgImage(`venue-${index + 1}`),
    mimeType: "image/svg+xml",
    coverage: venueCoverageOrder[index % venueCoverageOrder.length],
  }));

  const gemini3FetchCalls: string[] = [];
  const gemini3ApiKeyHeaders: Array<string | undefined> = [];
  let gemini3RequestBody: Record<string, unknown> | null = null;
  globalThis.fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    gemini3FetchCalls.push(url);
    if (url.includes("/models/gemini-3-pro-image:generateContent")) {
      gemini3ApiKeyHeaders.push((init?.headers as Record<string, string> | undefined)?.["x-goog-api-key"]);
      gemini3RequestBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      assert.equal(
        (init?.headers as Record<string, string> | undefined)?.["Api-Revision"],
        undefined,
        "production image generation does not send beta Interactions API headers by default",
      );
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: "image/svg+xml",
                      data: generated.toString("base64"),
                    },
                  },
                ],
              },
              finishReason: "STOP",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response("unexpected endpoint", { status: 500 });
  };

  const gemini3Rendered = await generateCinematicStillWithMetadata({
    prompt: "Render a realistic wedding gallery QA frame.",
    coupleReference: reference,
    coupleReferences,
    venueReference: reference,
    venueReferences,
    aspectRatio: "1:1",
  });
  assert.equal(
    gemini3Rendered.buffer.equals(generated),
    true,
    "Gemini 3 stable generateContent path returns the generated image",
  );
  assert.deepEqual(
    gemini3FetchCalls,
    ["https://mock-gemini.invalid/v1beta/models/gemini-3-pro-image:generateContent"],
    "Gemini 3 image models use the stable generateContent endpoint by default, with no API key in the URL",
  );
  assert.deepEqual(
    gemini3ApiKeyHeaders,
    ["test-key"],
    "Gemini image requests authenticate with the x-goog-api-key header so the key never lands in URL logs",
  );
  const gemini3Body = gemini3RequestBody as {
    contents?: unknown[];
    generationConfig?: {
      imageConfig?: { aspectRatio?: string; imageSize?: string };
    };
  } | null;
  assert.equal(gemini3Body?.generationConfig?.imageConfig?.aspectRatio, "1:1");
  assert.equal(gemini3Body?.generationConfig?.imageConfig?.imageSize, "2K");
  const gemini3Parts = ((gemini3Body?.contents?.[0] as { parts?: unknown[] } | undefined)
    ?.parts ?? []) as Array<{ text?: string; inlineData?: unknown }>;
  assert.equal(
    gemini3Parts.filter((part) => part.inlineData).length,
    9,
    "Gemini 3 Pro stable path sends 3 couple refs plus 6 high-fidelity venue refs",
  );
  const gemini3TextParts = gemini3Parts.map((part) => part.text ?? "").join("\n");
  assert.ok(
    gemini3TextParts.includes("COUPLE IDENTITY MANIFEST") &&
      gemini3TextParts.includes("IDENTITY HARD CONSTRAINT") &&
      gemini3TextParts.includes("VENUE SCENE MANIFEST") &&
      gemini3TextParts.includes("VENUE COVERAGE ROLES") &&
      gemini3TextParts.includes("INPUT IMAGE 4: Exterior or signature facade") &&
      gemini3TextParts.includes("INPUT IMAGE 5: Ceremony space") &&
      gemini3TextParts.includes("COMPOSITING HARD CONSTRAINT"),
    "Gemini image prompt includes hard identity, venue coverage, and compositing constraints",
  );

  // --- OpenAI gpt-image-2.6 primary renderer -------------------------------
  process.env.OPENAI_API_KEY = "sk-test-openai-key";
  process.env.OPENAI_API_BASE_URL = "https://mock-openai.invalid/v1";
  process.env.IMAGE_MODELS = "gpt-image-2.6-sunburst";

  const openAiFetchCalls: string[] = [];
  let openAiForm: FormData | null = null;
  globalThis.fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    openAiFetchCalls.push(url);
    if (url.endsWith("/images/edits")) {
      assert.equal(init?.method, "POST", "gpt-image renders POST to the edits endpoint");
      assert.equal(
        (init?.headers as Record<string, string> | undefined)?.Authorization,
        "Bearer sk-test-openai-key",
        "gpt-image requests authenticate with a bearer token, never a query-string key",
      );
      openAiForm = init?.body as FormData;
      return new Response(
        JSON.stringify({
          data: [{ b64_json: generated.toString("base64") }],
          usage: { input_tokens: 1200, output_tokens: 4096 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response("unexpected endpoint", { status: 500 });
  };

  const openAiRendered = await generateCinematicStillWithMetadata({
    prompt: "Render a realistic wedding gallery QA frame.",
    coupleReference: reference,
    coupleReferences,
    venueReference: reference,
    venueReferences,
    aspectRatio: "1:1",
  });
  assert.equal(
    openAiRendered.model,
    "gpt-image-2.6-sunburst",
    "gpt-image-2.6-sunburst is the model recorded against the rendered frame",
  );
  assert.equal(
    openAiRendered.buffer.equals(generated),
    true,
    "the base64 image in data[].b64_json is decoded into the gallery frame",
  );
  assert.deepEqual(
    openAiFetchCalls,
    ["https://mock-openai.invalid/v1/images/edits"],
    "multi-reference gallery stills use the OpenAI image edits endpoint",
  );

  const submittedForm = openAiForm as FormData | null;
  assert.ok(submittedForm, "gpt-image requests send a multipart form body");
  assert.equal(submittedForm?.get("model"), "gpt-image-2.6-sunburst");
  assert.equal(submittedForm?.get("size"), "1536x1536", "1:1 scenes render at 1536x1536");
  assert.equal(submittedForm?.get("quality"), "high");
  assert.equal(
    submittedForm?.get("input_fidelity"),
    "high",
    "high input fidelity keeps both partners' faces and the real venue intact",
  );
  assert.equal(submittedForm?.get("n"), "1");
  assert.equal(submittedForm?.get("output_format"), "jpeg");
  assert.equal(
    submittedForm?.get("response_format"),
    null,
    "response_format is never sent: gpt-image models reject it and always answer with base64",
  );
  const submittedImages = submittedForm?.getAll("image[]") ?? [];
  assert.equal(
    submittedImages.length,
    14,
    "gpt-image edits carry 3 couple references plus 11 venue references",
  );
  const openAiPrompt = String(submittedForm?.get("prompt") ?? "");
  assert.ok(
    openAiPrompt.includes("COUPLE IDENTITY MANIFEST") &&
      openAiPrompt.includes("IDENTITY HARD CONSTRAINT") &&
      openAiPrompt.includes("VENUE SCENE MANIFEST") &&
      openAiPrompt.includes("VENUE COVERAGE ROLES") &&
      openAiPrompt.includes("COMPOSITING HARD CONSTRAINT") &&
      openAiPrompt.includes("INPUT IMAGE ORDER MANIFEST"),
    "gpt-image prompt folds the per-image labels into one ordered manifest",
  );
  assert.ok(
    openAiPrompt.indexOf("INPUT IMAGE 1: COUPLE IDENTITY REFERENCE 1") <
      openAiPrompt.indexOf("INPUT IMAGE 4: VENUE"),
    "the prompt manifest lists couple references before venue references, matching upload order",
  );

  delete process.env.IMAGE_MODELS;
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_BASE_URL;

  const blurryGenerated = await referenceQualityImage("blurry");
  globalThis.fetch = async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("/models/gemini-3-pro-image:generateContent")) {
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: "image/jpeg",
                      data: blurryGenerated.toString("base64"),
                    },
                  },
                ],
              },
              finishReason: "STOP",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response("unexpected endpoint", { status: 500 });
  };
  await assert.rejects(
    async () =>
      generateCinematicStillWithMetadata({
        prompt: "Render a realistic wedding gallery QA frame.",
        coupleReference: reference,
        coupleReferences,
        venueReference: reference,
        venueReferences,
        aspectRatio: "1:1",
      }),
    /blurry|low-detail|contrast|unusably small/,
    "generation rejects blurry or low-detail image outputs before storing gallery assets",
  );

  process.env.GEMINI_IMAGE_MODELS = "primary-unavailable,fallback-working";
  delete process.env.GEMINI_IMAGE_MODEL;
  delete process.env.GEMINI_IMAGE_FALLBACK_MODELS;

  const fetchCalls: string[] = [];
  let fallbackRequestBody: Record<string, unknown> | null = null;
  globalThis.fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    fetchCalls.push(url);
    if (url.includes("/models/primary-unavailable:generateContent")) {
      return new Response(JSON.stringify({ error: { message: "model not found" } }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.includes("/models/fallback-working:generateContent")) {
      fallbackRequestBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: "image/svg+xml",
                      data: generated.toString("base64"),
                    },
                  },
                ],
              },
              finishReason: "STOP",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response("unexpected model", { status: 500 });
  };

  const rendered = await generateCinematicStillWithMetadata({
    prompt: "Render a realistic wedding gallery QA frame.",
    coupleReference: reference,
    coupleReferences,
    venueReference: reference,
    venueReferences,
    aspectRatio: "1:1",
  });
  assert.equal(rendered.buffer.equals(generated), true, "fallback model returns the generated image");
  assert.equal(rendered.model, "fallback-working", "generator reports the model that produced the image");
  assert.deepEqual(
    fetchCalls.map((url) => url.match(/models\/([^:]+):generateContent/)?.[1]),
    ["primary-unavailable", "fallback-working"],
    "generation tries the primary model, then the fallback model",
  );
  const requestBody = fallbackRequestBody as { contents?: unknown[] } | null;
  const fallbackParts = ((requestBody?.contents?.[0] as { parts?: unknown[] } | undefined)
    ?.parts ?? []) as Array<{ text?: string; inlineData?: unknown }>;
  const fallbackTextParts = fallbackParts.map((part) => part.text ?? "").join("\n");
  assert.equal(
    fallbackParts.filter((part) => part.inlineData).length,
    14,
    "generation sends the maximum supported Gemini 3 reference set: 3 couple refs plus 11 venue refs",
  );
  assert.ok(
    fallbackTextParts.includes("COUPLE IDENTITY REFERENCE 1"),
    "generation labels couple identity references in the Gemini payload",
  );
  assert.ok(
    fallbackTextParts.includes("Partner A and Partner B"),
    "generation asks the image model to maintain two stable partner identities across all references",
  );
  assert.ok(
    fallbackTextParts.includes("TOGETHER REFERENCE") &&
      fallbackTextParts.includes("PARTNER A FACE REFERENCE") &&
      fallbackTextParts.includes("PARTNER B FACE REFERENCE"),
    "generation labels couple references with ordered partner-specific roles for likeness preservation",
  );
  assert.ok(
    fallbackTextParts.includes("If the uploaded order differs"),
    "generation can recover when couple reference uploads do not follow the preferred order",
  );
  assert.ok(
    fallbackTextParts.includes("COUPLE IDENTITY REFERENCE 2"),
    "generation sends all couple references with identity labels",
  );
  assert.ok(
    fallbackTextParts.includes("COUPLE IDENTITY REFERENCE 3"),
    "generation sends the third couple reference when provided",
  );
  assert.ok(
    fallbackTextParts.includes("VENUE SCENE ANCHOR"),
    "generation labels the first venue reference as the scene anchor",
  );
  assert.ok(
    fallbackTextParts.includes("VENUE SCENE ANCHOR 1 (Exterior or signature facade)"),
    "generation labels the scene anchor with its explicit venue coverage role",
  );
  assert.ok(
    fallbackTextParts.includes("VENUE HIGH-FIDELITY CONTEXT REFERENCE 2"),
    "generation labels the strongest additional venue references as high-fidelity context",
  );
  assert.ok(
    fallbackTextParts.includes("VENUE HIGH-FIDELITY CONTEXT REFERENCE 2 (Ceremony space)"),
    "generation labels additional venue references with explicit coverage roles",
  );
  assert.ok(
    fallbackTextParts.includes("VENUE BROAD CONTEXT REFERENCE 11"),
    "generation preserves broad venue context up to the 14-image request limit for legacy/custom models",
  );
  assert.equal(
    fallbackTextParts.includes("VENUE CONTEXT REFERENCE 12"),
    false,
    "generation does not exceed the Gemini 3 14-reference-image request limit",
  );

  console.log("security smoke passed");
} finally {
  globalThis.fetch = originalFetch;
  restoreEnv();
}
