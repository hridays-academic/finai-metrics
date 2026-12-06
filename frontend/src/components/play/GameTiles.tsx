import { TileMaterial } from "../league/CardArt";

// 6 Dec (Hriday: "make the games the front door"): Home's first two tiles are
// today's daily challenge and a quick round, each with a Play button. No
// streaks, no timers, nothing about missing a day (the D rules). The tile
// names and "Play" are Hriday's; the two short lines are DRAFT (decisions note).

export const GAME_WORDS = {
  dailyKicker: "Today",
  dailyTitle: "Daily challenge",
  dailyLine: "The same cards for everyone today. Guess each number as a range.",
  quickKicker: "Any time",
  quickTitle: "Quick round",
  quickLine: "Real companies' past results, one card at a time.",
  play: "Play",
} as const;

function GameTile({ href, kicker, title, line, className }: { href: string; kicker: string; title: string; line: string; className: string }) {
  return (
    <li>
      <a className={`sector-tile sector-neutral home-game ${className}`} href={href}>
        <TileMaterial />
        <span className="tile-sector">{kicker}</span>
        <h2 className="tile-name home-game-title">{title}</h2>
        <p className="home-game-line">{line}</p>
        <span className="tile-foot">
          <span className="btn btn-dark btn-arrow">
            {GAME_WORDS.play}
            <span className="btn-arrow-icon" aria-hidden="true" />
          </span>
        </span>
      </a>
    </li>
  );
}

export default function GameTiles() {
  return (
    <section className="section home-games-section" aria-label="Games">
      <ul className="home-games">
        <GameTile href="#/daily" kicker={GAME_WORDS.dailyKicker} title={GAME_WORDS.dailyTitle} line={GAME_WORDS.dailyLine} className="is-daily" />
        <GameTile href="#/play" kicker={GAME_WORDS.quickKicker} title={GAME_WORDS.quickTitle} line={GAME_WORDS.quickLine} className="is-quick" />
      </ul>
    </section>
  );
}
