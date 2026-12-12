import { AssessmentSession } from "@taleemsquare/assessment";
import { describe, expect, it } from "vitest";
import {
  blueprintFor, checkOneAnswer, checkSkillsAnswers, decodeWsId, findSkillsCheck, makeWorksheet, parseCheckId, practiceQuestions,
  questionFromToken, renderWorksheetFile, resolveTopics, tutoringOptions, UserInputError, type Subject,
} from "../src/lib/engine.js";
import { TUTORING_FACTS } from "../src/lib/facts.js";
import { solveStepByStep } from "../src/lib/calculators.js";
import { assertLinkOk, collectLinks } from "./helpers.js";

const COUNTRIES = ["US", "UK", "CA", "AU", "AE"] as const;
/** The right answers for a check, taken from the engine itself. */
function rightAnswers(checkId: string): string[] {
  const spec = parseCheckId(checkId);
  const s = new AssessmentSession(blueprintFor(spec), spec.seed);
  const out: string[] = [];
  for (let q = s.current(); q; q = s.current()) {
    out.push(q.answer);
    s.skip();
  }
  return out;
}

describe("find_skills_check", () => {
  it("builds 6 to 10 question checks for every grade, subject and country, with no answers inside", () => {
    for (const subject of ["math", "english"] as Subject[])
      for (let grade = 0; grade <= 12; grade++)
        for (const country of COUNTRIES) {
          const d = findSkillsCheck({ grade, subject, country, seed: "abc123" });
          expect(d.question_count, `${subject} ${grade}`).toBeGreaterThanOrEqual(6);
          expect(d.question_count).toBeLessThanOrEqual(10);
          const json = JSON.stringify(d);
          const spec = parseCheckId(d.check_id);
          const s = new AssessmentSession(blueprintFor(spec), spec.seed);
          for (let q = s.current(); q; q = s.current()) {
            // the exact answer string must not be exposed as an "answer" field
            expect(json).not.toContain('"answer":"' + q.answer + '"');
            s.skip();
          }
          expect(d).not.toHaveProperty("questions.0.answer");
          expect(collectLinks(d)).toEqual([]);
        }
  });
  it("is deterministic for a seed and varies without one", () => {
    const a = findSkillsCheck({ grade: 5, subject: "math", country: "US", seed: "zzzzzz" });
    const b = findSkillsCheck({ grade: 5, subject: "math", country: "US", seed: "zzzzzz" });
    expect(a).toEqual(b);
    const c = findSkillsCheck({ grade: 5, subject: "math", country: "US" });
    expect(c.check_id).not.toBe(a.check_id);
  });
  it("puts the requested topic first", () => {
    const d = findSkillsCheck({ grade: 4, subject: "math", country: "US", topic: "fractions", seed: "q1w2e3" });
    expect(d.skills[0]!.label.toLowerCase()).toContain("fraction");
    const e = findSkillsCheck({ grade: 2, subject: "english", country: "UK", topic: "phonics", seed: "q1w2e3" });
    expect(e.passages.length).toBe(1);
    expect(e.questions.some((q) => q.passage_id)).toBe(true);
  });
  it("uses the country's school-year words and spelling variant", () => {
    expect(findSkillsCheck({ grade: 4, subject: "math", country: "UK" }).grade_label).toBe("Year 5");
    expect(findSkillsCheck({ grade: 0, subject: "math", country: "AU" }).grade_label).toBe("Foundation");
  });
  it("rejects bad check ids", () => {
    expect(() => parseCheckId("nonsense")).toThrow(UserInputError);
    expect(() => checkSkillsAnswers({ check_id: "c1.math.99.US..abcdef", answers: [] })).toThrow(UserInputError);
  });
});

