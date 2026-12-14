import {
  AssessmentSession,
  DISCLAIMER as ASSESS_DISCLAIMER,
  gradeDiagnostic,
  readingSkillsCheck,
  type AssessmentResult,
  type Blueprint,
  type SkillResult,
} from "@taleemsquare/assessment";
import {
  ENGLISH_ACTIVITIES,
  generateEnglishQuestion,
  getPassage,
  passageQuestions,
  passagesForGrade,
  passageText,
  type EnglishVariant,
} from "@taleemsquare/english-tools";
import {
  checkAnswer,
  generateQuestion,
  gradeLabel,
  TOPICS,
  topicsForGrade,
  type Difficulty,
  type Question,
} from "@taleemsquare/math-engine";
import { createWorksheet, type Worksheet, renderWorksheetHtml, renderWorksheetPdf, type Paper } from "@taleemsquare/worksheet-generator";
import { bookingLink, tsLink, type Surface } from "./links.js";
import { TUTORING_FACTS } from "./facts.js";
import { type Concern, type Country, CONCERNS, tutoringPath } from "./website-routing.js";

export type Subject = "math" | "english";
export const COUNTRIES = ["US", "UK", "CA", "AU", "AE"] as const;
export class UserInputError extends Error {
  name = "UserInputError";
}

const variantFor = (c: Country | undefined): EnglishVariant => (c === "UK" || c === "AU" || c === "AE" ? "en-GB" : "en-US");
const clampGrade = (g: number) => Math.max(0, Math.min(12, Math.round(g)));
/** The country's own school-year words for a US-numbered grade (England: Year = grade + 1). */
export function gradeWords(grade: number, country: Country): string {
  if (country === "UK") return `Year ${grade + 1}`;
  if (country === "AU") return grade === 0 ? "Foundation" : `Year ${grade}`;
  return gradeLabel(grade);
}

/* ------------------------------------------------------------------ topics */

export interface TopicRef {
  subject: Subject;
  id: string;
  title: string;
  grades: readonly [number, number];
  /** strand and description, for looser matching */
  extra: string;
}
export const READING_TOPIC = "reading-comprehension";
export function allTopics(): TopicRef[] {
  return [
    ...TOPICS.map((t) => ({ subject: "math" as const, id: t.id, title: t.title, grades: t.grades, extra: `${t.strand} ${t.description}`.toLowerCase() })),
    { subject: "english" as const, id: READING_TOPIC, title: "Reading comprehension (short passages)", grades: [0, 12] as const, extra: "read reading story passage comprehension text" },
    ...ENGLISH_ACTIVITIES.map((a) => ({ subject: "english" as const, id: a.id, title: a.title, grades: a.grades, extra: `${a.skill} ${a.description}`.toLowerCase() })),
  ];
}
const STOP = new Set(["and", "the", "of", "a", "to", "with", "in", "for", "on", "skills", "skill", "practice", "help", "math", "maths", "english"]);
const ALIASES: Record<string, string[]> = {
  "times tables": ["multiplication"],
  "times table": ["multiplication"],
  timestables: ["multiplication"],
  fractions: ["fraction"],
  decimals: ["decimal"],
  percentages: ["percent"],
  phonics: ["short-vowels", "digraphs-and-blends", "magic-e"],
  reading: ["reading-comprehension"],
  comprehension: ["reading-comprehension"],
  vocab: ["synonyms", "antonyms"],
  vocabulary: ["synonyms", "antonyms"],
  spelling: ["spelling", "us-uk-spelling"],
  grammar: ["parts-of-speech", "grammar-usage"],
};

/** Finds topics from free text or an exact id. Best matches first. */
export function resolveTopics(text: string, subject?: Subject, grade?: number): TopicRef[] {
  const q = text.toLowerCase().trim();
  if (!q) return [];
  const pool = allTopics().filter((t) => !subject || t.subject === subject);
  const exact = pool.find((t) => t.id === q);
  if (exact) return [exact];
  const aliasIds = Object.entries(ALIASES).filter(([k]) => q.includes(k)).flatMap(([, v]) => v);
  const words = q.split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));
  const scored = pool
    .map((t) => {
      const hay = `${t.id} ${t.title}`.toLowerCase();
      let s = 0;
      for (const a of aliasIds) if (t.id === a || t.id.includes(a)) s += 3;
      for (const w of words) {
        const stem = w.replace(/s$/, "");
        if (hay.includes(stem)) s += 2;
        else if (t.extra.includes(stem)) s += 1;
      }
      if (s > 0 && grade !== undefined) s += grade >= t.grades[0] && grade <= t.grades[1] ? 4 : -Math.min(3, Math.min(Math.abs(grade - t.grades[0]), Math.abs(grade - t.grades[1])) * 0.5);
      return { t, s };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.t.id.localeCompare(b.t.id));
  return scored.map((x) => x.t);
}

