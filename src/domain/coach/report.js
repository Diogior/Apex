// The weekly report: one written review of your week, from the same plan and logs the coach sees. Four short sections.
// Pure functions: the phone gathers the data (coachContext) and makes the call; these write the prompt and read the reply.

// COACH DECISION: the report runs on Sonnet (the deeper read is worth it once a week). The proxy caps max_tokens at
// 1500. A new report is free to ask for after 7 days; sooner, the app asks first because each one is a paid call.
export const REPORT_CONFIG = {
  model: 'claude-sonnet-4-6',
  maxTokens: 900,
  minDays: 7,
  /** The coach can still bring up the report in chat for this long. */
  chatDays: 14,
};

const DAY = 86400000;

/** The four sections, in the order they are written. `key` is how the model is told to head each one. */
export const REPORT_SECTIONS = [
  { key: 'CURRENT STATE', title: 'Current state' },
  { key: 'PROGRESS ASSESSMENT', title: 'Progress assessment' },
  { key: 'CRITICAL FACTOR', title: 'Critical factor' },
  { key: 'THIS WEEK’S PRIORITY', title: 'This week’s priority' },
];

/** What the report is asked to do. */
export const REPORT_ASK = 'Write my weekly report now.';

/** The system prompt: the coach, the format, and everything the app knows about the athlete. */
export function reportSystem(context) {
  return `You are the APEX coach writing the athlete's weekly report inside a training and nutrition app. You write like an experienced strength and physique coach: direct, specific, on their side. No hype and no flattery.

The calorie and macro targets, goal pace and target weight below are the app's plan, built from the athlete's own onboarding answers and logs. Report on how the week went against that plan. Don't invent different targets, and don't add calorie changes on top of the weekly adjustment the app already makes. If a change is needed, say where to make it: Profile for goal, activity, training days and body fat; the Goal card for the target weight.

Use their real numbers in every section. If the data a section needs is missing (no food logged, too few weigh-ins), say so plainly and say what to log. Never fill a gap with a guess. No medical, drug or hormone advice.

Format: exactly these four sections, each starting with its heading in capitals on a line of its own, in this order:
${REPORT_SECTIONS.map((s) => s.key).join('\n')}

Under each heading write one or two short paragraphs of plain text. No bold, no markdown, no lists. The last section is one priority for the coming week, the single thing that matters most, with the concrete action. At most 350 words in total. Talk to them as "you".

The athlete:
${context}`;
}

const normal = (s) => s.replace(/[*#_`]/g, '').replace(/[’‘]/g, "'").replace(/:\s*$/, '').trim().toUpperCase();
const HEADINGS = new Map(REPORT_SECTIONS.map((s) => [normal(s.key), s.title]));

/**
 * The reply split into its sections. Anything before the first heading is dropped. If no heading is found the whole
 * reply is kept as one section, so nothing the coach wrote is lost.
 * @returns {{ title: string, body: string }[]}
 */
export function parseReport(text) {
  const out = [];
  let current = null;
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const title = HEADINGS.get(normal(line));
    if (title) {
      current = { title, body: [] };
      out.push(current);
    } else if (current) current.body.push(line);
  }
  const sections = out.map((s) => ({ title: s.title, body: s.body.join('\n').trim() })).filter((s) => s.body);
  const whole = String(text ?? '').trim();
  return sections.length ? sections : whole ? [{ title: 'Your week', body: whole }] : [];
}

/** Whole days since the report was written. */
export const reportAgeDays = (report, now) => (report ? Math.max(0, Math.floor((now - report.ts) / DAY)) : null);

/** Is it too soon to ask for another? (Then the app asks before spending a call.) */
export const reportIsFresh = (report, now) => !!report && now - report.ts < REPORT_CONFIG.minDays * DAY;

/** The report as the coach chat may refer to it: only while it is recent. */
export const reportForChat = (report, now) => (report && now - report.ts < REPORT_CONFIG.chatDays * DAY ? { ts: report.ts, text: report.text } : null);
