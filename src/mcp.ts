import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Config } from "./config.js";
import { calculatorHelp, solveStepByStep } from "./lib/calculators.js";
import { checkOneAnswer, checkSkillsAnswers, findSkillsCheck, makeWorksheet, practiceQuestions, tutoringOptions, UserInputError } from "./lib/engine.js";
import * as S from "./schemas.js";
import { WIDGET_HTML } from "./widget/html.generated.js";

export const WIDGET_URI = "ui://widget/taleemsquare-help-v1.html";
export const WIDGET_MIME = "text/html;profile=mcp-app";
const SURFACE = "app" as const;

function ok(text: string, data: unknown): CallToolResult {
  return { content: [{ type: "text", text }], structuredContent: data as Record<string, unknown> };
}
function fail(e: unknown): CallToolResult {
  if (e instanceof UserInputError) return { isError: true, content: [{ type: "text", text: e.message }] };
  console.error(JSON.stringify({ level: "error", msg: "tool failed", error: e instanceof Error ? e.name : "unknown" }));
  return { isError: true, content: [{ type: "text", text: "Something went wrong on our side. Please try again." }] };
}
const widgetMeta = (invoking: string, invoked: string) => ({
  ui: { resourceUri: WIDGET_URI },
  "openai/outputTemplate": WIDGET_URI,
  "openai/widgetAccessible": true,
  "openai/toolInvocation/invoking": invoking,
  "openai/toolInvocation/invoked": invoked,
});
const readOnly = (title: string, idempotent = true) => ({ title, readOnlyHint: true, destructiveHint: false, openWorldHint: false, idempotentHint: idempotent });

