/**
 * Links from the app to existing taleemsquare.com pages.
 *
 * Every path here was checked against the live sitemap on 11 Dec 2026
 * (VERIFIED_PATHS; scripts/verify-urls.mjs re-checks each one returns 200).
 * The app never invents a URL: routes only return paths from VERIFIED_PATHS,
 * and a unit test enforces it.
 *
 * Links open in the system browser, from the parent area only, with campaign
 * tags that name the app and the screen. They never carry anything about a
 * child: no name, grade, answers, scores or report contents.
 */
export type Country = "US" | "UK" | "CA" | "AU" | "AE";

export const SITE = "https://taleemsquare.com";

export const VERIFIED_PATHS = [
  "/",
  "/pricing",
  "/free-math-assessment",
  "/contact",
  "/tutors",
  "/child-safety",
  "/faq",
  "/about",
  "/privacy-policy",
  "/refund-policy",
  "/online-math-tutoring",
  "/elementary-math-tutoring",
  "/middle-school-math-tutoring",
  "/high-school-math-tutoring",
  "/algebra-tutoring",
  "/pre-algebra-tutoring",
  "/algebra-2-tutoring",
  "/geometry-tutoring",
  "/precalculus-tutoring",
  "/calculus-tutoring",
  "/fractions-tutoring",
  "/multiplication-tutoring",
  "/homeschool-math-tutoring",
  "/integrated-math-tutoring",
  "/math-catch-up-tutoring",
  "/kindergarten-math-tutoring",
  "/1st-grade-math-tutoring",
  "/2nd-grade-math-tutoring",
  "/3rd-grade-math-tutoring",
  "/4th-grade-math-tutoring",
  "/5th-grade-math-tutoring",
  "/6th-grade-math-tutoring",
  "/7th-grade-math-tutoring",
  "/8th-grade-math-tutoring",
  "/9th-grade-math-tutoring",
  "/10th-grade-math-tutoring",
  "/11th-grade-math-tutoring",
  "/12th-grade-math-tutoring",
  "/online-reading-tutoring",
  "/reading-comprehension-tutoring",
  "/phonics-tutoring",
  "/grammar-tutoring",
  "/vocabulary-tutoring",
  "/essay-writing-tutoring",
  "/high-school-english-tutoring",
  "/kindergarten-reading-tutoring",
  "/1st-grade-reading-tutoring",
  "/2nd-grade-reading-tutoring",
  "/3rd-grade-reading-tutoring",
  "/4th-grade-reading-tutoring",
  "/5th-grade-reading-tutoring",
  "/6th-grade-reading-tutoring",
  "/7th-grade-reading-tutoring",
  "/8th-grade-reading-tutoring",
  "/9th-grade-reading-tutoring",
  "/10th-grade-reading-tutoring",
  "/us",
  "/uk",
  "/ca",
  "/au",
  "/ae",
  "/gcse-maths-tutoring",
  "/a-level-maths-tutoring",
  "/ks2-maths-tutoring",
  "/ks3-maths-tutoring",
  "/naplan-numeracy-tutoring",
  "/year-2-maths-tutoring-uk",
  "/year-3-maths-tutoring-uk",
  "/year-4-maths-tutoring-uk",
  "/year-5-maths-tutoring-uk",
  "/year-6-maths-tutoring-uk",
  "/year-7-maths-tutoring-uk",
  "/year-8-maths-tutoring-uk",
  "/year-9-maths-tutoring-uk",
  "/year-10-maths-tutoring-uk",
  "/year-1-maths-tutoring-australia",
  "/year-2-maths-tutoring-australia",
  "/year-3-maths-tutoring-australia",
  "/year-4-maths-tutoring-australia",
  "/year-5-maths-tutoring-australia",
  "/year-6-maths-tutoring-australia",
  "/year-7-maths-tutoring-australia",
  "/year-8-maths-tutoring-australia",
  "/year-9-maths-tutoring-australia",
  "/math-worksheets",
  "/english-worksheets",
  "/math-skill-checks",
  "/english-skill-checks",
] as const;

/**
 * Live pages that are deliberately kept out of the sitemap (noindex), so the sitemap test
 * cannot cover them. scripts/verify-urls.mjs still checks each one returns 200.
 * /app/privacy-policy: the app's own privacy policy (taleemsquare.com PR #284, 11 Dec 2026).
 */
export const NOINDEX_PATHS = ["/app/privacy-policy"] as const;

export type VerifiedPath = (typeof VERIFIED_PATHS)[number] | (typeof NOINDEX_PATHS)[number];
const VERIFIED = new Set<string>([...VERIFIED_PATHS, ...NOINDEX_PATHS]);
export const isVerified = (p: string) => VERIFIED.has(p);

const ORD = (g: number) => `${g}${g % 100 >= 11 && g % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][g % 10] ?? "th")}`;

