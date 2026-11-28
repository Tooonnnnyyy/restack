# PLAN

Scope: the full brief in `~/Desktop/RESTACK-BUILD.md`, built as one self-contained `index.html`. Status: done, verified in a browser.

## Decisions (stated as facts)

- The day runs 07:00 to 23:00 on a 10-minute grid with 10-minute buffers.
- Energy model: baseline = 44 plus a morning peak at 10:00, a dip at 14:00, a lift at 16:30, a second wind at 19:00 and a decline after 21:00. Sleep below 7 pushes the peak 10 minutes later per point. Demo story peaks at 10:30 and dips at 14:00.
- Zones: Peak 75 and up, Focus 50 to 74, Calm under 50.
- Auto-schedule: deep work (longest first) takes the highest-average window that is fully Peak/Focus; light work sits in the calm window nearest the dip; errands take the first calm window from 08:00.
- Crash re-plan re-plans every unfinished quest, including missed morning ones, earliest-first after a 30-minute recovery break. Only the first deep quest without a full focus window splits into two halves with a 15-minute break. From 19:00 a crash defers deep work and errands to tomorrow.
- Levels: 0, 100, 200, 450, 800 XP. The demo starts at 240 XP (Lv.3); beating the BOSS in its Focus slot gives 260 XP and the Lv.4 level-up.
- The BOSS is the longest deep quest still planned for today.
- Early Bird unlocks when a day is built with the demo clock before 09:00; the check-in screen offers 07:00 and 08:00 for that.
- No persistence: a refresh returns to Welcome, and Load demo story resets everything.
- Pro checkout and Google sign-in are visual only.

## Figma

- File UBO04RHjuqSvWJViH83GS2 on the personal team. 31 variables (colour + shape), 6 local components, 8 screens, 44 prototype links, plus the app as a code layer.

## v2 (owner decisions, 2026-11-27)

- Tracks: Glow Up + Take My Money.
- Keep the game style; iPhone 17 Pro frames 402 x 874; no small captions; one idea per screen.
- Keep all four features: Stacky call, crash re-plan, XP/BOSS/badges, Free vs Pro.
- Figma first, then Base44 (sponsor) with its database.
- Timeline borrows Lifestack's energy rail beside each block; the value we add is the BOSS, the crash re-plan and the voice call.
