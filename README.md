# ReStack

Energy-aware planning. No wearable. No paywall.

A better Lifestack for students: a 10-second check-in replaces the wearable, Stacky the voice agent re-plans your day on a call, the hardest task is a BOSS fight, and "I'm crashing" re-plans live. Free by default, Pro $3/month student pricing.

Built at CUSEC BYOB 2026, tracks Glow Up x Take My Money.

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

- Design + clickable prototype: https://www.figma.com/design/UBO04RHjuqSvWJViH83GS2
- Prototype player (starts on Welcome): https://www.figma.com/proto/UBO04RHjuqSvWJViH83GS2?node-id=18-78&starting-point-node-id=18-78
- Pages: **Screens** (8 editable frames built on tokens and components), **Components** (Button, Chip, Tab bar, Timeline block, Switch, Quest row), **Live prototype (code)** (this app running as a Figma code layer).

## References

- Lifestack (lifestack.ai): the product we improve on. Its look is lavender and purple with Nunito Sans; ReStack is warm cream, ink navy and chunky game controls on purpose.
- meta/astryx: token layering (palette ramps, then semantic roles, then component roles), warm "Butter" theme mood.
- Nutlope/hallmark: floor rules: tokens only, transform/opacity motion, focus-visible, reduced motion, SVG icons not emoji.
