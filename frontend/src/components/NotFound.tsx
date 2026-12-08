import { copy } from "../lib/copy";
import SiteFooter from "./SiteFooter";
import { BallSkin } from "./FreeBall";

// T16 (master plan): any address that isn't a page. Wording approved at Stop 2 (vault:
// "Decisions for Hriday (master plan)").
export default function NotFound() {
  return (
    <div className="page not-found">
      {/* A54 (7 Dec audit): the mascot, the ball rolling off the end of the
          slab. It plays once; under reduced motion it is a still picture of
          the ball past the end. Decorative. */}
      <div className="nf-scene" aria-hidden="true">
        <span className="nf-slab slab" />
        <span className="nf-range slab-range" />
        <span className="nf-ball ball-skin">
          <BallSkin />
        </span>
      </div>
      <h1 className="hero-title">
        Page not <span className="hero-title-gold">found</span>
      </h1>
      <p className="page-lede">{copy("notFoundLine")}</p>
      <nav className="not-found-links" aria-label="Where to go">
        <a className="btn btn-primary" href="#/">
          Home
        </a>
        <a className="btn btn-secondary" href="#/practice">
          Practice
        </a>
        <a className="btn btn-secondary" href="#/learn">
          How to play
        </a>
      </nav>
      <SiteFooter />
    </div>
  );
}