function pick(...candidates: Array<string | undefined>): VerifiedPath {
  for (const c of candidates) if (c && VERIFIED.has(c)) return c as VerifiedPath;
  return "/";
}

/** The concerns a parent can pick in the app (never filled in from a child's answers). */
export type Concern =
  | "math-general"
  | "fractions"
  | "multiplication"
  | "algebra"
  | "geometry"
  | "high-school-math"
  | "integrated-math"
  | "exam-prep"
  | "catch-up"
  | "reading-general"
  | "reading-comprehension"
  | "phonics"
  | "grammar"
  | "vocabulary"
  | "writing"
  | "homeschool";

export const CONCERNS: Array<{ id: Concern; label: string; subject: "math" | "english" }> = [
  { id: "math-general", label: "General math support", subject: "math" },
  { id: "fractions", label: "Fractions", subject: "math" },
  { id: "multiplication", label: "Multiplication and times tables", subject: "math" },
  { id: "algebra", label: "Algebra", subject: "math" },
  { id: "geometry", label: "Geometry", subject: "math" },
  { id: "high-school-math", label: "High school math", subject: "math" },
  { id: "integrated-math", label: "Integrated Math", subject: "math" },
  { id: "exam-prep", label: "Exam preparation", subject: "math" },
  { id: "catch-up", label: "Catching up on missed topics", subject: "math" },
  { id: "homeschool", label: "Homeschool math", subject: "math" },
  { id: "reading-general", label: "General reading support", subject: "english" },
  { id: "reading-comprehension", label: "Reading comprehension", subject: "english" },
  { id: "phonics", label: "Phonics and early reading", subject: "english" },
  { id: "grammar", label: "Grammar", subject: "english" },
  { id: "vocabulary", label: "Vocabulary", subject: "english" },
  { id: "writing", label: "Writing and essays", subject: "english" },
];

/**
 * The most relevant existing tutoring page for what the parent chose.
 * Topic pages first (they answer the exact need), then the grade or year page
 * for the family's country, then the country page, then the general page.
 */
export function tutoringPath(concern: Concern, grade: number, country: Country): VerifiedPath {
  const ukYear = grade + 1;
  const mathGrade =
    country === "UK"
      ? pick(`/year-${ukYear}-maths-tutoring-uk`, ukYear >= 10 && ukYear <= 11 ? "/gcse-maths-tutoring" : undefined, ukYear >= 12 ? "/a-level-maths-tutoring" : undefined, "/uk")
      : country === "AU"
        ? pick(grade >= 1 ? `/year-${grade}-maths-tutoring-australia` : undefined, "/au")
        : country === "CA"
          ? "/ca"
          : country === "AE"
            ? "/ae"
            : pick(grade === 0 ? "/kindergarten-math-tutoring" : `/${ORD(grade)}-grade-math-tutoring`, "/online-math-tutoring");
  const readingGrade =
    country === "US"
      ? pick(grade === 0 ? "/kindergarten-reading-tutoring" : `/${ORD(grade)}-grade-reading-tutoring`, grade >= 11 ? "/high-school-english-tutoring" : undefined, "/online-reading-tutoring")
      : "/online-reading-tutoring";

  switch (concern) {
    case "fractions":
      return grade <= 6 ? "/fractions-tutoring" : mathGrade;
    case "multiplication":
      return grade <= 5 ? "/multiplication-tutoring" : mathGrade;
    case "algebra":
      return grade >= 11 ? "/algebra-2-tutoring" : grade >= 8 ? "/algebra-tutoring" : grade >= 6 ? "/pre-algebra-tutoring" : mathGrade;
    case "geometry":
      return grade >= 8 ? "/geometry-tutoring" : mathGrade;
    case "high-school-math":
      return country === "UK" ? mathGrade : "/high-school-math-tutoring";
    case "integrated-math":
      return "/integrated-math-tutoring";
    case "exam-prep":
      if (country === "UK") return ukYear >= 10 ? "/gcse-maths-tutoring" : ukYear >= 7 ? "/ks3-maths-tutoring" : "/ks2-maths-tutoring";
      if (country === "AU") return "/naplan-numeracy-tutoring";
      return mathGrade;
    case "catch-up":
      return "/math-catch-up-tutoring";
    case "homeschool":
      return "/homeschool-math-tutoring";
    case "math-general":
      return mathGrade;
    case "reading-comprehension":
      return "/reading-comprehension-tutoring";
    case "phonics":
      return "/phonics-tutoring";
    case "grammar":
      return "/grammar-tutoring";
    case "vocabulary":
      return "/vocabulary-tutoring";
    case "writing":
      return "/essay-writing-tutoring";
    case "reading-general":
      return readingGrade;
  }
}

/** Where "Book a free assessment" goes: the math booking page, or the reading page (its form handles English). */
export function bookingPath(subject: "math" | "english"): VerifiedPath {
  return subject === "math" ? "/free-math-assessment" : "/online-reading-tutoring";
}

