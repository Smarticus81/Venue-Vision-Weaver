import { test } from "node:test";
import assert from "node:assert/strict";
import { isAcceptedImageType, planUploads } from "./photoQueue.ts";

const jpg = (name: string) => ({ name, type: "image/jpeg" });

test("one or many photos keep their order without an assigned category", () => {
  const files = [jpg("a"), jpg("b"), jpg("c")];
  assert.deepEqual(planUploads(files, []).accepted, files);
  assert.deepEqual(planUploads(files.slice(0, 1), [{ coverage: "ceremony" }]).accepted, [files[0]]);
});

test("planUploads rejects non-images and files past the limits", () => {
  const plan = planUploads([jpg("a"), { name: "doc", type: "application/pdf" }], []);
  assert.equal(plan.accepted.length, 1);
  assert.deepEqual(plan.rejected.map((r) => r.reason), ["type"]);
  const full = planUploads([jpg("a"), jpg("b")], Array.from({ length: 19 }, () => ({ coverage: "detail" })));
  assert.equal(full.accepted.length, 1);
  assert.deepEqual(full.rejected.map((r) => r.reason), ["limit"]);
  const batch = planUploads(Array.from({ length: 12 }, (_, i) => jpg(String(i))), []);
  assert.equal(batch.accepted.length, 10);
  assert.equal(batch.rejected.length, 2);
  assert.equal(planUploads([jpg("a"), jpg("b")], [], 9).accepted.length, 1);
});

test("accepted image types", () => {
  assert.equal(isAcceptedImageType("image/png"), true);
  // The upload endpoint accepts JPG, PNG and WebP only; iOS converts HEIC
  // to JPEG when the file input does not list it.
  assert.equal(isAcceptedImageType("image/heic"), false);
  assert.equal(isAcceptedImageType("image/gif"), false);
  assert.equal(isAcceptedImageType(undefined), false);

});
