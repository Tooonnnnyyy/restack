/**
 * [INPUT]: none
 * [OUTPUT]: provides SELF_CARE_LIBRARY, CATEGORIES, CRISIS_LINES and the SelfCareResource type
 * [POS]: content core of web/src/features/breathe — the DP Breath "one-stop" self-care library inside PULSE.
 *        The local model (features/ai) indexes `searchText(resource)`; the Breathe page and Mochi render it.
 *        Content is general wellbeing guidance with named sources, never diagnosis or treatment.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */

export type CareCategory = "breathe" | "sleep" | "focus" | "anxiety" | "mood" | "stress" | "body" | "support";

export interface SelfCareResource {
  id: string;
  title: string;
  category: CareCategory;
  minutes: number;
  summary: string;
  steps: string[];
  tags: string[];
  source: { label: string; url: string };
  breathing?: "box" | "four_seven_eight" | "physiological_sigh" | "coherent";
}

export const CATEGORIES: { key: CareCategory; label: string; blurb: string }[] = [
  { key: "breathe", label: "Breathe", blurb: "Slow the body down in two minutes." },
  { key: "sleep", label: "Sleep", blurb: "Fall asleep easier, wake up steadier." },
  { key: "focus", label: "Focus & ADHD", blurb: "Start, stay on task, finish." },
  { key: "anxiety", label: "Anxiety", blurb: "Settle racing thoughts and exam nerves." },
  { key: "mood", label: "Low mood", blurb: "Small steps when everything feels heavy." },
  { key: "stress", label: "Stress & burnout", blurb: "Recover before you run on empty." },
  { key: "body", label: "Body", blurb: "Food, movement and light that fuel study." },
  { key: "support", label: "Get support", blurb: "People you can talk to, any hour." },
];

export const CRISIS_LINES = [
  { label: "9-8-8 Suicide Crisis Helpline", detail: "Call or text 988, 24/7, across Canada", href: "tel:988" },
  { label: "Good2Talk (post-secondary students, Ontario)", detail: "Call 1-866-925-5454 or text GOOD2TALKON to 686868", href: "tel:18669255454" },
  { label: "Kids Help Phone", detail: "Text CONNECT to 686868 or call 1-800-668-6868", href: "tel:18006686868" },
  { label: "Emergency", detail: "Call 911 if you or someone else is in danger now", href: "tel:911" },
];

const NHS_BREATHING = { label: "NHS · Breathing exercises for stress", url: "https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/" };
const NHS_MIND = { label: "NHS Every Mind Matters", url: "https://www.nhs.uk/every-mind-matters/" };
const ANXIETY_CANADA = { label: "Anxiety Canada", url: "https://www.anxietycanada.com/" };
const CAMH = { label: "CAMH", url: "https://www.camh.ca/" };
const CADDAC = { label: "CADDAC (ADHD in Canada)", url: "https://caddac.ca/" };
const SLEEP_FOUNDATION = { label: "Sleep Foundation", url: "https://www.sleepfoundation.org/" };
const SELF_COMPASSION = { label: "Self-Compassion (Kristin Neff)", url: "https://self-compassion.org/" };

