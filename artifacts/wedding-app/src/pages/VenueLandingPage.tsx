import { ArrowRight } from "lucide-react";
import { useEffect } from "react";
import { Link } from "wouter";
import { SiteHeader, SiteFooter } from "@/components/layout/SiteChrome";
import { Hero } from "@/components/landing/Hero";
import { ProofRow } from "@/components/landing/ProofRow";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { RoiCalculator } from "@/components/landing/RoiCalculator";
import { PricingCards } from "@/components/landing/PricingCards";
import { Faq } from "@/components/landing/Faq";
import { usePublicConfig } from "@/lib/publicConfig";
import { track, trackOnce } from "@/lib/track";

export default function VenueLandingPage() {
  const config = usePublicConfig();

  useEffect(() => {
    trackOnce("landing_view:/", "landing_view", { page: "/" });
  }, []);

  return (
    <div className="site-page gv-landing">
      <SiteHeader />
      <main id="main-content">
        <Hero trial={config.trial} />
        <HowItWorks />
        <ProofRow config={config} />
        <details className="gv-calculator">
          <summary className="page-width">What could one more booking be worth?</summary>
          <RoiCalculator pricing={config.pricing} />
        </details>

        <section className="pricing-section page-width" aria-labelledby="pricing-heading" id="pricing">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Pricing</p>
              <h2 id="pricing-heading">Choose your plan.</h2>
            </div>
            <p>Each gallery uses one credit. Your venues share a balance. Cancel any time.</p>
          </div>
          <PricingCards pricing={config.pricing} trial={config.trial} placement="landing_pricing" />
        </section>

        <Faq config={config} />

        <section className="start-section page-width">
          <p className="eyebrow">Start today</p>
          <h2>Ready for your next tour?</h2>
          <Link
            href="/create-venue"
            className="action-primary"
            data-testid="venue-trial-register"
            onClick={() => track("cta_click", { placement: "final_ask" })}
          >
            Start free <ArrowRight size={18} aria-hidden />
          </Link>
          <p className="caption">{config.trial.credits} free galleries · No card required</p>
          <Link href="/login" className="text-link" data-testid="venue-trial-sign-in">
            Already set up? Sign in
          </Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
