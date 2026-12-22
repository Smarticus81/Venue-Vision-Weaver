import assert from "node:assert/strict";
import { test } from "node:test";
import { coupleInvitation } from "./coupleInvitation.ts";

const url = "https://venue.example/preview/chapel";
test("mail draft has no recipient, preserves venue punctuation and links to the upload page", () => {
  const invitation = coupleInvitation("M & J – Chapel #1", url, false);
  const mail = new URL(invitation.mailto);
  assert.equal(mail.protocol, "mailto:");
  assert.equal(mail.pathname, "");
  assert.equal(mail.searchParams.get("subject"), "Your wedding at M & J – Chapel #1");
  const body = mail.searchParams.get("body")!;
  for (const word of ["2 or 3 photos", "one together", "Make our gallery", "video", url]) {
    assert.ok(body.includes(word), word);
  }
  const injected = new URL(coupleInvitation("Chapel\r\nBcc: x@example.test&cc=y", url, false).mailto);
  assert.deepEqual([...injected.searchParams.keys()], ["subject", "body"]);
  assert.doesNotMatch(injected.searchParams.get("subject")!, /[\r\n]/);
});

test("iOS and other SMS clients get the same invitation as the clipboard", () => {
  for (const apple of [true, false]) {
    const { sms, message } = coupleInvitation("Hall & Garden", url, apple);
    assert.ok(sms.startsWith(apple ? "sms:&body=" : "sms:?body="));
    assert.equal(decodeURIComponent(sms.split("body=")[1]), message);
    assert.ok(message.endsWith(url));
  }
});