/* ------------------------------------------------------- question handling */

export type Level = "easy" | "medium" | "hard" | "mixed";
const LEVEL_NUM: Record<Exclude<Level, "mixed">, Difficulty> = { easy: 1, medium: 2, hard: 3 };

/** A question id the server can regenerate: m.<topic>.<d>.<seed>  or  e.<activity>.<d>.<seed>.<us|uk> */
export function makeQuestionId(q: Question, subject: Subject, variant: EnglishVariant): string {
  return subject === "math" ? `m.${q.topic}.${q.difficulty}.${q.seed}` : `e.${q.topic}.${q.difficulty}.${q.seed}.${variant === "en-GB" ? "uk" : "us"}`;
}
export function questionFromToken(token: string): Question {
  const bad = new UserInputError("That question id is not valid.");
  const p = token.split(".");
  try {
    if (p[0] === "p" && p.length === 4 && (p[3] === "us" || p[3] === "uk")) {
      const q = passageQuestions(getPassage(p[1]!), p[3] === "uk" ? "en-GB" : "en-US")[Number(p[2])];
      if (q) return q;
      throw bad;
    }
    const d = Number(p[2]);
    const seed = Number(p[3]);
    if (!(d === 1 || d === 2 || d === 3) || !Number.isInteger(seed) || seed < 0) throw bad;
    if (p[0] === "m" && p.length === 4) return generateQuestion(p[1]!, { seed, difficulty: d as Difficulty });
    if (p[0] === "e" && p.length === 5 && (p[4] === "us" || p[4] === "uk"))
      return generateEnglishQuestion(p[1]!, { seed, difficulty: d as Difficulty, variant: p[4] === "uk" ? "en-GB" : "en-US" });
  } catch {
    /* fall through */
  }
  throw bad;
}

export interface PublicQuestion {
  id: string;
  topic: string;
  topic_title: string;
  difficulty: "easy" | "medium" | "hard";
  prompt: string;
  choices?: string[];
  hint?: string;
  answer_format: string;
  passage_id?: string;
}
const DIFF_NAME = { 1: "easy", 2: "medium", 3: "hard" } as const;
const FORMAT_HINT: Record<string, string> = {
  integer: "a whole number",
  number: "a number (decimals are fine)",
  fraction: "a fraction such as 3/4",
  choice: "pick one of the choices",
  text: "a short answer",
  expression: "an expression such as 2x + 3",
  inequality: "an inequality such as x < 4",
  pair: "an ordered pair such as x = 2, y = -1",
  set: "all the values, such as x = -3 or x = 2",
  time: "a time such as 4:15 PM",
};
function topicTitle(id: string): string {
  return allTopics().find((t) => t.id === id)?.title ?? id;
}
/** The learner-facing form of a question. Never includes the answer or the worked solution. */
export function toPublic(q: Question, token: string): PublicQuestion {
  return {
    id: token,
    topic: q.topic,
    topic_title: topicTitle(q.topic),
    difficulty: DIFF_NAME[q.difficulty],
    prompt: q.prompt,
    ...(q.choices ? { choices: q.choices } : {}),
    ...(q.hint ? { hint: q.hint } : {}),
    answer_format: FORMAT_HINT[q.kind] ?? "a short answer",
  };
}

/* ---------------------------------------------------------- practice tools */

