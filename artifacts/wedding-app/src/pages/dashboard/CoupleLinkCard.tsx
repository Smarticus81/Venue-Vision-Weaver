import { useEffect, useState } from "react";
import { Check, Copy, Download, ExternalLink, Mail, MessageSquare, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/copy";
import { coupleInvitation } from "./coupleInvitation";
import type { DashboardContext } from "./types";
import { semantic } from "@workspace/brand";

export function CoupleLinkCard({ ctx }: { ctx: DashboardContext }) {
  if (!ctx.readiness.ready || !ctx.spend.ok) {
    const photos = !ctx.readiness.ready;
    return (
      <section className="dash-card grid gap-3 justify-items-start">
        <h2 className="text-lg">Invite a couple</h2>
        <p className="field-hint">{photos ? "Add one venue photo to open your couple link." : "Resume gallery creation before inviting a couple."}</p>
        <Button type="button" variant="outline" onClick={() => ctx.goTo(photos ? "photos" : "billing")}>
          {photos ? "Add a photo" : "Plan & credits"}
        </Button>
      </section>
    );
  }
  return <Invitation key={ctx.coupleUrl} url={ctx.coupleUrl} venueName={ctx.venue.name} />;
}

function Invitation({ url, venueName }: { url: string; venueName: string }) {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const invite = coupleInvitation(venueName, url, ios);
  const [svg, setSvg] = useState<string | null>(null);
  const [png, setPng] = useState<string | null>(null);
  const [copied, setCopied] = useState<"link" | "message" | null>(null);
  const [fallback, setFallback] = useState<string | null>(null);

  async function copy(kind: "link" | "message") {
    const value = kind === "link" ? url : invite.message;
    const ok = await copyText(value);
    setCopied(ok ? kind : null);
    setFallback(ok ? null : value);
  }

  async function share() {
    try {
      await navigator.share({ title: invite.subject, text: invite.note, url });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) setFallback(invite.message);
    }
  }

  useEffect(() => {
    let cancelled = false;
    void import("qrcode").then(async (QRCode) => {
      const [markup, dataUrl] = await Promise.all([
        QRCode.toString(url, {
          type: "svg",
          margin: 4,
          errorCorrectionLevel: "M",
          color: { dark: semantic.text, light: semantic.surfaceRaised },
        }),
        QRCode.toDataURL(url, {
          width: 1024,
          margin: 2,
          errorCorrectionLevel: "M",
          color: { dark: "#000000", light: "#ffffff" },
        }),
      ]);
      if (!cancelled) {
        setSvg(markup);
        setPng(dataUrl);
      }
    }).catch(() => { if (!cancelled) { setSvg(null); setPng(null); } });
    return () => {
      cancelled = true;
    };
  }, [url]);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(null), 1800);
    return () => window.clearTimeout(t);
  }, [copied]);

  return (
    <section className="dash-card flex min-w-0 flex-wrap items-center gap-5" aria-labelledby="couple-link-title">
      <div className="min-w-0 flex-1 basis-72">
        <h2 className="text-xl" id="couple-link-title">Invite a couple</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Couples upload their own photos for four wedding pictures and a short video.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button asChild variant="brand" size="sm" data-testid="invite-email">
            <a href={invite.mailto}><Mail size={16} /> Email</a>
          </Button>
          <Button asChild variant="outline" size="sm" data-testid="invite-text">
            <a href={invite.sms}><MessageSquare size={16} /> Text</a>
          </Button>
          {typeof navigator.share === "function" && (
            <Button type="button" variant="outline" size="sm" onClick={() => void share()}>
              <Share2 size={16} /> Share
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={() => void copy("message")} data-testid="invite-copy">
            {copied === "message" ? <Check size={16} /> : <Copy size={16} />}
            {copied === "message" ? "Copied" : "Copy invitation"}
          </Button>
        </div>
        <p className="field-hint mt-2">Choose a recipient and send the draft in your email or messaging app.</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 border-t border-card-border pt-2">
          <a href={url} target="_blank" rel="noreferrer" className="min-w-0 text-sm text-brand underline underline-offset-4 [overflow-wrap:anywhere]" data-testid="couple-link-open">
            <span data-testid="couple-link-url">{url.replace(/^https?:\/\//, "")}</span> <ExternalLink className="inline" size={14} />
          </a>
          <Button type="button" variant="ghost" size="sm" className="px-0" onClick={() => void copy("link")} data-testid="couple-link-copy">
            {copied === "link" ? <Check size={14} /> : <Copy size={14} />}
            {copied === "link" ? "Copied" : "Copy link"}
          </Button>
        </div>
        {fallback && (
          <label className="mt-2 block text-sm">
            Select and copy this invitation
            <textarea className="mt-1 w-full rounded-md border bg-background p-3" readOnly value={fallback}
              rows={4} onFocus={(event) => event.currentTarget.select()} />
          </label>
        )}
      </div>
      {svg && png && (
        <a href={png} download="glimpse-venue-couple-qr.png"
          className="mx-auto flex shrink-0 flex-col items-center text-xs text-muted-foreground hover:text-foreground">
          <div className="h-28 w-28 [&>svg]:h-full [&>svg]:w-full" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
          <span className="inline-flex items-center gap-1 py-2"><Download size={14} /> Download QR</span>
        </a>
      )}
    </section>
  );
}
