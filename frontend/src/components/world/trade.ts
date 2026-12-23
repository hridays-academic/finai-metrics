// What the day's company makes (phase 30): its two colours, its goods and its
// signs, set before anything is built. Our own designs, far from any real
// company's colours or packets, so nothing gives the name away.
import { MAKES, S } from "./kit";
import { LIGHT } from "./materials";
import { drawShelves } from "./pixels";

type Makes = (typeof MAKES)["now"];
const LOOKS: Record<string, { main: number; deep: number; makes: Makes }> = {
  factory: { main: 0x2468e0, deep: 0x1a48a8, makes: "packets" }, // washing powder
  shop: { main: 0x2fa58a, deep: 0x1f6a5c, makes: "sweets" },
  tech: { main: 0xee7d22, deep: 0x8c3b22, makes: "toys" }, // cards, toys and games
};

export function setTrade(trade = "factory"): void {
  const l = LOOKS[trade] ?? LOOKS.factory;
  if (l.makes === MAKES.now) return;
  MAKES.now = l.makes;
  S.blue.c = l.main;
  S.blueDark.c = l.deep;
  // The shelves and posters are drawn once and shared, so the next world draws them again.
  drawShelves(l.makes);
  LIGHT.uPix.value?.dispose();
  LIGHT.uPix.value = null;
}