export const SELF_CARE_LIBRARY: SelfCareResource[] = [
  /* ------------------------------------------------------------- breathe --- */
  {
    id: "box-breathing",
    title: "Box breathing",
    category: "breathe",
    minutes: 3,
    summary: "Four equal counts in, hold, out, hold. A steady rhythm that calms you before a test or presentation.",
    steps: ["Breathe in through your nose for 4.", "Hold for 4.", "Breathe out slowly for 4.", "Hold for 4. Repeat 4 to 6 rounds."],
    tags: ["calm", "panic", "exam", "presentation", "nervous", "heart racing"],
    source: NHS_BREATHING,
    breathing: "box",
  },
  {
    id: "physiological-sigh",
    title: "Cyclic sighing",
    category: "breathe",
    minutes: 5,
    summary: "Two inhales through the nose, then one long exhale. Five minutes a day lifted mood in a Stanford study.",
    steps: ["Inhale through your nose.", "Take a second short inhale to top up.", "Exhale slowly through your mouth, longer than the inhales.", "Repeat for up to five minutes."],
    tags: ["stress", "mood", "fast calm", "overwhelmed", "tense"],
    source: { label: "Balban et al., Cell Reports Medicine 2023", url: "https://doi.org/10.1016/j.xcrm.2022.100895" },
    breathing: "physiological_sigh",
  },
  {
    id: "four-seven-eight",
    title: "4-7-8 breathing for sleep",
    category: "breathe",
    minutes: 2,
    summary: "In for 4, hold for 7, out for 8. The long exhale helps the body shift toward rest at bedtime.",
    steps: ["Breathe in quietly through your nose for 4.", "Hold for 7.", "Breathe out through your mouth for 8.", "Do 4 rounds; stop if you feel light-headed."],
    tags: ["sleep", "insomnia", "bedtime", "racing mind", "relax"],
    source: SLEEP_FOUNDATION,
    breathing: "four_seven_eight",
  },
  {
    id: "coherent-breathing",
    title: "Coherent breathing",
    category: "breathe",
    minutes: 5,
    summary: "About six slow breaths a minute, in and out for equal time. A gentle reset between study blocks.",
    steps: ["Sit upright and relax your shoulders.", "Breathe in for about 5 seconds.", "Breathe out for about 5 seconds.", "Keep going for 5 minutes."],
    tags: ["focus", "reset", "between classes", "heart rate", "hrv"],
    source: NHS_BREATHING,
    breathing: "coherent",
  },
  /* --------------------------------------------------------------- sleep --- */
  {
    id: "wind-down",
    title: "A 30-minute wind-down",
    category: "sleep",
    minutes: 30,
    summary: "Give your brain a runway: dim lights, close the laptop, do something calm and screen-free.",
    steps: ["Pick a fixed start time 30 minutes before bed.", "Dim the lights and put the phone across the room.", "Write tomorrow's top three tasks so they leave your head.", "Read, stretch or shower until sleepy."],
    tags: ["sleep", "insomnia", "can't sleep", "routine", "screens"],
    source: SLEEP_FOUNDATION,
  },
  {
    id: "caffeine-cutoff",
    title: "Caffeine cut-off",
    category: "sleep",
    minutes: 1,
    summary: "Caffeine can keep working for hours. A cut-off around eight hours before bed protects your sleep.",
    steps: ["Note your usual bedtime.", "Stop coffee, energy drinks and strong tea about 8 hours before.", "Switch to water or decaf after the cut-off."],
    tags: ["coffee", "energy drink", "sleep", "insomnia", "jittery"],
    source: SLEEP_FOUNDATION,
  },
  {
    id: "morning-light",
    title: "Morning light",
    category: "sleep",
    minutes: 10,
    summary: "Daylight soon after waking helps set your body clock, so you feel sleepy at night and alert by day.",
    steps: ["Get outside within an hour of waking.", "Spend 10 minutes in daylight, even if it is cloudy.", "Walk to class or have breakfast by a window."],
    tags: ["body clock", "circadian", "tired", "groggy", "night owl"],
    source: SLEEP_FOUNDATION,
  },
  {
    id: "power-nap",
    title: "A smart power nap",
    category: "sleep",
    minutes: 20,
    summary: "A short nap before mid-afternoon can restore alertness without wrecking tonight's sleep.",
    steps: ["Set an alarm for 20 minutes.", "Nap before about 3pm.", "Get light and water as soon as you wake."],
    tags: ["afternoon dip", "tired", "exhausted", "nap"],
    source: SLEEP_FOUNDATION,
  },
  {
    id: "cant-sleep",
    title: "When you can't fall asleep",
    category: "sleep",
    minutes: 15,
    summary: "Lying awake teaches your brain that bed means worrying. Get up, do something dull, come back sleepy.",
    steps: ["If you are awake for about 20 minutes, get up.", "Do something quiet in dim light: reading, folding laundry.", "Go back to bed only when sleepy.", "Keep the same wake time tomorrow."],
    tags: ["insomnia", "awake at night", "racing mind", "anxiety"],
    source: SLEEP_FOUNDATION,
  },
  /* --------------------------------------------------------------- focus --- */
  {
    id: "two-minute-start",
    title: "The two-minute start",
    category: "focus",
    minutes: 2,
    summary: "Starting is the hardest part. Commit to two minutes; momentum usually carries you further.",
    steps: ["Pick the smallest visible step: open the file, write one sentence.", "Set a two-minute timer.", "When it rings, decide freely to stop or keep going."],
    tags: ["procrastination", "adhd", "stuck", "can't start", "avoidance"],
    source: CADDAC,
  },
  {
    id: "chunking",
    title: "Break it into steps",
    category: "focus",
    minutes: 5,
    summary: "A big task feels impossible; a 20-minute step feels doable. Write the next three concrete steps.",
    steps: ["Write the task at the top of a page.", "List steps that each take under 25 minutes.", "Do only the first step now."],
    tags: ["overwhelmed", "adhd", "assignment", "project", "big task"],
    source: CADDAC,
  },
  {
    id: "focus-sprint",
    title: "Focus sprints",
    category: "focus",
    minutes: 30,
    summary: "Work in short sprints with real breaks. Your brain stays fresher than in one long grind.",
    steps: ["Choose one task and close other tabs.", "Work 25 minutes.", "Take a 5-minute break away from the screen.", "After four sprints, take a longer break."],
    tags: ["pomodoro", "adhd", "distracted", "concentration", "study"],
    source: CADDAC,
  },
  {
    id: "body-doubling",
    title: "Body doubling",
    category: "focus",
    minutes: 45,
    summary: "Working next to someone, in person or on a call, makes it easier to start and keep going.",
    steps: ["Ask a friend to study at the same time.", "Say out loud what you will finish.", "Check in with each other at the end."],
    tags: ["adhd", "accountability", "motivation", "lonely", "study group"],
    source: CADDAC,
  },
  {
    id: "if-then-plan",
    title: "If-then plans",
    category: "focus",
    minutes: 3,
    summary: "Decide in advance: 'If it is 2pm on Tuesday, then I open my lab report.' Clear cues beat willpower.",
    steps: ["Pick a time and place.", "Write: If [cue], then I will [first step].", "Put it in your calendar."],
    tags: ["habits", "planning", "procrastination", "routine"],
    source: NHS_MIND,
  },
  /* ------------------------------------------------------------- anxiety --- */
  {
    id: "grounding-54321",
    title: "5-4-3-2-1 grounding",
    category: "anxiety",
    minutes: 3,
    summary: "Bring your attention back to the room by naming what your senses notice.",
    steps: ["Name 5 things you see.", "4 things you can touch.", "3 things you hear.", "2 things you smell.", "1 thing you taste."],
    tags: ["panic", "anxious", "spiral", "overwhelmed", "dissociating"],
    source: ANXIETY_CANADA,
  },
  {
    id: "worry-time",
    title: "Scheduled worry time",
    category: "anxiety",
    minutes: 15,
    summary: "Park worries during the day and give them one fixed 15-minute slot, so they stop interrupting study.",
    steps: ["Pick a daily 15-minute slot, not near bedtime.", "When a worry pops up, jot it down for later.", "In the slot, go through the list and note one action per item."],
    tags: ["worry", "overthinking", "rumination", "anxiety"],
    source: ANXIETY_CANADA,
  },
  {
    id: "exam-reappraisal",
    title: "Reframe exam nerves",
    category: "anxiety",
    minutes: 2,
    summary: "A racing heart before an exam is your body getting ready. Calling it energy can help you use it.",
    steps: ["Notice the physical signs.", "Tell yourself: this is my body preparing to perform.", "Take three slow breaths and start with the easiest question."],
    tags: ["exam", "test anxiety", "midterm", "presentation", "nervous"],
    source: ANXIETY_CANADA,
  },
  {
    id: "thought-check",
    title: "Check the thought",
    category: "anxiety",
    minutes: 10,
    summary: "Write the anxious thought down and test it like a scientist: evidence for, evidence against, a fairer version.",
    steps: ["Write the thought exactly.", "List evidence for and against it.", "Write a more balanced thought.", "Rate how strongly you believe each."],
    tags: ["cbt", "catastrophizing", "fail", "worry", "negative thoughts"],
    source: { label: "Anxiety Canada · MindShift CBT app", url: "https://www.anxietycanada.com/resources/mindshift-cbt/" },
  },
  /* ---------------------------------------------------------------- mood --- */
  {
    id: "one-small-thing",
    title: "One small thing",
    category: "mood",
    minutes: 10,
    summary: "When mood is low, action comes before motivation. Pick one small, doable thing and do it now.",
    steps: ["Choose something small: shower, a short walk, a text to a friend.", "Do it without waiting to feel like it.", "Notice how you feel after, even slightly."],
    tags: ["low mood", "sad", "unmotivated", "depressed", "empty"],
    source: CAMH,
  },
  {
    id: "self-compassion-break",
    title: "Self-compassion break",
    category: "mood",
    minutes: 3,
    summary: "Talk to yourself the way you would to a friend who is struggling.",
    steps: ["Say: this is a hard moment.", "Remind yourself: other students feel this too.", "Ask: what would I say to a friend right now? Say it to yourself."],
    tags: ["failure", "bad grade", "guilt", "self-criticism", "shame"],
    source: SELF_COMPASSION,
  },
  {
    id: "reach-out",
    title: "Reach out to one person",
    category: "mood",
    minutes: 5,
    summary: "Connection protects mood. A short message to someone you trust is enough to start.",
    steps: ["Pick one person.", "Send something simple: 'Want to grab a coffee this week?'", "Plan one shared activity."],
    tags: ["lonely", "isolated", "homesick", "first year", "friends"],
    source: NHS_MIND,
  },
  {
    id: "three-good-things",
    title: "Three good things",
    category: "mood",
    minutes: 5,
    summary: "Each night, write three things that went well and why. It trains attention toward what is working.",
    steps: ["Before bed, write three good things from today.", "Add one line on why each happened.", "Keep it up for a week."],
    tags: ["gratitude", "journaling", "mood", "positive"],
    source: NHS_MIND,
  },
  /* -------------------------------------------------------------- stress --- */
  {
    id: "energy-audit",
    title: "Burnout check",
    category: "stress",
    minutes: 10,
    summary: "Exhaustion, cynicism and feeling ineffective are warning signs. Spot what drains you and protect recovery time.",
    steps: ["List this week's activities.", "Mark each as draining or restoring.", "Cut, move or shrink one drain.", "Book one restoring activity in your calendar."],
    tags: ["burnout", "exhausted", "overloaded", "too much", "stress"],
    source: CAMH,
  },
  {
    id: "progressive-relaxation",
    title: "Progressive muscle relaxation",
    category: "stress",
    minutes: 10,
    summary: "Tense and release each muscle group to let go of the tension you carry while studying.",
    steps: ["Start with your feet: tense for 5 seconds, release for 10.", "Move up: legs, stomach, hands, shoulders, face.", "Breathe slowly the whole time."],
    tags: ["tension", "headache", "tight shoulders", "stress", "relax"],
    source: ANXIETY_CANADA,
  },
  {
    id: "say-no",
    title: "Protect your capacity",
    category: "stress",
    minutes: 5,
    summary: "When your free time cannot cover what is due, something has to move. Decide what, before it decides for you.",
    steps: ["Compare work due with free hours (PULSE Workload shows this).", "Pick one thing to drop, delay or shrink.", "Tell the person affected early, and ask for an extension if you need one."],
    tags: ["deadlines", "overwhelmed", "extension", "too much work", "boundaries"],
    source: CAMH,
  },
  /* ---------------------------------------------------------------- body --- */
  {
    id: "movement-snack",
    title: "A movement snack",
    category: "body",
    minutes: 5,
    summary: "A few minutes of brisk movement wakes up the brain during long study days.",
    steps: ["Stand up and walk briskly for 5 minutes, or climb stairs.", "Do it once an hour on long days.", "Pair it with refilling your water."],
    tags: ["sitting", "tired", "afternoon dip", "focus", "exercise"],
    source: NHS_MIND,
  },
  {
    id: "steady-fuel",
    title: "Steady fuel",
    category: "body",
    minutes: 5,
    summary: "Regular meals with protein and fibre keep energy steadier than skipping meals and sugar spikes.",
    steps: ["Eat within a few hours of waking.", "Add protein and fibre to snacks.", "Keep water on your desk."],
    tags: ["food", "skipping meals", "crash", "energy", "hungry"],
    source: NHS_MIND,
  },
  {
    id: "screen-break",
    title: "20-20-20 eye break",
    category: "body",
    minutes: 1,
    summary: "Every 20 minutes, look at something 20 feet away for 20 seconds to rest tired eyes.",
    steps: ["Set a recurring 20-minute reminder.", "Look far away for 20 seconds.", "Blink slowly a few times."],
    tags: ["eyes", "screen", "headache", "laptop"],
    source: NHS_MIND,
  },
  /* ------------------------------------------------------------- support --- */
  {
    id: "talk-now",
    title: "Talk to someone now",
    category: "support",
    minutes: 5,
    summary: "Free, confidential support any hour. You do not need to be in crisis to call.",
    steps: ["Call or text 988 (Canada, 24/7).", "Ontario students: Good2Talk, 1-866-925-5454.", "In danger right now: call 911."],
    tags: ["crisis", "suicidal", "unsafe", "hopeless", "talk to someone", "help"],
    source: { label: "9-8-8 Suicide Crisis Helpline", url: "https://988.ca/" },
  },
  {
    id: "campus-counselling",
    title: "Book campus counselling",
    category: "support",
    minutes: 10,
    summary: "Most universities offer free, confidential counselling and accommodations for students.",
    steps: ["Search your university site for 'counselling' or 'student wellness'.", "Book a first appointment; say what you want help with.", "Ask about academic accommodations if your health affects your studies."],
    tags: ["counselling", "therapy", "accommodations", "adhd assessment", "help"],
    source: { label: "Good2Talk", url: "https://good2talk.ca/" },
  },
  {
    id: "adhd-support",
    title: "ADHD support in Canada",
    category: "support",
    minutes: 10,
    summary: "Practical guides, assessment pathways and accommodations for students with ADHD.",
    steps: ["Read the student section on CADDAC.", "Talk to your campus accessibility office.", "Bring notes on how ADHD affects your studies."],
    tags: ["adhd", "diagnosis", "accommodations", "medication"],
    source: CADDAC,
  },
];

/** The text the local model embeds for a resource. */
export const searchText = (r: SelfCareResource) =>
  `${r.title}. ${r.summary} ${r.tags.join(", ")}. ${CATEGORIES.find((c) => c.key === r.category)?.label ?? ""}`;
