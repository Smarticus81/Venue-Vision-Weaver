import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { BRAND_ASSETS, COMPARE_IMAGES } from "@/lib/brandAssets";
import { track } from "@/lib/track";

const photos = [COMPARE_IMAGES.room.src, COMPARE_IMAGES.couple.src, BRAND_ASSETS.frameFirstDance];
const steps = [
  [
    "Add your spaces",
    "Import photos from your website or upload them. Choose the spaces to feature and add your enquiry link.",
  ],
  [
    "Share one QR code",
    "At the tour, couples scan your card, choose two or three photos of themselves and pick a look. No account needed.",
  ],
  [
    "Follow up on interest",
    "Their private gallery links to your dates. See who opened it, shared it or clicked to check dates, then record the booking.",
  ],
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="gv-journey page-width">
      <p className="gv-kicker">How it works</p>
      <h2>From a tour to a date.</h2>
      <ol>
        {steps.map(([title, body], i) => (
          <li key={title}>
            <div className="gv-study">
              <img loading="lazy" src={photos[i]} alt="" />
              <small>Digital preview</small>
            </div>
            <h3>
              <span aria-hidden>0{i + 1}</span>
              {title}
            </h3>
            <p>{body}</p>
          </li>
        ))}
      </ol>
      <Link
        className="text-link"
        href="/create-venue"
        onClick={() => track("cta_click", { placement: "how_it_works" })}
      >
        Set up your venue <ArrowRight size={17} aria-hidden />
      </Link>
    </section>
  );
}
