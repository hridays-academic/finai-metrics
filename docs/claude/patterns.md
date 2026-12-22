# Patterns borrowed from good apps (phase 20)

The behaviour is studied, then rebuilt our own way. No artwork, layouts,
colours, wording or sounds are copied from anyone.

| Pattern | From | Where we use it | How ours differs |
|---|---|---|---|
| Answer bar: slides up from the bottom with right or wrong, why, and one Continue button | Duolingo | Ripple: the right card ("Found it") and each forecast answer (`components/ripple/AnswerBar.tsx`) | Pixel content inside a glass bar; it sits above the phone tab bar, never covers the map, and shows points and the source line instead of a mascot. No streaks, hearts or timers. Reduced motion: it fades in. |
| Results revealed one piece at a time, then a clean share moment | Wordle | Ripple's end screen (rows reveal one by one, then the total, then share) and results night | A tap skips it; it plays once; the share is a picture or text with no names. |
| Speed as the design: no page spinners after the first load; old content stays until the new is ready | Linear | Ripple day changes and the past days list, Home's refresh, route changes (code and data fetched on hover, focus or touch-start, `lib/prefetch.ts`) | We keep placeholders only for the very first load of a page. |
| Sheets grow out of the button that opened them; bars shrink out of the way on scroll down and return on scroll up | Apple's own apps | Settings and sign-in sheets (`hooks/useSheet.ts` origin), the top bar and phone tab bar (`hooks/useScrollChrome.ts`) | The tab bar only shrinks (labels tuck away, icons stay), so it never disappears (Apple's HIG: keep it visible). Reduced motion: no growth, no shrink. |
| Forms check each field as you go and say exactly what's wrong beside it | Stripe | Sign-in and sign-up, the profile handle | Checks run when you leave a field and again as you fix it; the message sits under the field and is read out. |
