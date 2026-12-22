import { useEffect, useState } from "react";
import { getDaylight, onDaylight } from "../../lib/daylight";

// Behind every page (phase 25): still pictures of the one 3D world, made from
// the world itself (scripts/skyline/world-stills.mjs). Home opens on the
// scene with the stall; other pages show the garden alone. Day and night
// cross-fade with the sun/moon switch (1.6 s, or a short fade under reduced
// motion, which the daylight store already handles). On Skyline the live 3D
// world replaces this layer (data-world="on").
// Decorative: hidden from assistive tech, and nothing on it is interactive.
interface Props {
  scene: "full" | "strip";
  home?: boolean;
}

function useWide() {
  const [wide, setWide] = useState(() => window.innerWidth >= window.innerHeight);
  useEffect(() => {
    const on = () => setWide(window.innerWidth >= window.innerHeight);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return wide;
}

export default function Garden({ scene, home = false }: Props) {
  const [p, setP] = useState(() => getDaylight().p);
  const wide = useWide();
  useEffect(() => onDaylight((d) => setP(d.p)), []);
  const name = home ? "home" : "garden";
  const size = wide ? "wide" : "tall";
  return (
    <div className={`garden is-ready garden-${scene}`} aria-hidden="true">
      <img className="garden-still" src={`/skyline/world/${name}-day-${size}.png`} alt="" draggable={false} />
      <img className="garden-still" src={`/skyline/world/${name}-night-${size}.png`} alt="" draggable={false} style={{ opacity: p }} />
    </div>
  );
}
