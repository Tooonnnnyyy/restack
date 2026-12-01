# PULSE Market Research (energy-aware student planner)

Date: 2026-11-30. Method: web search + a few official pages. Many prices come from App Store snapshots or competitor blogs and differ by region and date. "unknown" means not confirmed. Re-check price pages before quoting any number publicly.

## 1. Comparison table

| Product | Core loop | Standout pattern | Data sources | Price |
|---|---|---|---|---|
| Lifestack | Connect calendar + health, get energy forecast, AI places tasks in peak/dip zones | "Energy Zones" scheduling; chat copilot for plain-language re-plans; works without wearable | Google Calendar; Apple Health, Google Fit, Samsung Health; Oura, WHOOP, Garmin, Fitbit (per reviews) | Official page: $9.99/mo, $49.99/yr (7-day trial), $120 lifetime. No free tier, no student price listed. |
| RISE | Sleep debt + chronotype -> daily energy curve (peaks, dips) -> timed advice | Circadian energy curve and sleep-debt number as the home screen | Sleep (phone/Apple Health/wearables), unknown exact list | About $60-70/yr per App Store snapshots; regional variance; trial 7-14 days (sources conflict) |
| Bevel | Open app, see Recovery / Strain / Sleep / Energy Bank, chat with AI coach | "Energy Bank": recovery+sleep+strain+stress as one level that drains through the day; AI coach reads Google/iCloud calendar | Apple Health, Apple Watch (watchOS 10+); Google + iCloud Calendar for AI | Free core tracking; Pro $14.99/mo or $99.99/yr (US, per one review); CA listing $7.99/$69.99. Student price unknown. |
| Athlytic | Watch HRV + resting HR -> Recovery, Exertion, sleep scores | Whoop-style recovery computed on the Watch you already own | Apple Health / Apple Watch (HRV, RHR) | Free + Pro; monthly 3.98 EUR (Croatia listing); 1-week trial; US price unknown |
| WHOOP | Strap measures 24/7 -> daily Recovery, Strain, Sleep -> coaching | Strain target vs recovery; membership-only model | WHOOP strap (HR, HRV, skin temp, SpO2); Apple Health write | One $199/yr, Peak $239/yr, Life $359/yr (US). No student price found. |
| Oura | Ring -> Readiness, Sleep, Activity scores each morning | One Readiness number that tells you push or rest | Oura Ring; syncs to Apple Health / Google Health Connect | Membership $5.99/mo or $69.99/yr, first month free; ring $349+; students 10% off Ring 4 via ID.me |
| Welltory | 60-second camera/finger or watch HRV reading -> Stress and Energy scores | Camera HRV with no wearable; "Battery" energy score | Phone camera (finger), Apple Health/Watch, many wearables | Core stress/energy free; Premium $99.99-$119.99/yr US snapshots; lifetime $299.99 |
| Gentler Streak | Watch workouts + recovery -> "Activity Path" with gentle ranges | Ranges, not streaks: "go easier today" framing; forecast of the next days | Apple Health, Apple Watch | Free tier; Premium yearly $39.99-$45.99 (US snapshots conflict); lifetime exists |
| Tiimo | Visual timeline of the day, color blocks, focus timers, AI planner | Visual time (shrinking blocks), neurodivergent-friendly; Apple 2025 iPhone App of the Year | Import Google, iCloud, Outlook calendars; Apple Watch app | Free tier; Pro monthly or yearly (7-day trial on yearly); price shown at checkout, about $54/yr and $12/mo per one review; no student price on pricing page |
| Structured | Inbox -> drag to day timeline -> AI drafts day -> Replan missed tasks | Replan button that reschedules missed work; timeline free | Calendars + Reminders (Pro), Apple Watch | Free core; Pro monthly/annual/lifetime, US snapshots $6.49/mo, $19.99/yr, $64.99 lifetime (conflicting) |
| Motion | Add tasks with deadline + duration -> AI auto-fills calendar and re-flows | Continuous auto-rescheduling around meetings and priorities | Google Calendar, Outlook | About $19-49/mo by plan and billing (competitor sources); no free plan; student 25% unconfirmed |
| Reclaim.ai | Habits, tasks, focus time auto-placed in Google/Outlook calendar | Smart habits with flexible windows; "Lite" free plan | Google Calendar, Outlook; Google Tasks free, others paid | Lite free (1 user, 1 week range, 5 AI agents); Starter $10/seat/mo yearly; no student price found |
| Sunsama | Guided daily planning ritual + evening shutdown | Ritual that caps the day and warns on overload | Google/Outlook calendar; Asana, Notion, Linear, etc. | $17/mo annual, $22/mo monthly (help center); student discount (reported 50%) by email request |
| Akiflow | Inbox from many tools -> time-block on calendar | Universal task inbox + keyboard-first time blocking | Google, Outlook; Notion, Todoist, Slack, etc. | About $19/mo annual, $34/mo monthly (third-party); official page price unconfirmed |
| Amie | Calendar and to-dos in one beautiful view | Design/animation polish, tasks live on calendar | Google/Apple/Outlook calendar (details unconfirmed) | App Store: $14.99/mo or $99.99/yr; other sources $6-10/mo; 7-day trial, no free tier |
| Finch | Daily mood check-in energizes a pet that goes on adventures | Self-care pet; check-in is the currency, tiny goals | None required (mood input) | Free + Plus; US listing $9.99 and $39.99 options |
| Habitica | Habits/dailies/to-dos as RPG; miss one and lose HP | HP loss on missed dailies; party quests | None | Free; subscription $4.99/mo, $47.99/yr; gems $0.99+ |
| Forest | Start timer, tree grows, leaving app kills tree | Visual loss aversion; coins plant real trees (up to 5) | None | Free tier; Plus subscription (one-time Pro discontinued per official site); price unconfirmed |
| Opal | Block apps in timed sessions; Focus Score | Hard "Deep Focus" lock; score history | Screen Time API | Pro $99.99/yr, $19.99/mo, $399 lifetime (reviews); students up to 50% off |
| Bearable | Log mood, energy, symptoms, habits -> auto correlations | Correlation engine across any logged factor | Apple Health, Fitbit | Free + premium; US snapshots range $4.49-$27.99; confirm |
| Routinery | Step-by-step routine with timers and reminders | Per-step timers on iPhone and Watch | Apple Watch | Premium US snapshots: $24.99/yr or $39.49/yr; lifetime $49.99 (listings differ) |
| Shovel (extra) | Import syllabus/LMS, estimate time per reading/assignment, check capacity | "Do I have enough time?" math; Canvas/Brightspace/Moodle import | Google, Apple, Outlook calendar | About $39/yr (sources); some universities pay; free for Purdue students |

