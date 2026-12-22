import { useEffect, useRef, useState } from "react";
import { Globe, ImagePlus, Loader2, RefreshCw, Trash2, Upload, X } from "lucide-react";
import {
  useAddVenueMedia,
  useDeleteVenueMedia,
  useImportVenueWebsiteMedia,
  type VenueMediaItem,
} from "@workspace/api-client-react";
import { useUpload } from "@workspace/object-storage-web";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { normalizeWebsiteInput } from "@/lib/venueSlug";
import { apiErrorMessage, describeApiError } from "./errors";
import { planUploads, ACCEPTED_IMAGE_TYPES } from "./photoQueue";
import { venueReferenceUrl } from "./storageUrls";
import type { DashboardContext } from "./types";
import { Note, SectionHead, formatBytes } from "./ui";

interface QueueItem {
  id: string;
  file: File;
  preview: string;
  status: "queued" | "uploading" | "saving" | "done" | "error";
  error?: string;
}

let queueSeq = 0;

export function VenuePhotos({ ctx, importRequested }: { ctx: DashboardContext; importRequested: boolean }) {
  const { toast } = useToast();
  const { slug, media, venue, readiness } = ctx;
  // The server lets organization admins import (it adds photos and saves the website).
  const canImport = ctx.billing.isAdmin;
  const inputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VenueMediaItem | null>(null);
  const [busyMediaId, setBusyMediaId] = useState<number | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<VenueMediaItem | null>(null);
  const [websiteInput, setWebsiteInput] = useState("");
  const [importNote, setImportNote] = useState<string | null>(null);
  const queueRef = useRef<QueueItem[]>([]);
  queueRef.current = queue;

  const addMedia = useAddVenueMedia();
  const deleteMedia = useDeleteVenueMedia();
  const importMedia = useImportVenueWebsiteMedia();
  const { uploadFile, progress } = useUpload({ purpose: "venue", venueSlug: slug });

  useEffect(() => {
    return () => {
      queueRef.current.forEach((item) => URL.revokeObjectURL(item.preview));
    };
  }, []);

  const addFiles = (files: File[]) => {
    const plan = planUploads(files, media, queueRef.current.filter((q) => q.status !== "done").length);
    if (plan.rejected.some((r) => r.reason === "type")) {
      toast({ title: "Use JPG, PNG or WebP photos", variant: "destructive" });
    }
    if (plan.rejected.some((r) => r.reason === "limit")) {
      toast({ title: "That is enough for one batch", description: "Upload these first, then add more." });
    }
    if (plan.accepted.length === 0) return;
    setQueue((prev) => [
      ...prev,
      ...plan.accepted.map((file) => ({
        id: `q${++queueSeq}`,
        file,
        preview: URL.createObjectURL(file),
        status: "queued" as const,
      })),
    ]);
  };

  const onPicked = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    addFiles(files);
  };

  const removeQueued = (id: string) => {
    setQueue((prev) => {
      const item = prev.find((q) => q.id === id);
      if (item) URL.revokeObjectURL(item.preview);
      return prev.filter((q) => q.id !== id);
    });
  };

  const patchQueue = (id: string, patch: Partial<QueueItem>) =>
    setQueue((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));

  const registerPhoto = async (objectKey: string, displayOrder: number) => {
    await addMedia.mutateAsync({ slug, data: { objectKey, displayOrder } });
  };

  const startUpload = async () => {
    const pending = queueRef.current.filter((q) => q.status === "queued" || q.status === "error");
    if (pending.length === 0) return;
    setUploading(true);
    let saved = 0;
    let order = media.reduce((next, item) => Math.max(next, item.displayOrder + 1), 0);
    for (const item of pending) {
      patchQueue(item.id, { status: "uploading", error: undefined });
      try {
        const uploaded = await uploadFile(item.file);
        if (!uploaded) throw new Error("Upload failed. Check the connection and try again.");
        patchQueue(item.id, { status: "saving" });
        await registerPhoto(uploaded.objectPath, order++);
        patchQueue(item.id, { status: "done" });
        saved += 1;
      } catch (err) {
        patchQueue(item.id, { status: "error", error: apiErrorMessage(err, "This photo was not saved.") });
      }
    }
    setUploading(false);
    if (saved > 0) {
      await ctx.refreshMedia();
      toast({ title: saved === 1 ? "Venue photo added" : `${saved} venue photos added` });
      window.setTimeout(() => {
        setQueue((prev) => {
          prev.filter((q) => q.status === "done").forEach((q) => URL.revokeObjectURL(q.preview));
          return prev.filter((q) => q.status !== "done");
        });
      }, 1200);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    try {
      await deleteMedia.mutateAsync({ slug, mediaId: target.id });
      setDeleteTarget(null);
      await ctx.refreshMedia();
      toast({ title: "Photo removed" });
    } catch (err) {
      toast({ title: "Could not remove the photo", description: apiErrorMessage(err, "Try again."), variant: "destructive" });
    }
  };

  const onReplacePicked = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    const target = replaceTarget;
    setReplaceTarget(null);
    if (!file || !target) return;
    setBusyMediaId(target.id);
    try {
      const uploaded = await uploadFile(file);
      if (!uploaded) throw new Error("Upload failed.");
      await registerPhoto(uploaded.objectPath, target.displayOrder);
      await deleteMedia.mutateAsync({ slug, mediaId: target.id });
      toast({ title: "Venue photo replaced" });
    } catch (err) {
      toast({ title: "Could not replace the photo", description: apiErrorMessage(err, "The old photo is still in place."), variant: "destructive" });
    } finally {
      setBusyMediaId(null);
      await ctx.refreshMedia();
    }
  };

  const runImport = async (overrideUrl?: string) => {
    setImportNote(null);
    try {
      const result = await importMedia.mutateAsync({ slug, data: overrideUrl ? { websiteUrl: overrideUrl } : {} });
      await Promise.all([ctx.refreshMedia(), ctx.refreshDashboard()]);
      if (result.imported.length === 0) {
        setImportNote(
          result.candidatesFound > 0
            ? "We found photos on the site but none were usable as venue references. Add them by hand."
            : "We could not find usable space photos on the site. Add them by hand.",
        );
      } else {
        setImportNote(
          `${result.imported.length} ${result.imported.length === 1 ? "photo" : "photos"} imported from your website. Remove any photos you don’t want to use.`,
        );
      }
      if (result.warnings.length > 0) setImportNote((n) => `${n ?? ""} ${result.warnings[0]}`.trim());
    } catch (err) {
      const failure = describeApiError(err);
      if (failure.status === 429) setImportNote("The import already ran recently. Try again in a little while.");
      else setImportNote(apiErrorMessage(err, "The import did not run."));
    }
  };

  const importOnce = useRef(false);
  useEffect(() => {
    if (!importRequested || importOnce.current || !canImport) return;
    if (!venue.websiteUrl || venue.websiteImportedAt) return;
    importOnce.current = true;
    void runImport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importRequested, canImport, venue.websiteUrl, venue.websiteImportedAt]);

  const activeQueue = queue.filter((q) => q.status !== "done");
  const uploadable = activeQueue.filter((q) => q.status === "queued" || q.status === "error").length;
  const websiteNormalized = normalizeWebsiteInput(websiteInput);

  return (
    <section className="dash-section" aria-labelledby="venue-photos-title">
      <SectionHead
        id="venue-photos-title"
        title="Venue photos"
        description={readiness.ready
          ? "These photos guide every gallery and video. Add more angles whenever you like."
          : "One clear photo of your venue is enough. Add more if you’d like to show different spaces."}
        aside={
          <>
            <Button type="button" variant="outline" onClick={() => inputRef.current?.click()} disabled={uploading} data-testid="venue-photos-add">
              <ImagePlus className="h-4 w-4" /> Add photos
            </Button>
            {venue.websiteUrl && canImport ? (
              <Button type="button" variant="ghost" onClick={() => void runImport()} disabled={importMedia.isPending} data-testid="venue-photos-import">
                {importMedia.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
                Import from website
              </Button>
            ) : null}
          </>
        }
      />

      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED_IMAGE_TYPES.join(",")}
        className="hidden"
        onChange={onPicked}
        data-testid="venue-photo-input"
      />
      <input ref={replaceInputRef} type="file" accept={ACCEPTED_IMAGE_TYPES.join(",")} className="hidden" onChange={onReplacePicked} />

      {importNote ? (
        <Note tone={importMedia.isError ? "warn" : "info"} role="status">
          {importNote}
        </Note>
      ) : importMedia.isPending ? (
        <Note role="status">Reading {venue.websiteUrl?.replace(/^https?:\/\//, "")} for photos of your spaces…</Note>
      ) : null}

      {!venue.websiteUrl && canImport ? (
        <form
          className="dash-card dash-card-tight flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (websiteNormalized) void runImport(websiteNormalized);
          }}
        >
          <div className="field flex-1">
            <label htmlFor="import-website">Pull photos from your website</label>
            <Input
              id="import-website"
              type="url"
              inputMode="url"
              placeholder="yourvenue.com"
              value={websiteInput}
              onChange={(e) => setWebsiteInput(e.target.value)}
              aria-describedby="import-website-hint"
            />
            <p id="import-website-hint" className="field-hint">
              We’ll save this address and import photos. You can remove any you don’t want to use.
            </p>
          </div>
          <Button type="submit" variant="outline" disabled={!websiteNormalized || importMedia.isPending} data-testid="venue-photos-import">
            {importMedia.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
            Import
          </Button>
        </form>
      ) : null}

      {activeQueue.length > 0 ? (
        <div className="dash-card dash-section" aria-live="polite">
          <div className="dash-section-head">
            <div>
              <h2 className="text-lg">Ready to upload</h2>
            </div>
            <Button type="button" variant="brand" onClick={() => void startUpload()} disabled={uploading || uploadable === 0} data-testid="venue-photos-upload">
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {uploading ? `Uploading ${progress}%` : `Upload ${uploadable} ${uploadable === 1 ? "photo" : "photos"}`}
            </Button>
          </div>
          <ul className="upload-queue">
            {activeQueue.map((item) => (
              <li key={item.id} className="upload-queue-item">
                <img src={item.preview} alt="" />
                <div className="min-w-0">
                  <p className="upload-queue-name">{item.file.name}</p>
                  <p className="upload-queue-size">
                    {formatBytes(item.file.size)}
                    {item.status === "uploading" ? " · uploading" : item.status === "saving" ? " · saving" : item.status === "error" ? ` · ${item.error}` : ""}
                  </p>
                  {item.status === "uploading" ? (
                    <div className="upload-progress mt-1" aria-hidden="true">
                      <span style={{ width: `${progress}%` }} />
                    </div>
                  ) : null}
                </div>
                <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${item.file.name} from the upload`} onClick={() => removeQueued(item.id)} disabled={item.status === "uploading" || item.status === "saving"}>
                  <X className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {media.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg">{media.length} {media.length === 1 ? "photo" : "photos"} saved</h2>
            <Button type="button" variant="outline" onClick={() => ctx.goTo("galleries")} data-testid="venue-share-link">
              Invite a couple
            </Button>
          </div>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" data-testid="venue-photo-library">
            {media.map((item, index) => (
              <li key={item.id} className="overflow-hidden rounded-lg border border-card-border bg-card">
                <img
                  className="aspect-[4/3] w-full bg-soft object-cover"
                  src={venueReferenceUrl(item.objectKey, slug)}
                  alt={`${venue.name} photo ${index + 1}`}
                  loading="lazy"
                />
                <div className="flex flex-wrap items-center justify-between gap-1 p-2">
                  <Button type="button" variant="ghost" size="sm"
                    aria-label={`Replace photo ${index + 1}`}
                    disabled={busyMediaId !== null || uploading}
                    onClick={() => {
                      setReplaceTarget(item);
                      replaceInputRef.current?.click();
                    }}>
                    {busyMediaId === item.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                    Replace
                  </Button>
                  <Button type="button" variant="ghost" size="sm" className="text-destructive"
                    aria-label={`Remove photo ${index + 1}`} data-testid={`venue-media-delete-${item.id}`}
                    disabled={busyMediaId !== null || uploading} onClick={() => setDeleteTarget(item)}>
                    <Trash2 className="h-4 w-4" /> Remove
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && !deleteMedia.isPending && setDeleteTarget(null)}>
        <DialogContent>
          <DialogTitle>Remove this photo?</DialogTitle>
          <DialogDescription>
            {media.length === 1
              ? "This is your last photo. New galleries will pause until you add another."
              : "Galleries already made keep their images. New ones will stop using this photo."}
          </DialogDescription>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleteMedia.isPending}>
              Keep photo
            </Button>
            <Button type="button" variant="destructive" onClick={() => void confirmDelete()} disabled={deleteMedia.isPending} data-testid="venue-media-delete-confirm">
              {deleteMedia.isPending ? "Removing…" : "Remove photo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
