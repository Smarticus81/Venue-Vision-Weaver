import { ArrowUpRight } from "lucide-react";
import { useEffect } from "react";
import { Link } from "wouter";

export default function DreemerPage() {
  useEffect(() => {
    const previous = document.title;
    document.title = "Dreemer Inc. | Glimpse Bridal & Glimpse Venue";
    return () => {
      document.title = previous;
    };
  }, []);
  return (
    <main className="gv-hub">
      <header>
        <h1>
          Dreemer <small>Inc.</small>
        </h1>
        <span>Glimpse technologies</span>
      </header>
      <div>
        <a href="https://www.glimpsebridal.com/">
          <img src="/brand/frame-golden-hour.webp" alt="" />
          <p>For bridal shops</p>
          <h2>
            Glimpse Bridal <ArrowUpRight aria-hidden />
          </h2>
          <span>Let brides try on gowns from your collection.</span>
        </a>
        <Link href="/venue">
          <img src="/brand/terrace-1920.webp" alt="" />
          <p>For wedding venues</p>
          <h2>
            Glimpse Venue <ArrowUpRight aria-hidden />
          </h2>
          <span>Show couples their wedding in your space.</span>
        </Link>
      </div>
      <footer>AI previews · © {new Date().getFullYear()} Dreemer Inc.</footer>
    </main>
  );
}
