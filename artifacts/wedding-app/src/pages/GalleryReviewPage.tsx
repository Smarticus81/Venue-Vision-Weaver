import { SignedIn, SignedOut, SignIn, useAuth } from "@clerk/clerk-react";
import { useState } from "react";
import { Link, useParams } from "wouter";
import { getGetSessionQueryKey, useGetSession, useSendSessionEmail } from "@workspace/api-client-react";
import { ClerkSetupNotice, ClerkWidgetFrame, OrgGate, Pending } from "@/components/auth/OrgGate";
import { FormLayout } from "@/components/layout/SiteChrome";
import { Button } from "@/components/ui/button";
import { brandAppearance, clerkConfigured } from "@/lib/clerk";
import { dashboardPathForVenue } from "./dashboard/dashboardRoute";
import { apiErrorMessage } from "./dashboard/errors";
import { ownerAssetUrl } from "./dashboard/storageUrls";

/** The review link identifies a session. Only the venue's organization can read it. */
export default function GalleryReviewPage() {
  const { id = "" } = useParams<{ id: string }>();
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) return <Unavailable />;
  if (!clerkConfigured) return <ClerkSetupNotice />;
  return (
    <ClerkWidgetFrame>
      <SignedOut>
        <FormLayout
          label="Private gallery"
          title="Sign in to review"
          description="Use your venue account to see the photos and video before sharing them with the couple."
        >
          <SignIn appearance={brandAppearance} routing="hash" forceRedirectUrl={`/dashboard/review/${id}`} />
        </FormLayout>
      </SignedOut>
      <SignedIn>
        <OrgGate><Review key={id} id={Number(id)} /></OrgGate>
      </SignedIn>
    </ClerkWidgetFrame>
  );
}

function Unavailable() {
  return (
    <main className="mx-auto max-w-lg px-6 py-24">
      <h1 className="font-display text-3xl">Gallery unavailable</h1>
      <p className="my-5">Check that you signed in with the venue account that received this email.</p>
      <Link href="/dashboard" className="text-link">Open dashboard</Link>
    </main>
  );
}

function Review({ id }: { id: number }) {
  const { orgId, userId } = useAuth();
  const query = useGetSession(id, {
    query: {
      queryKey: [...getGetSessionQueryKey(id), "review", orgId, userId],
      enabled: Boolean(orgId && userId),
      gcTime: 0,
      retry: 1,
    },
  });
  const send = useSendSessionEmail();
  const [selected, setSelected] = useState<number | null>(null);
  const session = query.data;
  if (query.isPending) return <Pending label="Opening private gallery" />;
  if (query.isError || !session) return <Unavailable />;

  const photos = session.generatedAssets.filter(a => a.assetType === "image").sort((a, b) => a.displayOrder - b.displayOrder);
  const video = session.generatedAssets.find(a => a.assetType === "video");
  const unjudged = photos.some(a => a.qualityReport?.judgeStatus === "unjudged");
  const complete = session.status === "ready" && photos.length === 4 && video;
  const current = photos.find(a => a.id === selected);
  const dashboard = dashboardPathForVenue(session.venue?.slug);
  const held = session.deliveryHeld && !send.isSuccess;

  return (
    <main className="mx-auto max-w-5xl px-5 py-8 md:px-10">
      <nav className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <Link href={dashboard} className="text-link">← Couple galleries</Link>
        <span className="eyebrow">{session.venue?.name} · Private preview #{id}</span>
      </nav>
      <h1 className="font-display text-3xl md:text-5xl">{session.coupleName || "Gallery review"}</h1>
      {!complete ? (
        <p className="mt-5" role="status">This gallery isn't ready for review. Check its status on your dashboard.</p>
      ) : (
        <>
          <p className="my-5 max-w-2xl text-muted-foreground">
            {held && (unjudged ? "The automatic check couldn't finish. " : "Awaiting your approval. ")}
            Check both faces, relative heights and venue details in all four photos and the video.
          </p>
          <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-black">
            {current ? (
              <img className="h-full w-full object-contain" src={ownerAssetUrl(current.objectKey)} alt={`Photo ${current.displayOrder} of 4`} />
            ) : (
              <video className="h-full w-full" controls playsInline preload="metadata" aria-label="Gallery video"
                src={ownerAssetUrl(video.objectKey)} poster={ownerAssetUrl(photos[0]!.objectKey)} />
            )}
          </div>
          <div className="my-4 grid grid-cols-5 gap-2 md:gap-4" role="group" aria-label="Review video and photos">
            <button type="button" className="aspect-video rounded bg-primary text-sm text-primary-foreground aria-pressed:ring-2 ring-primary ring-offset-2"
              aria-pressed={!current} onClick={() => setSelected(null)}>Video</button>
            {photos.map(photo => (
              <button type="button" key={photo.id} aria-pressed={current?.id === photo.id}
                className="aspect-video overflow-hidden rounded aria-pressed:ring-2 ring-primary ring-offset-2"
                onClick={() => setSelected(photo.id)}>
                <img className="h-full w-full object-cover" src={ownerAssetUrl(photo.objectKey)} alt={`Photo ${photo.displayOrder}`} />
              </button>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t pt-6">
            {send.isSuccess ? <p role="status">Gallery sent to {session.coupleEmail}.</p> : (
              session.kind === "couple" && session.coupleEmail && <>
                <p className="break-all">{session.coupleEmail}</p>
                <Button type="button" disabled={send.isPending}
                  onClick={() => send.mutate({ id, data: {} })}>
                  {send.isPending ? "Sending…" : held ? "Approve and email gallery" : "Email gallery"}
                </Button>
              </>
            )}
            {send.isError && <p role="alert">{apiErrorMessage(send.error, "Couldn't send this gallery. Try again.")}</p>}
          </div>
        </>
      )}
    </main>
  );
}
