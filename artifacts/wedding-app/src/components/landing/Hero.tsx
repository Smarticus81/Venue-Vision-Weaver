import { ArrowLeft, ArrowRight, Check, Images } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import type { TrialConfig } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { GALLERY_FRAMES } from "@/lib/brandAssets";
import { track } from "@/lib/track";

const scenes = [
  { id: "terrace", label: "Venue", alt: "Empty stone terrace at a hillside villa in the evening sun" },
  { id: "villa", label: "Wedding", alt: "A newlywed couple walking together across the same villa terrace" },
];

function SampleGallery() {
  const [index, setIndex] = useState(0);
  const frame = GALLERY_FRAMES[index]!;
  const move = (delta: number) => setIndex((i) => (i + delta + GALLERY_FRAMES.length) % GALLERY_FRAMES.length);
  return (
    <Dialog>
      <DialogTrigger className="gv-sample">
        <Images size={19} aria-hidden />
        View examples
      </DialogTrigger>
      <DialogContent
        className="gv-lightbox"
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") move(-1);
          if (event.key === "ArrowRight") move(1);
        }}
      >
        <DialogTitle>Wedding previews</DialogTitle>
        <DialogDescription>AI examples from different spaces</DialogDescription>
        <img src={frame.src} alt={frame.alt} />
        <div>
          <button type="button" aria-label="Previous image" onClick={() => move(-1)}>
            <ArrowLeft />
          </button>
          <span aria-live="polite">
            {index + 1} / 4 &ensp; {index === 3 ? "Evening walk" : frame.label}
          </span>
          <button type="button" aria-label="Next image" onClick={() => move(1)}>
            <ArrowRight />
          </button>
        </div>
        <Link
          href="/create-venue"
          className="action-primary"
          data-testid="sample-register"
          onClick={() => track("cta_click", { placement: "sample_gallery" })}
        >
          Try it at your venue <ArrowRight size={17} aria-hidden />
        </Link>
      </DialogContent>
    </Dialog>
  );
}

export function Hero({ trial }: { trial: TrialConfig }) {
  const [active, setActive] = useState("villa");
  return (
    <section className="gv-hero" aria-labelledby="gv-title">
      <div className="gv-stage">
        {scenes.map(({ id, alt }) => (
          <img
            key={id}
            src={`/brand/${id}-1920.webp`}
            srcSet={`/brand/${id}-960.webp 960w, /brand/${id}-1920.webp 1920w`}
            sizes="(max-width: 680px) 960px, 100vw"
            fetchPriority={id === "villa" ? "high" : "low"}
            width={1920}
            height={819}
            aria-hidden={active !== id}
            alt={alt}
          />
        ))}
      </div>
      <div className="gv-copy page-width">
        <p className="gv-kicker">For wedding venues</p>
        <h1 id="gv-title">
          Your venue.
          <br />
          Their wedding.
        </h1>
        <p>
          Show couples their wedding at your venue with four AI photos, a short film and a direct link to check
          their date.
        </p>
        <div className="gv-actions">
          <Link
            href="/create-venue"
            className="action-primary"
            data-testid="venue-hero-register"
            onClick={() => track("cta_click", { placement: "hero" })}
          >
            Start free <ArrowRight size={19} aria-hidden />
          </Link>
          <SampleGallery />
        </div>
        <small>
          {trial.credits} free galleries · {trial.days} days · No card required
        </small>
      </div>
      <div className="gv-caption page-width">
        <span>AI preview &nbsp; / &nbsp; Villa terrace</span>
        <div role="group" aria-label="Compare the venue before and after">
          {scenes.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={active === id} onClick={() => setActive(id)}>
              <img src={`/brand/${id}-960.webp`} alt="" />
              {label} {active === id && <Check aria-hidden size={15} />}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