describe("check_skills_answers", () => {
  it("scores all-correct answers as secure with no tutoring suggested", () => {
    for (const subject of ["math", "english"] as Subject[]) {
      const d = findSkillsCheck({ grade: 5, subject, country: "US", seed: "aaaaaa" });
      const r = checkSkillsAnswers({ check_id: d.check_id, answers: rightAnswers(d.check_id) });
      expect(r.score.percent).toBe(100);
      expect(r.gaps).toEqual([]);
      expect(r.tutoring.fits).toBe(false);
      expect(r.tutoring.booking).toBeNull();
      expect(r.parent_report).toContain("Going well");
      expect(r.parent_report).toMatch(/not a standardised test/);
    }
  });
  it("finds gaps from wrong answers and offers the free assessment only then", () => {
    const d = findSkillsCheck({ grade: 4, subject: "math", country: "US", topic: "fractions", seed: "bbbbbb" });
    const wrong = rightAnswers(d.check_id).map(() => "9999991");
    const r = checkSkillsAnswers({ check_id: d.check_id, answers: wrong });
    expect(r.score.correct).toBe(0);
    expect(r.gaps.length).toBeGreaterThanOrEqual(2);
    expect(r.next_step_practice.length).toBeGreaterThan(0);
    expect(r.parent_report).toMatch(/practi[sc]e/i);
    expect(r.tutoring.fits).toBe(true);
    expect(r.tutoring.booking!.label).toBe("Book a free 45-minute assessment with a TaleemSquare teacher");
    expect(new URL(r.tutoring.booking!.url).pathname).toBe("/free-math-assessment");
    expect(new URL(r.tutoring.page.url).pathname).toBe("/fractions-tutoring");
    for (const l of collectLinks(r)) assertLinkOk(l, "chatgpt_app");
  });
  it("english gaps route to the reading booking page", () => {
    const d = findSkillsCheck({ grade: 3, subject: "english", country: "US", seed: "cccccc" });
    const r = checkSkillsAnswers({ check_id: d.check_id, answers: rightAnswers(d.check_id).map(() => "zzz") });
    expect(r.tutoring.fits).toBe(true);
    expect(new URL(r.tutoring.booking!.url).pathname).toBe("/online-reading-tutoring");
  });
  it("does not suggest tutoring when too few questions were answered", () => {
    const d = findSkillsCheck({ grade: 4, subject: "math", country: "US", seed: "dddddd" });
    const r = checkSkillsAnswers({ check_id: d.check_id, answers: [] });
    expect(r.tutoring.fits).toBe(false);
    expect(r.score.attempted).toBe(0);
  });
  it("never puts anything about the child in a link and tags the GPT surface separately", () => {
    const d = findSkillsCheck({ grade: 7, subject: "math", country: "UK", seed: "eeeeee" });
    const r = checkSkillsAnswers({ check_id: d.check_id, answers: rightAnswers(d.check_id).map(() => "-1") }, "gpt");
    const links = collectLinks(r);
    expect(links.length).toBeGreaterThan(0);
    for (const l of links) {
      assertLinkOk(l, "chatgpt_gpt");
      expect(new URL(l).search).not.toMatch(/score|answer|grade|percent|name|email|eeeeee/i);
    }
  });
  it("rejects too many answers", () => {
    const d = findSkillsCheck({ grade: 4, subject: "math", country: "US" });
    expect(() => checkSkillsAnswers({ check_id: d.check_id, answers: Array(11).fill("1") })).toThrow(/at most/);
  });
});

describe("practice_questions and check_answer", () => {
  it("returns the requested number of questions without answers", () => {
    for (const topic of ["fractions", "multiplication", "algebra", "phonics", "grammar", "vocabulary", "area", "percent"]) {
      const d = practiceQuestions({ topic, level: "mixed", count: 8, seed: 42 });
      expect(d.questions.length).toBe(8);
      for (const q of d.questions) {
        expect(q).not.toHaveProperty("answer");
        expect(q).not.toHaveProperty("solution");
        expect(q.prompt.length).toBeGreaterThan(3);
      }
    }
  });
  it("caps at 20 and handles level", () => {
    expect(practiceQuestions({ topic: "fractions", count: 20, level: "hard", seed: 1 }).questions.every((q) => q.difficulty === "hard")).toBe(true);
    expect(practiceQuestions({ topic: "fractions", count: 99 as never, seed: 1 }).questions.length).toBeLessThanOrEqual(20);
  });
  it("every question can be answered correctly through check_answer (math and english)", () => {
    for (const topic of ["fractions", "decimals", "multiplication", "geometry", "equations", "phonics", "synonyms", "grammar", "spelling", "reading comprehension"]) {
      const d = practiceQuestions({ topic, count: 10, level: "mixed", seed: 7, country: "UK" });
      for (const pq of d.questions) {
        const q = questionFromToken(pq.id);
        const good = checkOneAnswer({ question_id: pq.id, answer: q.answer });
        expect(good.correct, `${pq.id} ${pq.prompt}`).toBe(true);
        const bad = checkOneAnswer({ question_id: pq.id, answer: "definitely wrong 12345" });
        expect(bad.correct).toBe(false);
        expect(bad.correct_answer).toBe(q.answer);
        expect(bad.steps.length).toBeGreaterThan(0);
      }
    }
  });
  it("gives helpful errors", () => {
    expect(() => practiceQuestions({ topic: "zzzqqq" })).toThrow(/No practice topic matched/);
    expect(() => checkOneAnswer({ question_id: "m.nope.2.5", answer: "1" })).toThrow(UserInputError);
    expect(() => checkOneAnswer({ question_id: "garbage", answer: "1" })).toThrow(UserInputError);
  });
  it("resolves plain words and ids", () => {
    expect(resolveTopics("times tables")[0]!.id).toContain("multipl");
    expect(resolveTopics("add-within-20")[0]!.id).toBe("add-within-20");
    expect(resolveTopics("phonics", "english").every((t) => t.subject === "english")).toBe(true);
  });
  it("uses UK spelling for UK families", () => {
    const d = practiceQuestions({ topic: "us-uk-spelling", count: 3, seed: 3, country: "UK" });
    expect(d.questions[0]!.id.endsWith(".uk")).toBe(true);
  });
});