export function practiceQuestions(input: { topic: string; level?: Level; count?: number; country?: Country; grade?: number; seed?: number }) {
  const count = Math.max(1, Math.min(20, Math.round(input.count ?? 5)));
  const matches = resolveTopics(input.topic, undefined, input.grade);
  if (matches.length === 0) {
    throw new UserInputError(
      `No practice topic matched "${input.topic.slice(0, 60)}". Try one of: ${allTopics()
        .slice(0, 400)
        .map((t) => t.id)
        .join(", ")}`,
    );
  }
  const subject = matches[0]!.subject;
  const picked = matches.filter((t) => t.subject === subject).slice(0, 3);
  const variant = variantFor(input.country);
  if (picked[0]!.id === READING_TOPIC) return readingPractice(input.grade ?? 3, count, variant, input.level ?? "mixed");
  const level = input.level ?? "mixed";
  const base = input.seed ?? Math.floor(Math.random() * 2 ** 30);
  const out: PublicQuestion[] = [];
  const seen = new Set<string>();
  for (let i = 0; out.length < count && i < count * 6; i++) {
    const t = picked[i % picked.length]!;
    const d: Difficulty = level === "mixed" ? ((1 + Math.floor((out.length * 3) / count)) as Difficulty) : LEVEL_NUM[level];
    const seed = (base + i * 7919) % 2 ** 31;
    const q = subject === "math" ? generateQuestion(t.id, { seed, difficulty: d }) : generateEnglishQuestion(t.id, { seed, difficulty: d, variant });
    if (seen.has(q.prompt)) continue;
    seen.add(q.prompt);
    out.push(toPublic(q, makeQuestionId(q, subject, variant)));
  }
  return {
    kind: "practice" as const,
    subject,
    topic: picked.map((t) => t.id).join(", "),
    topic_title: picked.map((t) => t.title).join(" and "),
    level,
    count: out.length,
    questions: out,
    note: "Answers are checked with the check_answer tool. No answers or names are stored.",
  };
}

function readingPractice(grade: number, count: number, variant: EnglishVariant, level: Level) {
  const pool = passagesForGrade(clampGrade(grade));
  const list = pool.length ? pool : passagesForGrade(3);
  const out: PublicQuestion[] = [];
  const used: string[] = [];
  for (const p of list) {
    if (out.length >= count) break;
    used.push(p.id);
    passageQuestions(p, variant).forEach((q, i) => {
      if (out.length < count) out.push({ ...toPublic(q, `p.${p.id}.${i}.${variant === "en-GB" ? "uk" : "us"}`), passage_id: p.id });
    });
  }
  return {
    kind: "practice" as const,
    subject: "english" as const,
    topic: READING_TOPIC,
    topic_title: "Reading comprehension (short passages)",
    level,
    count: out.length,
    questions: out,
    passages: used.map((id) => ({ id, title: getPassage(id).title, text: passageText(getPassage(id), variant) })),
    note: "Each passage has its own questions. Answers are checked with the check_answer tool. Nothing is stored.",
  };
}

export function checkOneAnswer(input: { question_id: string; answer: string }) {
  const q = questionFromToken(input.question_id);
  const given = String(input.answer ?? "").slice(0, 200);
  const r = checkAnswer(q, given);
  return {
    kind: "answer_check" as const,
    question_id: input.question_id,
    correct: r.correct,
    almost: Boolean(r.almost),
    feedback: r.feedback,
    // The worked solution and answer are shown only after a try, so practice stays honest.
    correct_answer: r.correct ? undefined : q.answer,
    steps: q.solution.map((s) => (s.math ? `${s.text} ${s.math}` : s.text)),
  };
}

/* ------------------------------------------------------------ skills check */

// "secure" in the published scoring needs 3 answered questions per skill, so 3 skills x 3 questions (math)
// or 1 passage (4 questions) + 2 skills x 3 questions (reading) = 9 to 10 questions.
const MATH_SKILLS = 3;
const ITEMS_PER_SKILL = 3;

function slug(s: string | undefined): string {
  return (s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);
}

interface CheckSpec {
  subject: Subject;
  grade: number;
  country: Country;
  topic: string;
  seed: string;
}
const CHECK_RE = /^c1\.(math|english)\.(\d{1,2})\.(US|UK|CA|AU|AE)\.([a-z0-9-]*)\.([a-z0-9]{4,12})$/;
export function parseCheckId(id: string): CheckSpec {
  const m = CHECK_RE.exec(id.trim());
  if (!m || Number(m[2]) > 12) throw new UserInputError("That check_id is not valid. Start a new skills check with find_skills_check.");
  return { subject: m[1] as Subject, grade: Number(m[2]), country: m[3] as Country, topic: m[4] ?? "", seed: m[5]! };
}
const formatCheckId = (s: CheckSpec) => `c1.${s.subject}.${s.grade}.${s.country}.${s.topic}.${s.seed}`;