## 2. Steal list (ranked)

Build note convention: web = React + Supabase; iOS = companion app (HealthKit) or Shortcut.

1. **Energy forecast on the home screen with a "now" marker** (RISE, Lifestack).
   - What: one curve of the day with peak and dip bands, and what to do in each.
   - Why: students decide "can I read hard stuff now?" in one glance. PULSE already has the curve, so make it the hero.
   - Build: web renders curve from Supabase `energy_forecast` rows; recompute server-side in an Edge Function after each check-in.
2. **One-tap "Replan my day"** (Structured Replan, Motion, Lifestack copilot).
   - What: one button moves missed or blocked work into the next fitting windows.
   - Why: student plans collapse daily (missed class, bad sleep); replan must cost zero effort. Maps to "I'm crashing".
   - Build: Edge Function runs the existing scorer over free windows and returns a diff; UI shows accept/undo.
3. **Readiness = one number with a push/ease label** (Oura Readiness, Athlytic, Bevel Recovery).
   - What: single score from HRV, resting HR, sleep, with plain words ("take it easy").
   - Why: students ignore raw HRV; they act on a label.
   - Build: iOS app reads HealthKit (HRV SDNN, resting HR, sleep) and upserts daily row to Supabase; score is a z-score vs personal 14-day baseline.
