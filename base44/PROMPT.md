# Base44 build prompt for ReStack

Paste the block below into a new Base44 app as the first message. Attach `../index.html` (the working prototype) and, if Base44 accepts images, the Figma frames exported from the "iPhone 17 Pro" page.

---

Build **ReStack**, a mobile-first energy-aware day planner for students. It is a better Lifestack: no wearable, no paywall by default, a voice planner you can call, and game rewards. The attached `index.html` is the working prototype: copy its energy model, scheduler, crash re-plan, XP rules and Stacky call flow exactly, and rebuild the UI with the screens below.

**Look:** playful game style, phone width (iPhone 17 Pro, 402 pt). Warm cream background #FAF7F2, ink navy text #14213D, Inter font, cards with 20-24 px radius, chunky buttons with a solid 5 px darker base. Energy colours: Peak green #22C55E, Focus amber #F59E0B, Calm blue-grey #94A3B8, coral #FF6B57 for BOSS, crash and Pro. Big type, very little small text, no captions.

**Bottom tabs:** Today, Quests, Call (green pill), Progress, Profile.

**Screens**
1. Welcome: logo of three stacked bars, "ReStack", "Energy-aware planning. No wearable. No paywall.", button "Continue with Google" (use Base44 login).
2. Check-in "How's today?": steppers 1-10 for Sleep, Energy, Stress; toggle chips Migraine, Slept badly, Deadline, ADHD meds, Sick day, Caffeine, Poor sleeper; button "Build my day". Save a CheckIn record.
3. Today: level card (level number, name, XP bar, streak flame), energy curve card 07:00-23:00 with Peak/Focus/Calm fills, "Peak 10:30" and "Dip 2pm" tags and a now line, then "Your day": each quest is a card with an energy-colour rail on its left, a round check, name, time and an XP pill. The longest deep quest is the BOSS (crown, coral border). Floating coral button "I'm crashing".
4. Crash: energy from now to +90 min drops to Calm, a "Recovery break" block is inserted, every unfinished quest is re-planned (deep work to the next Focus window, light work into the recovery window), a coral banner says "Stacky re-planned" and how many quests moved.
5. Completing a quest awards XP by placement (deep in Peak 100, Focus 60, Calm 30; light in Calm 50; errand 25; BOSS +200). A level-up shows a full-screen card with confetti: "BOSS DEFEATED", new level, "+XP", "Keep going".
6. Call Stacky: full-screen dark call, Stacky avatar with pulsing rings, timer, one transcript bubble at a time, quick-reply chips, round red end button. Use the browser Web Speech API (speech synthesis + recognition) with tap fallback, three questions (sleep, energy now, health), then rebuild the plan and speak a summary.
7. Quests: list sorted BOSS first, "+" to add (name, minutes, type Deep work / Light task / Errand), "XP up for grabs" total.
8. Progress: level ring, 7-day streak row, badge grid (First Plan, Peak Master, Crash Survivor, Early Bird; four Pro badges locked).
9. Profile: Free plan card with "Go Pro · $3/month", health switches (Migraine, ADHD meds, Sick day, Poor sleeper), Google Calendar switch, Stacky reminders switch.
10. Pro sheet: "ReStack Pro", "$3/month", "Student price", five benefits, "Start Pro" (no real payment), "Not now".

**Data (entities):** CheckIn, Quest, Progress, as in `entities/`. Each user sees only their own records: every entity carries a row-level security rule (`rls`) that limits read, update and delete to `created_by = {{user.email}}`, because check-ins hold health data (migraine, ADHD meds, sick day). Seed a demo user "Alex" with the demo story: sleep 4, energy 5, stress 8, slept badly, migraine, deadline; quests Write thesis section 90 Deep (BOSS), Review lecture notes 45 Deep, Reply to emails 30 Light, Gym 60 Errand, Book flights 20 Light; 240 XP, level 3, streak 6; demo clock 14:00. Add a "Load demo story" action that resets to this state.
