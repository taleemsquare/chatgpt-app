import { z } from "zod";
import { CALCULATOR_NAMES } from "./lib/calculators.js";

const grade = z.coerce.number().int().min(0).max(12).describe("US grade number: 0 = Kindergarten, 1 to 12 = Grade 1 to 12. For UK use Year minus 1 (Year 6 = 5). For Australia Foundation = 0, Year N = N.");
const country = z.enum(["US", "UK", "CA", "AU", "AE"]).describe("The family's country, used for spelling and for the matching school-year page.");
const level = z.enum(["easy", "medium", "hard", "mixed"]);

export const findSkillsCheckSchema = {
  grade,
  subject: z.enum(["math", "english"]),
  country,
  topic: z.string().max(60).optional().describe("Optional focus, for example fractions, multiplication, phonics, grammar."),
};
export const checkSkillsAnswersSchema = {
  check_id: z.string().max(60).describe("The check_id returned by find_skills_check."),
  answers: z.array(z.string().max(200)).max(12).describe("The learner's answers in question order. Use an empty string for a skipped question."),
};
export const practiceQuestionsSchema = {
  topic: z.string().min(1).max(60).describe("A topic id or plain words, for example fractions, area of rectangles, phonics, synonyms."),
  level: level.optional().describe("easy, medium, hard or mixed (default mixed)."),
  count: z.coerce.number().int().min(1).max(20).optional().describe("How many questions, 1 to 20 (default 5)."),
  country: country.optional(),
  grade: grade.optional().describe("Optional grade, to pick topics from the right year."),
};
export const checkAnswerSchema = {
  question_id: z.string().max(80).describe("The id of a question from practice_questions."),
  answer: z.string().max(200),
};
export const solveSchema = {
  calculator: z.enum(CALCULATOR_NAMES).describe("Which calculator to use."),
  inputs: z.record(z.union([z.string().max(60), z.number(), z.boolean(), z.null(), z.array(z.number()).max(500)])).describe("The calculator's inputs as named values. See the tool description for each calculator."),
};
export const makeWorksheetSchema = {
  topics: z.array(z.string().min(1).max(60)).min(1).max(6).describe("One to six topics in plain words or ids, all in the same subject."),
  count: z.coerce.number().int().min(1).max(40).optional().describe("Number of questions, 1 to 40 (default 10)."),
  level: level.optional(),
  paper: z.enum(["letter", "a4"]).optional().describe("letter (US/Canada) or a4 (UK, Australia, UAE)."),
  include_answers: z.boolean().optional().describe("Print an answer key on a separate page."),
  country: country.optional(),
  grade: grade.optional().describe("Optional grade, to pick topics from the right year."),
};
export const tutoringOptionsSchema = {
  concern: z.string().min(1).max(200).describe("What the parent is worried about, in their words. Do not include the child's name."),
  grade,
  country,
};

export const obj = <T extends z.ZodRawShape>(s: T) => z.object(s).strict();