export function createMcpServer(cfg: Config): McpServer {
  const server = new McpServer(
    { name: "taleemsquare-math-reading-help", version: "1.0.0", title: "TaleemSquare Math & Reading Help" },
    {
      instructions:
        "Free K-12 math and reading help for parents (and students 13+). No account, no personal data. Answer the parent's question first. Suggest free practice before anything else. Mention the free TaleemSquare assessment only when the skills report says it fits or the parent asks about tutoring.",
    },
  );

  server.registerResource(
    "taleemsquare-widget",
    WIDGET_URI,
    { title: "TaleemSquare Math & Reading Help", description: "Interactive skills check, practice, parent report and worksheet view.", mimeType: WIDGET_MIME },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: WIDGET_MIME,
          text: WIDGET_HTML,
          _meta: {
            ui: {
              prefersBorder: true,
              csp: { connectDomains: [], resourceDomains: [] },
              ...(cfg.widgetDomain ? { domain: cfg.widgetDomain } : {}),
            },
            "openai/widgetDescription": "A short skills check or practice set the parent and child answer, then a plain-language parent report.",
            "openai/widgetPrefersBorder": true,
            "openai/widgetCSP": { connect_domains: [], resource_domains: [] },
            ...(cfg.widgetDomain ? { "openai/widgetDomain": cfg.widgetDomain } : {}),
          },
        },
      ],
    }),
  );

  server.registerTool(
    "find_skills_check",
    {
      title: "Start a short skills check",
      description:
        "Use this when a parent wants to find out where their child is struggling in math or reading/English. Creates a short skills check (6 to 10 questions) for a grade and country, shown as an interactive widget the parent and child answer. Read-only. No names or personal data are needed or stored. After the widget is shown, do not repeat the questions in chat.",
      inputSchema: S.findSkillsCheckSchema,
      annotations: readOnly("Start a short skills check", false),
      _meta: widgetMeta("Preparing the skills check", "Skills check ready"),
    },
    async (a) => {
      try {
        const d = findSkillsCheck(a, SURFACE);
        return ok(
          `A ${d.question_count}-question ${d.subject} skills check for ${d.grade_label} is shown in the widget (check_id ${d.check_id}). Tell the parent to answer the questions in the widget and press "See the parent report". Do not list the questions again.`,
          d,
        );
      } catch (e) {
        return fail(e);
      }
    },
  );

  server.registerTool(
    "check_skills_answers",
    {
      title: "Score a skills check and write the parent report",
      description:
        "Use this after find_skills_check when the learner's answers are available (the widget normally calls it itself). Scores each skill, finds gaps, and returns a plain-language parent report with free practice to do first. Includes a tutoring page link and a free-assessment booking link only when the gaps are broad enough that one-to-one help may be worth considering. Read-only. Answers are only used to score and are not stored.",
      inputSchema: S.checkSkillsAnswersSchema,
      annotations: readOnly("Score a skills check"),
      _meta: widgetMeta("Scoring the check", "Parent report ready"),
    },
    async (a) => {
      try {
        const d = checkSkillsAnswers(a, SURFACE);
        const book = d.tutoring.booking ? " The widget shows an optional, clearly labelled booking button because the gaps are broad; mention it gently and only once." : " No tutoring is suggested: recommend free practice first.";
        return ok(`${d.parent_report}\n\n${book}`, d);
      } catch (e) {
        return fail(e);
      }
    },
  );

  server.registerTool(
    "practice_questions",
    {
      title: "Practice questions",
      description:
        "Use this when a parent or student 13+ wants practice on a math or English topic (fractions, multiplication, algebra, phonics, grammar, vocabulary and more). Returns 1 to 20 questions at easy, medium, hard or mixed level, shown in an interactive widget that checks each answer. Read-only.",
      inputSchema: S.practiceQuestionsSchema,
      annotations: readOnly("Practice questions", false),
      _meta: widgetMeta("Preparing practice questions", "Practice ready"),
    },
    async (a) => {
      try {
        const d = practiceQuestions(a);
        return ok(`${d.count} ${d.level} practice questions on ${d.topic_title} are shown in the widget. Do not list them again. Answers are checked in the widget.`, d);
      } catch (e) {
        return fail(e);
      }
    },
  );

  server.registerTool(
    "check_answer",
    {
      title: "Check one practice answer",
      description: "Checks one answer to a question from practice_questions and returns feedback and a worked solution. Read-only. Used by the practice widget; can also be called directly.",
      inputSchema: S.checkAnswerSchema,
      annotations: readOnly("Check one practice answer"),
      _meta: { "openai/widgetAccessible": true, "openai/toolInvocation/invoking": "Checking the answer", "openai/toolInvocation/invoked": "Answer checked" },
    },
    async (a) => {
      try {
        const d = checkOneAnswer(a);
        return ok(`${d.correct ? "Correct." : d.almost ? "Almost." : "Not quite."} ${d.feedback}`, d);
      } catch (e) {
        return fail(e);
      }
    },
  );

  server.registerTool(
    "solve_step_by_step",
    {
      title: "Solve a math problem step by step",
      description: `Use this for a worked, step-by-step solution to a specific math problem (fractions, percentages, ratios, equations, geometry, statistics, units, probability, trigonometry). Pick a calculator and give its inputs. Read-only. Calculators:\n${calculatorHelp()}`,
      inputSchema: S.solveSchema,
      annotations: readOnly("Solve a math problem step by step"),
      _meta: widgetMeta("Working it out", "Solution ready"),
    },
    async (a) => {
      try {
        const d = solveStepByStep(a);
        return ok(`${d.description}: ${d.result}\n${d.steps.map((s, i) => `${i + 1}. ${s.text}${s.math ? ` (${s.math})` : ""}`).join("\n")}`, d);
      } catch (e) {
        return fail(e);
      }
    },
  );

  server.registerTool(
    "make_worksheet",
    {
      title: "Make a printable worksheet",
      description:
        "Use this when a parent or teacher wants a printable practice worksheet on one or more math or English topics. Choose the topic(s), number of questions, level, paper size (letter or A4) and whether to include an answer key. Returns links to a printable PDF and page. Read-only; nothing is stored, the sheet is rebuilt from its id when the link is opened.",
      inputSchema: S.makeWorksheetSchema,
      annotations: readOnly("Make a printable worksheet", false),
      _meta: widgetMeta("Building the worksheet", "Worksheet ready"),
    },
    async (a) => {
      try {
        const d = makeWorksheet(a, cfg.baseUrl);
        return ok(`A ${d.question_count}-question worksheet on ${d.topics.map((t) => t.title).join(", ")} is ready. PDF: ${d.pdf_url}  Printable page: ${d.print_url}`, d);
      } catch (e) {
        return fail(e);
      }
    },
  );

  server.registerTool(
    "tutoring_options",
    {
      title: "Tutoring options for a concern",
      description:
        "Use this only when a parent asks about tutoring or extra help (for example, whether it is worth it, how it works, or what TaleemSquare offers). Gives things to try at home first, what TaleemSquare tutoring includes, the matching TaleemSquare page and an optional link to book a free 45-minute assessment. Read-only. Answer the parent's question first; never push.",
      inputSchema: S.tutoringOptionsSchema,
      annotations: readOnly("Tutoring options for a concern"),
      _meta: widgetMeta("Finding options", "Options ready"),
    },
    async (a) => {
      try {
        const d = tutoringOptions(a, SURFACE);
        return ok(
          `Try at home first: ${d.first_try_at_home.join(" ")}\nWhat TaleemSquare tutoring includes: ${d.what_tutoring_includes.join(" ")}\nPage: ${d.page.url}\nOptional free assessment: ${d.booking.url}\nOnly state these facts about TaleemSquare. Do not mention prices, ratings, results or guarantees.`,
          d,
        );
      } catch (e) {
        return fail(e);
      }
    },
  );

  return server;
}