/** Fixed (non-adaptive) check of 6-10 questions, rebuilt deterministically from the check id. */
export function blueprintFor(spec: CheckSpec): Blueprint {
  const base = spec.subject === "english" ? readingSkillsCheck(spec.grade) : gradeDiagnostic("math", spec.grade, "short");
  let skills = [...base.skills];
  if (spec.topic) {
    const hits = resolveTopics(spec.topic.replace(/-/g, " "), spec.subject).map((t) => t.id);
    const have = new Set(skills.map((s) => s.id));
    const front = skills.filter((s) => hits.includes(s.id));
    const extra =
      spec.subject === "math"
        ? topicsForGrade(spec.grade, { includeReview: true })
            .filter((t) => hits.includes(t.id) && !have.has(t.id))
            .slice(0, 2)
            .map((t) => ({ id: t.id, label: t.title, source: "math" as const }))
        : ENGLISH_ACTIVITIES.filter((a) => hits.includes(a.id) && !have.has(a.id) && a.grades[0] <= spec.grade && a.grades[1] >= spec.grade)
            .slice(0, 2)
            .map((a) => ({ id: a.id, label: a.title, source: "english" as const }));
    skills = [...front, ...extra, ...skills.filter((s) => !front.includes(s))];
  }
  if (spec.subject === "math") skills = skills.slice(0, MATH_SKILLS);
  else {
    // one passage (4 questions) plus two skill areas (3 questions each) = 10
    const passage = skills.find((s) => s.source === "passage");
    const rest = skills.filter((s) => s.source !== "passage").slice(0, 2);
    skills = passage ? [passage, ...rest] : skills.filter((s) => s.source !== "passage").slice(0, 3);
  }
  return { ...base, id: `${base.id}-short`, skills, itemsPerSkill: ITEMS_PER_SKILL, adaptive: false };
}

export function newSeed(): string {
  return Math.floor(Math.random() * 36 ** 6).toString(36).padStart(6, "0");
}

export interface CheckQuestion extends PublicQuestion {
  passage_id?: string;
}
// A seeded check can draw the same question twice. When no seed is given, try fresh seeds until every
// question is different (the seed is in the check_id, so grading rebuilds exactly the same questions).
function questionKey(q: PublicQuestion): string {
  return `${q.prompt}|${(q.choices ?? []).join("|")}`;
}
type SkillsCheckInput = { grade: number; subject: Subject; country: Country; topic?: string; seed?: string };
export function findSkillsCheck(input: SkillsCheckInput, surface: Surface = "app") {
  if (input.seed !== undefined) return findSkillsCheckOnce(input, surface);
  let first: ReturnType<typeof findSkillsCheckOnce> | undefined;
  for (let i = 0; i < 30; i++) {
    const r = findSkillsCheckOnce({ ...input, seed: newSeed() }, surface);
    if (new Set(r.questions.map(questionKey)).size === r.questions.length) return r;
    first ??= r;
  }
  return first!;
}
function findSkillsCheckOnce(input: SkillsCheckInput, surface: Surface = "app") {
  const grade = clampGrade(input.grade);
  const spec: CheckSpec = { subject: input.subject, grade, country: input.country, topic: slug(input.topic), seed: input.seed ?? newSeed() };
  const bp = blueprintFor(spec);
  const s = new AssessmentSession(bp, spec.seed);
  const variant = variantFor(spec.country);
  const questions: CheckQuestion[] = [];
  const passageIds: string[] = [];
  for (let q = s.current(); q; q = s.current()) {
    const pid = s.currentPassageId ?? undefined;
    if (pid && !passageIds.includes(pid)) passageIds.push(pid);
    const pub = toPublic(q, `${questions.length}`);
    questions.push({ ...pub, id: `${questions.length + 1}`, ...(pid ? { passage_id: pid } : {}) });
    s.skip();
  }
  const passages = passageIds.map((id) => {
    const p = getPassage(id);
    return { id, title: p.title, text: passageText(p, variant) };
  });
  return {
    kind: "skills_check" as const,
    check_id: formatCheckId(spec),
    subject: spec.subject,
    grade,
    grade_label: gradeWords(grade, spec.country),
    country: spec.country,
    title: `${spec.subject === "math" ? "Math" : "Reading and English"} skills check, ${gradeWords(grade, spec.country)}`,
    question_count: questions.length,
    skills: bp.skills.map((k) => ({ id: k.id, label: k.label })),
    passages,
    questions,
    instructions:
      "Answer each question yourself, without a calculator unless the question says so. Skip any question your child cannot do. When the check is done, send the answers to check_skills_answers with this check_id, as a list in order (use an empty string for a skipped question).",
    disclaimer: ASSESS_DISCLAIMER,
    ...(surface === "app" ? {} : {}),
  };
}