describe("solve_step_by_step", () => {
  it("returns steps and no links", () => {
    const r = solveStepByStep({ calculator: "fraction_calculator", inputs: { a: "1/2", op: "+", b: "1/3" } });
    expect(r.result).toContain("5/6");
    expect(collectLinks(r)).toEqual([]);
  });
});

describe("make_worksheet", () => {
  const BASE = "https://apps.example.test";
  it("builds math and english worksheets and renders PDF and HTML from the id alone", async () => {
    for (const [topics, paper, answers] of [[["fractions"], "letter", false], [["phonics", "grammar"], "a4", true], [["algebra"], "a4", false]] as const) {
      const d = makeWorksheet({ topics: [...topics], count: 12, level: "mixed", paper, include_answers: answers, seed: 5 }, BASE);
      expect(d.question_count).toBe(12);
      expect(d.pdf_url.startsWith(BASE + "/files/worksheet/")).toBe(true);
      expect(d.pdf_url).toContain(`paper=${paper}`);
      expect(d.pdf_url).toContain(`answers=${answers ? 1 : 0}`);
      const spec = decodeWsId(d.worksheet_id);
      expect(spec.count).toBe(12);
      const pdf = (await renderWorksheetFile(d.worksheet_id, "pdf", paper, answers)) as Uint8Array;
      expect(Buffer.from(pdf.slice(0, 5)).toString()).toBe("%PDF-");
      const html = (await renderWorksheetFile(d.worksheet_id, "html", paper, answers)) as string;
      expect(html).toContain("<html");
      expect(html).not.toContain("<script");
      expect(collectLinks(d)).toEqual([]);
    }
  });
  it("answer key appears only when asked", async () => {
    const d = makeWorksheet({ topics: ["multiplication"], count: 5, seed: 9 }, BASE);
    const without = (await renderWorksheetFile(d.worksheet_id, "html", "letter", false)) as string;
    const withKey = (await renderWorksheetFile(d.worksheet_id, "html", "letter", true)) as string;
    expect(withKey.length).toBeGreaterThan(without.length);
    expect(without.toLowerCase()).not.toContain("answer key");
    expect(withKey.toLowerCase()).toContain("answer key");
  });
  it("is reproducible and rejects bad ids and topics", () => {
    const a = makeWorksheet({ topics: ["fractions"], count: 6, seed: 11 }, BASE);
    const b = makeWorksheet({ topics: ["fractions"], count: 6, seed: 11 }, BASE);
    expect(a.questions).toEqual(b.questions);
    expect(() => decodeWsId("m~nope~2~5~1~us")).toThrow(UserInputError);
    expect(() => decodeWsId("m~fractions~2~9999~1~us")).toThrow(UserInputError);
    expect(() => makeWorksheet({ topics: ["zzzqqq"] }, BASE)).toThrow(UserInputError);
    expect(() => makeWorksheet({ topics: [] }, BASE)).toThrow(UserInputError);
  });
  it("tells the caller when a mixed-subject request was trimmed", () => {
    const d = makeWorksheet({ topics: ["fractions", "phonics"], count: 6, seed: 2 }, BASE) as { skipped_topics?: string[] };
    expect(d.skipped_topics).toEqual(["phonics"]);
  });
});

describe("tutoring_options", () => {
  it("uses only allowed facts, verified links, and a free assessment booking", () => {
    for (const country of COUNTRIES)
      for (const concern of ["my child is struggling with fractions", "reading comprehension", "GCSE maths exams", "phonics", "homeschool math", "essay writing", "behind in math"]) {
        const d = tutoringOptions({ concern, grade: 5, country });
        expect(d.what_tutoring_includes).toEqual(TUTORING_FACTS);
        for (const l of collectLinks(d)) assertLinkOk(l, "chatgpt_app");
        expect(collectLinks(d).length).toBe(2);
        expect(d.booking.label).toBe("Book a free 45-minute assessment with a TaleemSquare teacher");
        expect(d.first_try_at_home.length).toBeGreaterThan(0);
        expect(JSON.stringify(d)).not.toMatch(/\$\d|per month|rated|reviews?\b|guarantee|best|#1/i);
      }
  });
  it("routes by concern", () => {
    expect(new URL(tutoringOptions({ concern: "fractions", grade: 4, country: "US" }).page.url).pathname).toBe("/fractions-tutoring");
    expect(new URL(tutoringOptions({ concern: "phonics", grade: 1, country: "US" }).booking.url).pathname).toBe("/online-reading-tutoring");
    expect(new URL(tutoringOptions({ concern: "GCSE", grade: 10, country: "UK" }).page.url).pathname).toBe("/gcse-maths-tutoring");
  });
  it("does not link to /pricing or any checkout page", () => {
    const d = tutoringOptions({ concern: "math help", grade: 3, country: "US" });
    expect(JSON.stringify(d)).not.toMatch(/pricing|checkout|stripe|enroll/i);
  });
  it("uses the GPT utm source for the GPT surface", () => {
    const d = tutoringOptions({ concern: "fractions", grade: 4, country: "US" }, "gpt");
    for (const l of collectLinks(d)) assertLinkOk(l, "chatgpt_gpt");
  });
});
