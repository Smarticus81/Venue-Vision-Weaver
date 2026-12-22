/** Drafts use the venue's mail and messaging accounts. Only the public upload
 * URL belongs in an invitation, never an email, upload token or gallery URL. */
export function coupleInvitation(venueName: string, url: string, appleMobile: boolean) {
  const name = venueName.replace(/[\r\n\t]+/g, " ").trim();
  const subject = `Your wedding at ${name}`;
  const note = `Picture your wedding at ${name}. Add 2 or 3 photos, starting with one together, to create your private gallery and video.`;
  const message = `${note}\n${url}`;
  const body = [
    "Hi!",
    note,
    "Choose a style, enter your email and select “Make our gallery”. You can follow along on the page while we prepare your four pictures and short video.",
    url,
    name,
  ].join("\r\n\r\n");
  return {
    subject, note, message,
    mailto: `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
    sms: `sms:${appleMobile ? "&" : "?"}body=${encodeURIComponent(message)}`,
  };
}