const STRONG_BANDS = new Set(["secure"]);
const MATH_CONCERN: Array<[RegExp, Concern]> = [
  [/fraction|mixed|improper/, "fractions"],
  [/multipl|times|division|divide/, "multiplication"],
  [/geometr|area|perimeter|angle|volume|triangle|circle/, "geometry"],
  [/algebra|equation|linear|quadratic|expression|inequal|function|slope/, "algebra"],
];
const ENGLISH_CONCERN: Array<[RegExp, Concern]> = [
  [/phonic|vowel|digraph|blend|magic-e|cvc/, "phonics"],
  [/grammar|parts-of-speech|usage/, "grammar"],
  [/synonym|antonym|vocab/, "vocabulary"],
  [/spelling/, "writing"],
];
export function concernForSkills(subject: Subject, weakSkillIds: string[]): Concern {
  const table = subject === "math" ? MATH_CONCERN : ENGLISH_CONCERN;
  for (const id of weakSkillIds) for (const [re, c] of table) if (re.test(id)) return c;
  if (subject === "english" && weakSkillIds.some((id) => !/\b(synonyms|antonyms)\b/.test(id) && getPassageSafe(id))) return "reading-comprehension";
  return subject === "math" ? "math-general" : "reading-general";
}
function getPassageSafe(id: string): boolean {
  try {
    getPassage(id);
    return true;
  } catch {
    return false;
  }
}

export interface GradedReport {
  kind: "skills_report";
  check_id: string;
  subject: Subject;
  grade_label: string;
  score: { correct: number; attempted: number; total: number; percent: number };
  skills: Array<{ id: string; label: string; correct: number; attempted: number; band: string; band_label: string; advice: string }>;
  strengths: string[];
  gaps: string[];
  parent_report: string;
  next_step_practice: Array<{ topic: string; topic_title: string; suggestion: string }>;
  tutoring: {
    fits: boolean;
    reason: string;
    page: { label: string; url: string };
    booking: { label: string; url: string } | null;
  };
  how_scored: string;
  disclaimer: string;
}

const BAND_LABEL: Record<string, string> = {
  secure: "Secure",
  developing: "Developing",
  "needs-practice": "Needs practice",
  "not-enough-evidence": "Not enough answers to tell",
};

