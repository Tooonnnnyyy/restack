# ReStack

Energy-aware planning. No wearable. No paywall.

A better Lifestack for students: a 10-second check-in replaces the wearable, Stacky the voice agent re-plans your day on a call, the hardest task is a BOSS fight, and "I'm crashing" re-plans live. Free by default, Pro $3/month student pricing.

Built at CUSEC BYOB 2026, tracks Glow Up x Take My Money.

- Live app: https://tooonnnnyyy.github.io/restack/
- Base44 version: https://app.base44.com/apps/6b0a2b46c1d63f792c106d6f/editor/preview
- Figma prototype: https://www.figma.com/proto/UBO04RHjuqSvWJViH83GS2?node-id=36-2&starting-point-node-id=36-2&scaling=scale-down

## Open it

Double-click `index.html` (Chrome for the voice call). No install, no build, no keys. Works offline after the first load (fonts are cached).

Voice input needs microphone permission in Chrome. If the mic is blocked, the call says "Mic unavailable - tap your answers" and the whole flow still works with the reply chips.

## 90-second demo script

1. Click **Load demo story** (top bar). Alex: 4/10 sleep, migraine, thesis deadline. The day auto-plans: thesis is the BOSS at the 10:30 peak, emails sit in the 14:00 dip, lecture notes ride the evening second wind. First Plan badge unlocks.
2. Point at the curve: Peak / Focus / Calm zones, the migraine cap at 70, the insights under the chart.
3. Demo time is 14:00. Click **I'm crashing**. Recovery break appears, the thesis slides to the 18:20 second wind, lecture notes to 16:10, and the change log lists every move. Crash Survivor unlocks.
4. Tick the BOSS quest: +60 XP and +200 BOSS bonus, level-up to Lv.4 Flow State with confetti.
5. Open **Call**, tap **Call Stacky**, answer by voice or tap (Great 9, 8, ADHD meds taken). Stacky rebuilds the curve and speaks the real plan.
6. Settings: Free is the current plan, Pro is $3/month for students.
7. Toggle **Pitch** for projector-size tagline, agent card and comparison strip.

## Figma

- Design file: https://www.figma.com/design/UBO04RHjuqSvWJViH83GS2
- Prototype for the presentation (iPhone 17 Pro, starts on Welcome): https://www.figma.com/proto/UBO04RHjuqSvWJViH83GS2?node-id=36-2&starting-point-node-id=36-2&scaling=scale-down
- Pages: **iPhone 17 Pro** (10 screens, 402 x 874, clickable), **Components v2** (status bar, home indicator, Button v2, Chip v2, Tab bar v2, Task card v2, Stepper tile, Switch v2), **Live prototype (code)** (this app as a Figma code layer), plus the v1 archive pages.
- Prototype path: Welcome > Check-in > Today > tap the BOSS check (level-up) > I'm crashing (re-plan) > Talk it through with Stacky (call) > End call; Profile > Go Pro (paywall sheet).

## Base44

`base44/PROMPT.md` is the first message for a new Base44 app; `base44/entities/` holds the CheckIn, Quest and Progress schemas. Sign in to Base44 yourself, then paste the prompt and attach `index.html`.

## References

- Lifestack (lifestack.ai): the product we improve on. Its look is lavender and purple with Nunito Sans; ReStack is warm cream, ink navy and chunky game controls on purpose.
- meta/astryx: token layering (palette ramps, then semantic roles, then component roles), warm "Butter" theme mood.
- Nutlope/hallmark: floor rules: tokens only, transform/opacity motion, focus-visible, reduced motion, SVG icons not emoji.