4. **Drain-through-the-day energy meter** (Bevel Energy Bank).
   - What: a bank that starts from readiness and depletes with work and stress, refilled by rest.
   - Why: makes breaks feel earned; ties to "Boost my energy".
   - Build: client-side derived value: start = readiness, minus cognitive-demand x minutes logged, plus rest credits.
5. **No-wearable camera HR check** (Welltory).
   - What: 60-second finger-on-camera reading that yields HRV, stress, energy.
   - Why: most students lack a Watch or ring; this keeps readiness universal.
   - Build: web getUserMedia plus PPG peak detection in a Web Worker, or iPhone app camera; treat as low-confidence; never claim medical.
6. **Capacity check: "do I have enough time?"** (Shovel).
   - What: sum estimated task hours vs free hours before each deadline, flag shortfalls early.
   - Why: students underestimate; early warning beats a panic night. PULSE workload view already has parts.
   - Build: SQL view over tasks + calendar free windows; show red/amber/green per week.
7. **Calendar two-way sync with read-only default** (Reclaim, Motion, Tiimo import).
   - What: read busy times from Google/iCloud/Outlook; optionally write study blocks to a dedicated calendar.
   - Why: schedule is useless if it ignores classes. Dedicated calendar avoids clutter (Reclaim users complain of clutter).
   - Build: Google OAuth via Supabase Auth + Calendar API `freebusy` in Edge Function; Apple via EventKit in iOS app; Shortcut as fallback for iCloud.
8. **Daily shutdown ritual** (Sunsama).
   - What: end-of-day screen: what got done, what moves, close the day.
   - Why: gives closure, feeds insights, reduces night-time worry.
   - Build: a modal at user-set time; writes session logs; sets tomorrow's planned tasks.
9. **Plan-in-the-morning ritual with energy check-in as step 1** (Sunsama, Finch).
   - What: 20-second check-in (energy, focus, optional reason) that immediately reshapes the day.
   - Why: the check-in must give an instant reward or users stop. Finch makes the check-in the game currency.
   - Build: PULSE check-in already exists; add instant "your plan changed" diff animation.
10. **Gentle ranges, not hard streaks** (Gentler Streak).
    - What: target ranges and rest days that count as success.
    - Why: students burn out on punitive streaks; PULSE already has rest days; make them a streak-safe feature.
    - Build: streak logic counts a rest day as kept when readiness < threshold; store `rest_reason`.
11. **Visual time blocks that shrink** (Tiimo).
    - What: color-coded day timeline where the current block visibly runs down.
    - Why: makes time concrete; strong for ADHD students.
    - Build: SVG/CSS timeline in React; Watch complication later.
12. **Conversational schedule edits** (Lifestack copilot, Bevel Intelligence).
    - What: "move the lab report to Thursday, I'm wiped" in plain text or voice.
    - Why: faster than drag-and-drop on a phone; fits the voice check-in agent.
    - Build: Edge Function calls an LLM with tool schema (move_task, set_energy); server-side validation; Pro feature with monthly usage cap.
13. **Auto-correlation insights** (Bearable).
    - What: "you study best after 7h+ sleep and a morning walk" from logged sessions.
    - Why: personalisation proof; reason for Pro. Warn about small samples (a Bearable reviewer found early trends hard to trust).
    - Build: weekly SQL job with simple Spearman correlation; show only when n >= 14 days.
14. **Syllabus / LMS import** (Shovel).
    - What: upload syllabus PDF or connect Canvas/Moodle to create tasks and deadlines.
    - Why: removes the biggest onboarding chore for students.
    - Build: PDF upload to Supabase Storage, LLM extraction in an Edge Function, review screen before saving.
15. **Focus-session lock-in with a visible stake** (Forest, Opal).
    - What: start a work block; leaving costs a tree or breaks a shield.
    - Why: turns the recommendation into a started session; logs real data for insights.
    - Build: web uses visibilitychange to detect leaving; true app blocking needs iOS Screen Time API (later).

## 3. Pricing benchmarks and the $3/month student Pro