export function checkSkillsAnswers(input: { check_id: string; answers: string[] }, surface: Surface = "app"): GradedReport {
  const spec = parseCheckId(input.check_id);
  const bp = blueprintFor(spec);
  const s = new AssessmentSession(bp, spec.seed);
  if (!Array.isArray(input.answers) || input.answers.length > s.total) {
    throw new UserInputError(`Send at most ${s.total} answers, in question order, with an empty string for a skipped question.`);
  }
  for (let i = 0; i < s.total; i++) {
    const a = String(input.answers[i] ?? "").slice(0, 200).trim();
    if (a === "") s.skip();
    else s.answer(a);
  }
  const r: AssessmentResult = s.result();
  const percent = Math.round(r.overallAccuracy * 100);
  const weak = r.skills.filter((k) => k.band === "needs-practice");
  const developing = r.skills.filter((k) => k.band === "developing");
  const secure = r.skills.filter((k) => STRONG_BANDS.has(k.band));
  const gapSkills = [...weak, ...developing];

  const concern = concernForSkills(spec.subject, gapSkills.map((k) => k.skill));
  const page = tutoringPath(concern, spec.grade, spec.country);
  // Honest rule: suggest an assessment only when the gaps are broad or deep. Otherwise practice first.
  const fits = r.totalAttempted >= 4 && (weak.length >= 2 || (weak.length >= 1 && percent < 50) || percent < 40);
  const reason = fits
    ? "Several skill areas need practice. If practice at home is not closing the gaps, a one-to-one teacher can find the cause and plan the next steps."
    : r.totalAttempted < 4
      ? "Too few questions were answered to say much. Try the check again with all questions."
      : "These results do not point to a need for tutoring. Keep practising the areas below first.";

  const practice = gapSkills.slice(0, 3).map((k) => ({
    topic: k.skill,
    topic_title: k.label,
    suggestion: `Practise "${k.label}" for 10 to 15 minutes a day, 4 days a week, for two weeks, then try the skills check again.`,
  }));

  const lines: string[] = [];
  lines.push(`${r.title}`);
  lines.push(`Overall: ${r.totalCorrect} of ${r.totalAttempted} answered questions correct (${percent}%).`);
  lines.push("");
  if (secure.length) lines.push(`Going well: ${secure.map((k) => k.label).join("; ")}.`);
  if (gapSkills.length) lines.push(`Gaps found: ${gapSkills.map((k) => `${k.label} (${k.correct}/${k.attempted})`).join("; ")}.`);
  if (!gapSkills.length && r.totalAttempted >= 4) lines.push("No clear gaps on this short check.");
  lines.push("");
  lines.push("What to do next:");
  if (practice.length) practice.forEach((p, i) => lines.push(`${i + 1}. ${p.suggestion}`));
  else lines.push("1. Keep up regular practice and try a harder grade check when your child is ready.");
  lines.push(`${practice.length + 1}. ${reason}`);
  lines.push("");
  lines.push(ASSESS_DISCLAIMER);

  return {
    kind: "skills_report",
    check_id: input.check_id,
    subject: spec.subject,
    grade_label: gradeWords(spec.grade, spec.country),
    score: { correct: r.totalCorrect, attempted: r.totalAttempted, total: s.total, percent },
    skills: r.skills.map((k: SkillResult) => ({
      id: k.skill,
      label: k.label,
      correct: k.correct,
      attempted: k.attempted,
      band: k.band,
      band_label: BAND_LABEL[k.band] ?? k.band,
      advice: k.recommendation,
    })),
    strengths: secure.map((k) => k.label),
    gaps: gapSkills.map((k) => k.label),
    parent_report: lines.join("\n"),
    next_step_practice: practice,
    tutoring: {
      fits,
      reason,
      page: { label: "About TaleemSquare tutoring for this need", url: tsLink(page, surface, "skills_report_page") },
      booking: fits ? bookingLink(spec.subject, surface, "skills_report_book") : null,
    },
    how_scored: `${r.scoring.secure} ${r.scoring.developing} ${r.scoring.needsPractice}`,
    disclaimer: ASSESS_DISCLAIMER,
  };
}

/* --------------------------------------------------------------- tutoring */

const CONCERN_WORDS: Array<[RegExp, Concern]> = [
  [/fraction/, "fractions"],
  [/times.?table|multiplic|division/, "multiplication"],
  [/pre.?algebra|algebra|equation/, "algebra"],
  [/geometr/, "geometry"],
  [/integrated/, "integrated-math"],
  [/gcse|sat\b|act\b|exam|test prep|naplan|a.?level|regents|\bsbac|11\+/, "exam-prep"],
  [/catch.?up|behind|missed|gaps?/, "catch-up"],
  [/home.?school/, "homeschool"],
  [/high school math/, "high-school-math"],
  [/phonic|sounding out|decoding/, "phonics"],
  [/comprehension|understand(ing)? what (they|he|she) read/, "reading-comprehension"],
  [/grammar|punctuation/, "grammar"],
  [/vocab|word meaning/, "vocabulary"],
  [/writ|essay|spelling/, "writing"],
  [/read/, "reading-general"],
  [/math|maths|number|arithmetic/, "math-general"],
];
export function concernFromText(text: string): Concern {
  const t = text.toLowerCase();
  const direct = CONCERNS.find((c) => c.id === t.trim());
  if (direct) return direct.id;
  for (const [re, c] of CONCERN_WORDS) if (re.test(t)) return c;
  return "math-general";
}

