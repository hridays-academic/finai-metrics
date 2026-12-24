// The answer lists are kept in small letters (they are matched that way). For showing: a capital first, and the names that
// need their own.
const NAMES: Record<string, string> = Object.fromEntries(
  "AI AC TV TVs CCTV GPS QR USB ATM CDs DVDs VIP LED K-pop:kpop YouTube iPhone iPhones MySpace PlayStation Mona Lisa Mars Amazon Christmas Diwali Holi Eid Easter Santa Monday Tuesday Wednesday Thursday Friday Saturday Sunday Disneyland Wimbledon Wikipedia Netflix Google Instagram Tamagotchi Walkman Mercedes Horlicks Rooh Afza India London Paris Venice Italian French Japanese Chinese Russian Turkish Thai English Indian Braille Lego:lego Lamingtons"
    .split(" ")
    .map((w) => (w.includes(":") ? [w.split(":")[1], w.split(":")[0]] : [w.toLowerCase(), w])),
);
/** "a haircut on saturday" is shown as "A haircut on Saturday". */
export function asWritten(s: string): string {
  const out = s.replace(/[a-z]+/g, (w, at: number) => (s[at - 1] === "'" ? w : NAMES[w] ?? w));
  return /^i[A-Z]/.test(out) ? out : out.charAt(0).toUpperCase() + out.slice(1);
}
