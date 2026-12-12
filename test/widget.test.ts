import { Window } from "happy-dom";
import { describe, expect, it } from "vitest";
import { checkOneAnswer, checkSkillsAnswers, findSkillsCheck, makeWorksheet, practiceQuestions, tutoringOptions } from "../src/lib/engine.js";
import { solveStepByStep } from "../src/lib/calculators.js";
import { WIDGET_HTML } from "../src/widget/html.generated.js";

function mount(toolOutput: unknown) {
  const calls: Array<[string, unknown]> = [];
  const opened: string[] = [];
  const followUps: string[] = [];
  const win = new Window({ url: "http://localhost/" }) as any;
  win.openai = {
    toolOutput,
    callTool: async (name: string, args: any) => {
      calls.push([name, args]);
      if (name === "check_skills_answers") return { structuredContent: checkSkillsAnswers(args, "app") };
      if (name === "check_answer") return { structuredContent: checkOneAnswer(args) };
      if (name === "practice_questions") return { structuredContent: practiceQuestions(args) };
      throw new Error("unexpected " + name);
    },
    openExternal: ({ href }: { href: string }) => opened.push(href),
    sendFollowUpMessage: ({ prompt }: { prompt: string }) => followUps.push(prompt),
  };
  const script = /<script>([\s\S]*)<\/script>/.exec(WIDGET_HTML)![1]!;
  win.document.body.innerHTML = '<div id="root"></div>';
  win.eval(script);
  return { win, doc: win.document, calls, opened, followUps };
}
const tick = () => new Promise((r) => setTimeout(r, 20));
const buttons = (doc: any) => [...doc.querySelectorAll("button")] as any[];

describe("widget", () => {
  it("renders a skills check, scores it, shows the report, and books via openExternal only when it fits", async () => {
    const check = findSkillsCheck({ grade: 4, subject: "math", country: "US", seed: "wid001" });
    const m = mount(check);
    expect(m.doc.body.textContent).toContain(check.title);
    expect(m.doc.querySelectorAll(".q").length).toBe(check.question_count);
    // answer everything wrongly
    for (const input of m.doc.querySelectorAll('input[type="text"]') as any) {
      input.value = "-1";
      input.dispatchEvent(new m.win.Event("input"));
    }
    for (const r of m.doc.querySelectorAll('input[type="radio"]') as any) {
      r.checked = true;
      r.dispatchEvent(new m.win.Event("change"));
      break;
    }
    buttons(m.doc).find((b) => b.textContent.includes("parent report")).click();
    await tick();
    expect(m.calls[0]![0]).toBe("check_skills_answers");
    expect(m.doc.body.textContent).toContain("Parent report");
    const book = buttons(m.doc).find((b) => b.textContent === "Book a free 45-minute assessment with a TaleemSquare teacher");
    expect(book).toBeTruthy();
    expect(m.doc.body.textContent).toContain("For parents");
    book.click();
    expect(m.opened.length).toBe(1);
    const u = new URL(m.opened[0]!);
    expect(u.origin + u.pathname).toBe("https://taleemsquare.com/free-math-assessment");
    expect(u.searchParams.get("utm_source")).toBe("chatgpt_app");
    buttons(m.doc).find((b) => b.textContent.includes("Ask ChatGPT")).click();
    expect(m.followUps[0]).toContain("skills check report");
  });

  it("shows no booking button when results are strong", async () => {
    const report = checkSkillsAnswers({ check_id: "c1.math.4.US..aaaaaa", answers: [] });
    const m = mount({ ...report, tutoring: { ...report.tutoring, fits: false, booking: null } });
    expect(buttons(m.doc).some((b) => /Book a free/.test(b.textContent))).toBe(false);
    expect(m.doc.body.textContent).not.toContain("For parents");
  });

  it("practice: choose, check, see steps, finish", async () => {
    const p = practiceQuestions({ topic: "fractions", count: 2, seed: 4 });
    const m = mount(p);
    for (let i = 0; i < 2; i++) {
      const t = m.doc.querySelector('input[type="text"]') as any;
      const radio = m.doc.querySelector('input[type="radio"]') as any;
      if (t) {
        t.value = "1";
        t.dispatchEvent(new m.win.Event("input"));
      } else {
        radio.checked = true;
        radio.dispatchEvent(new m.win.Event("change"));
      }
      buttons(m.doc).find((b) => b.textContent === "Check").click();
      await tick();
      buttons(m.doc).find((b) => b.textContent === "Next" || b.textContent === "Finish").click();
    }
    expect(m.doc.body.textContent).toMatch(/Finished: \d of 2 correct/);
    expect(m.calls.filter((c) => c[0] === "check_answer").length).toBe(2);
  });

  it("worksheet, tutoring and solution views render and use openExternal", () => {
    const w = mount(makeWorksheet({ topics: ["fractions"], count: 4, seed: 1 }, "https://apps.taleemsquare.com"));
    buttons(w.doc).find((b) => b.textContent.includes("PDF")).click();
    expect(w.opened[0]).toMatch(/^https:\/\/apps\.taleemsquare\.com\/files\/worksheet\/.+\.pdf\?paper=letter/);
    const t = mount(tutoringOptions({ concern: "fractions", grade: 4, country: "US" }));
    expect(t.doc.body.textContent).toContain("Things to try at home first");
    expect(t.doc.body.textContent).toContain("Nothing about your child is sent");
    buttons(t.doc).find((b) => b.textContent.startsWith("Book a free 45-minute")).click();
    expect(t.opened[0]).toContain("utm_source=chatgpt_app");
    const s = mount(solveStepByStep({ calculator: "fraction_calculator", inputs: { a: "1/2", op: "+", b: "1/3" } }));
    expect(s.doc.body.textContent).toContain("5/6");
  });

  it("escapes content instead of injecting markup", () => {
    const m = mount({ kind: "solution", description: "<img src=x onerror=alert(1)>", result: "<b>1</b>", steps: [{ text: "<script>1</script>" }] });
    expect(m.doc.querySelector("img")).toBeNull();
    expect(m.doc.querySelector("b")).toBeNull();
    expect(m.doc.body.textContent).toContain("<img src=x");
  });
});