const GUIDANCE: Partial<Record<Concern, string[]>> = {
  fractions: ["Use pictures first (pizza slices, number lines) before rules.", "Practise equivalent fractions and simplifying for 10 minutes a day."],
  multiplication: ["Learn the tables in small groups (2, 5, 10, then 3, 4), a few minutes a day.", "Short daily recall beats one long session."],
  algebra: ["Check that fractions, negatives and order of operations are secure first, since most algebra mistakes start there.", "Work through examples line by line and say why each step is allowed."],
  "reading-general": ["Read together for 15 minutes a day and ask your child to retell what happened.", "Choose books slightly below their level for fluency and slightly above for stretch."],
  phonics: ["Practise short sounds and blending out loud for a few minutes a day.", "Use decodable books where every word can be sounded out."],
  "reading-comprehension": ["Pause while reading and ask who, what, why.", "Ask your child to point to the sentence that proves their answer."],
};

export function tutoringOptions(input: { concern: string; grade: number; country: Country }, surface: Surface = "app") {
  const grade = clampGrade(input.grade);
  const concern = concernFromText(input.concern);
  const meta = CONCERNS.find((c) => c.id === concern)!;
  const page = tutoringPath(concern, grade, input.country);
  return {
    kind: "tutoring_options" as const,
    concern,
    concern_label: meta.label,
    subject: meta.subject,
    grade_label: gradeWords(grade, input.country),
    country: input.country,
    first_try_at_home: GUIDANCE[concern] ?? [
      "Short, regular practice (10 to 15 minutes a day) works better than long sessions.",
      "Use the free skills check in this app to see which skills need work before deciding on anything else.",
    ],
    what_tutoring_includes: TUTORING_FACTS,
    page: { label: `TaleemSquare ${meta.label.toLowerCase()} tutoring`, url: tsLink(page, surface, "tutoring_options") },
    booking: bookingLink(meta.subject, surface, "tutoring_options_book"),
    note: "Tutoring is optional. Answer the parent's question first and mention the free assessment only if it helps them.",
  };
}

/* -------------------------------------------------------------- worksheets */

export interface WorksheetRequest {
  topics: string[];
  count?: number;
  level?: Level;
  paper?: Paper;
  include_answers?: boolean;
  country?: Country;
  grade?: number;
  seed?: number;
}

export interface WorksheetSpec {
  subject: Subject;
  topics: string[];
  level: Level;
  count: number;
  seed: number;
  variant: EnglishVariant;
}

/** Worksheet id: math = m~topics~d~count~seed ; english = e~activities~d~count~seed~uk|us ("," between topics, d = 1,2,3 or x for mixed). */
export function encodeWsId(s: WorksheetSpec): string {
  const d = s.level === "mixed" ? "x" : String(LEVEL_NUM[s.level]);
  return [s.subject === "math" ? "m" : "e", s.topics.join(","), d, s.count, s.seed, s.variant === "en-GB" ? "uk" : "us"].join("~");
}
export function decodeWsId(id: string): WorksheetSpec {
  const p = id.split("~");
  if (p.length !== 6) throw new UserInputError("That worksheet id is not valid.");
  const topics = p[1]!.split(",").filter(Boolean);
  const count = Number(p[3]);
  const seed = Number(p[4]);
  const level: Level = p[2] === "x" ? "mixed" : p[2] === "1" ? "easy" : p[2] === "2" ? "medium" : p[2] === "3" ? "hard" : ("bad" as Level);
  const subject: Subject | null = p[0] === "m" ? "math" : p[0] === "e" ? "english" : null;
  if (!subject || level === ("bad" as Level) || !topics.length || topics.length > 6 || !(count >= 1 && count <= 40) || !Number.isInteger(count) || !Number.isInteger(seed) || seed < 0)
    throw new UserInputError("That worksheet id is not valid.");
  const known = new Set(allTopics().filter((t) => t.subject === subject).map((t) => t.id));
  if (!topics.every((t) => known.has(t))) throw new UserInputError("That worksheet id is not valid.");
  return { subject, topics, level, count, seed, variant: p[5] === "uk" ? "en-GB" : "en-US" };
}

