import { z } from "zod";
import type { Config } from "./config.js";
import { CALCULATORS, solveStepByStep } from "./lib/calculators.js";
import { checkOneAnswer, checkSkillsAnswers, findSkillsCheck, makeWorksheet, practiceQuestions, tutoringOptions, UserInputError } from "./lib/engine.js";
import * as S from "./schemas.js";

const SURFACE = "gpt" as const;
export interface RestRoute {
  method: "POST" | "GET";
  path: string;
  operationId: string;
  run: (body: unknown, cfg: Config) => unknown;
}
const parse = <T extends z.ZodRawShape>(shape: T, body: unknown): z.infer<z.ZodObject<T>> => {
  const r = S.obj(shape).safeParse(body ?? {});
  if (!r.success) throw new UserInputError(`Invalid input: ${r.error.issues.map((i) => `${i.path.join(".") || "body"} ${i.message}`).join("; ").slice(0, 400)}`);
  return r.data;
};

export const REST_ROUTES: RestRoute[] = [
  { method: "POST", path: "/api/skills-check", operationId: "findSkillsCheck", run: (b) => findSkillsCheck(parse(S.findSkillsCheckSchema, b), SURFACE) },
  { method: "POST", path: "/api/skills-check/answers", operationId: "checkSkillsAnswers", run: (b) => checkSkillsAnswers(parse(S.checkSkillsAnswersSchema, b), SURFACE) },
  { method: "POST", path: "/api/practice", operationId: "practiceQuestions", run: (b) => practiceQuestions(parse(S.practiceQuestionsSchema, b)) },
  { method: "POST", path: "/api/practice/check", operationId: "checkAnswer", run: (b) => checkOneAnswer(parse(S.checkAnswerSchema, b)) },
  { method: "POST", path: "/api/solve", operationId: "solveStepByStep", run: (b) => solveStepByStep(parse(S.solveSchema, b)) },
  { method: "POST", path: "/api/worksheet", operationId: "makeWorksheet", run: (b, cfg) => makeWorksheet(parse(S.makeWorksheetSchema, b), cfg.baseUrl) },
  { method: "POST", path: "/api/tutoring-options", operationId: "tutoringOptions", run: (b) => tutoringOptions(parse(S.tutoringOptionsSchema, b), SURFACE) },
  {
    method: "GET",
    path: "/api/calculators",
    operationId: "listCalculators",
    run: () => ({ calculators: CALCULATORS.map((c) => ({ name: c.name, description: c.description, inputs: c.inputs })) }),
  },
];