Benchmarks (all from section 1, approximate):
- Health-score apps: Oura $5.99/mo, Athlytic about $4/mo, Bevel $7.99-$14.99/mo, WHOOP about $16.58/mo (One). Free tiers keep core scores (Bevel, Welltory, Oura shows 3 scores free).
- Planners: Lifestack $9.99/mo, Tiimo about $12/mo, Structured about $6.49/mo, Reclaim from $10/seat, Sunsama $17-22/mo, Motion $19+/mo.
- Student pricing is rare and manual: Sunsama (email request, about 50% reported), Opal (up to 50%), Oura (10% on ring), Motion (25% unconfirmed). Lifestack, Tiimo, Reclaim list none.
- Habit/gamified apps are cheaper: Habitica $4.99/mo, Structured annual $19.99.

Position: at $3/mo PULSE is about 30% of Lifestack and the cheapest energy-aware planner found. Annual at about $24-29 (under Structured's $19.99 plus premium) is an option; confirm willingness to pay.

Recommended Free tier:
- Check-ins, predicted curve, manual tasks, "What should I work on now?", weekly schedule, workload view, XP/streaks/rest days.
- One calendar read-only sync (Reclaim Lite allows 1-2 calendars).
- Camera heart-rate scan, limited to a few per week (costs nothing to run).

Recommended Pro ($3/mo, student email verified):
- Multiple calendars + write-back to a dedicated PULSE calendar.
- Apple Watch / HealthKit readiness score and Energy Bank.
- "I'm crashing" unlimited replans.
- Voice check-in agent and chat edits with a monthly cap (LLM cost; Bevel also caps AI usage weekly).
- Syllabus / LMS import, correlation insights, full history.
- Cost note: keep LLM calls on a hard cap per user; the per-user margin at $3 is thin after Apple's fee (rate unverified here; confirm Apple Small Business Program terms).

Do not gate: the core recommendation, basic check-in, rest days. Gating safety-ish features (rest) feels punitive.

## 4. Onboarding benchmarks

Confirmed or reported flows:
- **Lifestack**: sign in with Google, grant Calendar, connect Apple Health / Google Fit / Samsung Health. About 3 steps (support guide). Maker claims 10 seconds (marketing claim). Works without a wearable. Risk: work Google accounts may need admin approval.
- **Bevel**: about 34 onboarding steps with a late paywall (one third-party teardown; unverified). Long but converts after goals and "see the potential" screens.
- **Oura**: app shows 3 scores free without membership; ring required.
- **Tiimo**: free iOS/Android tier; yearly plan has 7-day trial; calendar import for Google, iCloud, Outlook.
- **Structured**: free timeline works without account setup; calendar sync is a Pro step.
- **Athlytic / Gentler Streak**: one HealthKit permission sheet; no account required (unconfirmed in detail).
- **Welltory**: core reading free, no wearable required.
- Step counts for Rise, WHOOP, Motion, Reclaim, Amie, Finch, Habitica, Forest, Opal, Bearable, Routinery: unknown.

What PULSE should copy:
1. Value before sign-up: let the user do one check-in and see their curve before creating an account (Welltory, Structured free core).
2. Three-step max setup: (a) sign in with Google or Apple, (b) one calendar permission, (c) chronotype + morning/afternoon/evening ratings in a single screen. Skip long goal quizzes.
3. Health is optional and second: ask for HealthKit after first value; offer the camera scan as the no-wearable path (Lifestack allows no wearable).
4. Use "Sign in with Apple" and Google OAuth only; no passwords, no API keys (matches the zero-setup rule).
5. Ask for notifications only after the first check-in, tied to a clear reason.
6. Paywall after the first "plan changed" moment, not before (Bevel pattern, without the 34 steps). Offer a trial on annual only if needed (Tiimo, Lifestack do).
7. Student verification: accept .edu / school email at sign-up to unlock the $3 price automatically; avoid emailing support (Sunsama's manual flow loses users).

## 5. Sources

- https://apps.apple.com/app/id6473464429 (Lifestack)
- https://lifestack.ai/pricing
- https://blog.saner.ai/lifestack-review/
- https://makerstack.co/reviews/lifestack-review/
- https://www.gappsy.com/tools/lifestack/
- https://demind-inc.notion.site/How-to-Use-2fff3d37460d45dc990f0898707f80b3
- https://www.producthunt.com/p/lifestack/lifestack-web-ai-scheduler
- https://apps.apple.com/us/app/rise-sleep-tracker/id1453884781
- https://www.risescience.com/blog/rise-app-review
- https://www.tomsguide.com/wellness/sleep-tech/i-didnt-trust-the-rise-app-when-it-told-me-to-wake-up-at-4-45am-but-now-i-fall-asleep-quickly-and-sleep-through-the-night
- https://apps.apple.com/us/app/bevel-all-in-one-health-app/id6456176249
- https://apps.apple.com/ca/app/id6456176249
- https://help.bevel.health/en/articles/11583937
- https://screensdesign.com/showcase/bevel-health-performance
- https://www.autonomous.ai/ourblog/bevel-app-review
- https://kiledjian.com/2026/07/07/bevel-turns-apple-watch-data.html
- https://apps.apple.com/us/app/athlytic-ai-fitness-coach/id1543571755
- https://www.techradar.com/computing/websites-apps/this-app-turns-my-apple-watch-into-a-whoop-band
- https://whoop.com/us/en/membership/
- https://www.wareable.com/wearable-tech/which-whoop-membership-deal-2025-black-friday
- https://engadget.com/2242774/most-expensive-whoop-membership-life-why-pay/
- https://support.ouraring.com/hc/en-us/articles/10880167822995-Promotions
- https://ouraring.com/oura-preferred-pricing
- https://ouraring.com/blog/el/oura-ring-what-to-know-2026/
- https://apps.apple.com/us/app/welltory-health-heart-rate/id1074367771
- https://apps.apple.com/app/id1074367771
- https://apps.apple.com/ca/app/id1576857102 (Gentler Streak)
- https://9to5mac.com/2022/02/17/gentler-streak-apple-watch-app/
- https://www.tiimoapp.com/pricing
- https://apps.apple.com/app/tiimo/id1480220328
- https://twit.tv/posts/tech/how-tiimo-makes-task-and-time-management-easier-neurodiverse-users
- https://apps.apple.com/app/id1499198946 (Structured)
- https://www.morgen.so/blog-posts/motion-pricing
- https://www.capterra.com/p/214264/Motion/
- https://www.lindy.ai/blog/motion-app-pricing
- https://reclaim.ai/pricing
- https://www.morgen.so/blog-posts/reclaim-pricing
- https://clickup.com/learn/topic/productivity/tools/reclaim/
- https://help.sunsama.com/docs/billing/overview
- https://roadmap.sunsama.com/improvements/p/student-discount
- https://www.morgen.so/blog-posts/sunsama-pricing
- https://www.morgen.so/blog-posts/akiflow-pricing
- https://www.capterra.com/p/232035/Akiflow
- https://www.usecarly.com/blog/akiflow-pricing/
- https://apps.apple.com/app/id1548277133 (Amie)
- https://clickup.com/blog/amie-calendar-review/
- https://skywork.ai/blog/?p=4662
- https://apps.apple.com/app/id1528595748 (Finch)
- https://www.bustle.com/wellness/finch-app-review-features-price
- https://apps.apple.com/ca/app/id994882113 (Habitica)
- https://habitica.fandom.com/wiki/Play_to_Win,_Not_Pay_to_Win
- https://apps.apple.com/app/id866450515 (Forest)
- https://forestapp.cc/llms-full.txt
- https://makeheadway.com/blog/forest-app-review/
- https://apps.apple.com/in/app/id1497465230 (Opal)
- https://www.autonomous.ai/ourblog/opal-app-review
- https://makeheadway.com/blog/opal-app-review/
- https://apps.apple.com/app/bearable/id1482581097
- https://apps.apple.com/us/app/routine-planner-habit-tracker/id1450486923 (Routinery)
- https://apps.apple.com/us/app/id1467742357 (Shovel)
- https://purdue.edu/teaching-learning/programs/sst/assets/Shovel - Overview.pdf
- https://www.itechguides.com/products/shovel/
- https://cal.com/blog/planner-apps-for-students