export function buildWorksheet(spec: WorksheetSpec): Worksheet {
  const title = `${spec.subject === "math" ? "Math" : "English"} practice: ${spec.topics.map(topicTitle).join(", ")}`.slice(0, 90);
  if (spec.subject === "math")
    return createWorksheet({ topics: spec.topics, count: spec.count, seed: spec.seed, difficulty: spec.level === "mixed" ? "mixed" : LEVEL_NUM[spec.level], title });
  const questions: Question[] = [];
  for (let i = 0; i < spec.count; i++) {
    const d: Difficulty = spec.level === "mixed" ? ((1 + Math.floor((i * 3) / spec.count)) as Difficulty) : LEVEL_NUM[spec.level];
    questions.push(generateEnglishQuestion(spec.topics[i % spec.topics.length]!, { seed: (spec.seed + i * 104729) % 2 ** 31, difficulty: d, variant: spec.variant }));
  }
  return { id: encodeWsId(spec), title, subtitle: "", topics: spec.topics, difficulty: spec.level === "mixed" ? "mixed" : LEVEL_NUM[spec.level], seed: spec.seed, questions };
}

export function makeWorksheet(req: WorksheetRequest, baseUrl: string) {
  if (!req.topics?.length) throw new UserInputError("Give at least one topic, for example fractions or phonics.");
  const resolved: TopicRef[] = [];
  const skipped: string[] = [];
  for (const t of req.topics.slice(0, 6)) {
    const hits = resolveTopics(t, undefined, req.grade);
    if (!hits.filter((h) => h.id !== READING_TOPIC).length) throw new UserInputError(`No worksheet topic matched "${t.slice(0, 60)}". Try practice_questions with a different word, for example "fractions", "phonics" or "area".`);
    const subj = (resolved[0] ?? hits[0]!).subject;
    const same = hits.filter((h) => h.subject === subj && h.id !== READING_TOPIC);
    if (!same.length) skipped.push(t);
    else resolved.push(...same.slice(0, 2));
  }
  const subject = resolved[0]!.subject;
  const topics = [...new Set(resolved.map((t) => t.id))].slice(0, 6);
  const count = Math.max(1, Math.min(40, Math.round(req.count ?? 10)));
  const spec: WorksheetSpec = { subject, topics, level: req.level ?? "mixed", count, seed: req.seed ?? Math.floor(Math.random() * 2 ** 30), variant: variantFor(req.country) };
  const ws = buildWorksheet(spec);
  const paper: Paper = req.paper === "a4" ? "a4" : "letter";
  const answers = Boolean(req.include_answers);
  const id = encodeWsId(spec);
  const q = `paper=${paper}&answers=${answers ? 1 : 0}`;
  const base = baseUrl.replace(/\/$/, "");
  return {
    kind: "worksheet" as const,
    worksheet_id: id,
    title: ws.title,
    subject,
    topics: topics.map((t) => ({ id: t, title: topicTitle(t) })),
    level: spec.level,
    paper,
    include_answers: answers,
    question_count: ws.questions.length,
    questions: ws.questions.map((qq, i) => ({ number: i + 1, prompt: qq.prompt, ...(qq.choices ? { choices: qq.choices } : {}) })),
    print_url: `${base}/files/worksheet/${encodeURIComponent(id)}.html?${q}`,
    pdf_url: `${base}/files/worksheet/${encodeURIComponent(id)}.pdf?${q}`,
    ...(skipped.length ? { skipped_topics: skipped, skipped_reason: "A worksheet covers one subject. Make a separate worksheet for these." } : {}),
    note: "The sheet is rebuilt from its id whenever the link is opened. Nothing is stored. Answers are printed on a separate page only if requested.",
  };
}

export async function renderWorksheetFile(id: string, format: "pdf" | "html", paper: Paper, answers: boolean): Promise<Uint8Array | string> {
  const ws = buildWorksheet(decodeWsId(id));
  const opts = { paper, includeAnswerKey: answers, includeSolutions: false, showNameLine: false, footerText: "Free practice from TaleemSquare" };
  return format === "pdf" ? renderWorksheetPdf(ws, opts) : renderWorksheetHtml(ws, opts);
}
