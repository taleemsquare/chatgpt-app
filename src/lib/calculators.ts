import * as me from "@taleemsquare/math-engine";
import { UserInputError } from "./engine.js";

type Inputs = Record<string, unknown>;
interface Calc {
  name: string;
  description: string;
  /** inputs, with examples */
  inputs: string;
  run: (i: Inputs) => me.CalcResult<unknown>;
}

const num = (i: Inputs, k: string): number => {
  const v = i[k];
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isFinite(n)) throw new UserInputError(`"${k}" must be a number.`);
  return n;
};
const optNum = (i: Inputs, k: string): number | null => (i[k] === undefined || i[k] === null || i[k] === "" ? null : num(i, k));
const str = (i: Inputs, k: string): string => {
  const v = i[k];
  if (typeof v === "number") return String(v);
  if (typeof v !== "string" || !v.trim()) throw new UserInputError(`"${k}" is required.`);
  return v.slice(0, 60);
};
const list = (i: Inputs, k: string): number[] => {
  const v = i[k];
  const arr = Array.isArray(v) ? v : typeof v === "string" ? v.split(/[\s,;]+/).filter(Boolean) : null;
  if (!arr || arr.length === 0 || arr.length > 500) throw new UserInputError(`"${k}" must be a list of numbers.`);
  const out = arr.map(Number);
  if (out.some((n) => !Number.isFinite(n))) throw new UserInputError(`"${k}" must contain only numbers.`);
  return out;
};

export const CALCULATORS: Calc[] = [
  { name: "simplify_fraction", description: "Simplify a fraction", inputs: '{ "fraction": "18/24" }', run: (i) => me.simplifyFraction(str(i, "fraction")) },
  {
    name: "fraction_calculator",
    description: "Add, subtract, multiply or divide two fractions, mixed numbers or decimals",
    inputs: '{ "a": "3/4", "op": "+", "b": "1/6" }  (op is +, -, ×, ÷ or * or /)',
    run: (i) => {
      const raw = str(i, "op");
      const op = ({ "*": "×", x: "×", "/": "÷", "+": "+", "-": "-", "×": "×", "÷": "÷" } as Record<string, me.FractionOp>)[raw];
      if (!op) throw new UserInputError('"op" must be +, -, × or ÷.');
      return me.fractionCalculator(str(i, "a"), op, str(i, "b"));
    },
  },
  { name: "mixed_to_improper", description: "Mixed number to improper fraction", inputs: '{ "value": "2 3/4" }', run: (i) => me.mixedToImproper(str(i, "value")) },
  { name: "improper_to_mixed", description: "Improper fraction to mixed number", inputs: '{ "value": "11/4" }', run: (i) => me.improperToMixed(str(i, "value")) },
  { name: "fraction_to_decimal", description: "Fraction to decimal", inputs: '{ "value": "3/8" }', run: (i) => me.fractionToDecimal(str(i, "value")) },
  { name: "decimal_to_fraction", description: "Decimal to fraction", inputs: '{ "value": "0.375" }', run: (i) => me.decimalToFraction(str(i, "value")) },
  { name: "percent_of", description: "Find a percent of a number", inputs: '{ "percent": 15, "whole": 80 }', run: (i) => me.percentOf(num(i, "percent"), num(i, "whole")) },
  { name: "what_percent", description: "What percent is one number of another", inputs: '{ "part": 12, "whole": 40 }', run: (i) => me.whatPercent(num(i, "part"), num(i, "whole")) },
  { name: "percent_change", description: "Percent increase or decrease", inputs: '{ "from": 50, "to": 65 }', run: (i) => me.percentChange(num(i, "from"), num(i, "to")) },
  { name: "simplify_ratio", description: "Simplify a ratio", inputs: '{ "parts": [12, 18] }', run: (i) => me.simplifyRatio(...list(i, "parts")) },
  {
    name: "solve_proportion",
    description: "Solve a/b = c/d for the one missing value (leave it out or null)",
    inputs: '{ "a": 3, "b": 4, "c": null, "d": 20 }',
    run: (i) => me.solveProportion(optNum(i, "a"), optNum(i, "b"), optNum(i, "c"), optNum(i, "d")),
  },
  { name: "unit_rate", description: "Unit rate", inputs: '{ "amount": 12, "units": 4, "unit_label": "apples" }', run: (i) => me.unitRate(num(i, "amount"), num(i, "units"), typeof i.unit_label === "string" ? i.unit_label.slice(0, 30) : undefined) },
  { name: "ratio_to_fraction", description: "Ratio to fraction", inputs: '{ "part": 3, "whole": 8 }', run: (i) => me.ratioToFraction(num(i, "part"), num(i, "whole")) },
  { name: "solve_linear", description: "Solve a linear equation ax + b = cx + d", inputs: '{ "a": 3, "b": 2, "c": 1, "d": 10 }', run: (i) => me.solveLinear(num(i, "a"), num(i, "b"), num(i, "c"), num(i, "d")) },
  { name: "solve_system", description: "Solve two equations a1x + b1y = c1 and a2x + b2y = c2", inputs: '{ "a1": 1, "b1": 1, "c1": 5, "a2": 1, "b2": -1, "c2": 1 }', run: (i) => me.solveSystem(num(i, "a1"), num(i, "b1"), num(i, "c1"), num(i, "a2"), num(i, "b2"), num(i, "c2")) },
  { name: "line_through_points", description: "Equation of the line through two points", inputs: '{ "x1": 1, "y1": 2, "x2": 3, "y2": 8 }', run: (i) => me.lineThroughPoints(num(i, "x1"), num(i, "y1"), num(i, "x2"), num(i, "y2")) },
  { name: "solve_quadratic", description: "Solve ax² + bx + c = 0", inputs: '{ "a": 1, "b": -5, "c": 6 }', run: (i) => me.solveQuadratic(num(i, "a"), num(i, "b"), num(i, "c")) },
  {
    name: "area",
    description: "Area of a rectangle, square, triangle, circle, trapezoid or parallelogram",
    inputs: '{ "shape": "rectangle", "length": 8, "width": 5 }  (square: side; triangle and parallelogram: base, height; circle: radius; trapezoid: a, b, height)',
    run: (i) => me.area(shapeFrom(i, ["rectangle", "square", "triangle", "circle", "trapezoid", "parallelogram"]) as me.Shape),
  },
  {
    name: "perimeter",
    description: "Perimeter or circumference",
    inputs: '{ "shape": "rectangle", "length": 8, "width": 5 }  (square: side; triangle: a, b, c; circle: radius)',
    run: (i) => me.perimeter(shapeFrom(i, ["rectangle", "square", "triangle", "circle"]) as Parameters<typeof me.perimeter>[0]),
  },
  {
    name: "volume",
    description: "Volume of a solid",
    inputs: '{ "shape": "cylinder", "radius": 3, "height": 10 }  (rectangular-prism: length, width, height; cube: side; cone: radius, height; sphere: radius)',
    run: (i) => me.volume(shapeFrom(i, ["rectangular-prism", "cube", "cylinder", "cone", "sphere"]) as Parameters<typeof me.volume>[0]),
  },
  { name: "pythagorean", description: "Pythagorean theorem: give two of a, b, c (c is the hypotenuse); leave the unknown out", inputs: '{ "a": 3, "b": 4, "c": null }', run: (i) => me.pythagorean(optNum(i, "a"), optNum(i, "b"), optNum(i, "c")) },
  { name: "describe_data", description: "Mean, median, mode and range", inputs: '{ "values": [4, 8, 6, 5, 3, 8] }', run: (i) => me.describeData(list(i, "values")) },
  { name: "standard_deviation", description: "Standard deviation (population by default)", inputs: '{ "values": [4, 8, 6, 5], "sample": false }', run: (i) => me.standardDeviation(list(i, "values"), i.sample === true) },
  { name: "convert_units", description: "Convert units (length, mass, volume, time)", inputs: '{ "value": 5, "from": "km", "to": "m" }', run: (i) => me.convertUnits(num(i, "value"), str(i, "from"), str(i, "to")) },
  { name: "celsius_to_fahrenheit", description: "Celsius to Fahrenheit", inputs: '{ "value": 25 }', run: (i) => me.celsiusToFahrenheit(num(i, "value")) },
  { name: "fahrenheit_to_celsius", description: "Fahrenheit to Celsius", inputs: '{ "value": 77 }', run: (i) => me.fahrenheitToCelsius(num(i, "value")) },
  { name: "simple_probability", description: "Simple probability", inputs: '{ "favourable": 3, "total": 12 }', run: (i) => me.simpleProbability(num(i, "favourable"), num(i, "total")) },
  { name: "combinations", description: "Combinations nCr", inputs: '{ "n": 5, "r": 2 }', run: (i) => me.combinations(num(i, "n"), num(i, "r")) },
  { name: "permutations", description: "Permutations nPr", inputs: '{ "n": 5, "r": 2 }', run: (i) => me.permutations(num(i, "n"), num(i, "r")) },
  {
    name: "trig_value",
    description: "sin, cos or tan of an angle",
    inputs: '{ "ratio": "sin", "angle": 30, "unit": "deg" }',
    run: (i) => {
      const ratio = str(i, "ratio");
      if (ratio !== "sin" && ratio !== "cos" && ratio !== "tan") throw new UserInputError('"ratio" must be sin, cos or tan.');
      return me.trigValue(ratio, num(i, "angle"), i.unit === "rad" ? "rad" : "deg");
    },
  },
  {
    name: "solve_right_triangle",
    description: "Right triangle from one acute angle and one side",
    inputs: '{ "angle": 40, "side": "adjacent", "length": 5 }  (side is opposite, adjacent or hypotenuse)',
    run: (i) => {
      const side = str(i, "side");
      if (side !== "opposite" && side !== "adjacent" && side !== "hypotenuse") throw new UserInputError('"side" must be opposite, adjacent or hypotenuse.');
      return me.solveRightTriangle(num(i, "angle"), { side, length: num(i, "length") });
    },
  },
];

function shapeFrom(i: Inputs, kinds: string[]): Record<string, unknown> {
  const kind = str(i, "shape");
  if (!kinds.includes(kind)) throw new UserInputError(`"shape" must be one of: ${kinds.join(", ")}.`);
  const out: Record<string, unknown> = { kind };
  for (const [k, v] of Object.entries(i)) if (k !== "shape" && v !== null && v !== undefined) out[k] = typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : v;
  return out;
}

export const CALCULATOR_NAMES = CALCULATORS.map((c) => c.name) as [string, ...string[]];

export function solveStepByStep(input: { calculator: string; inputs: Inputs }) {
  const c = CALCULATORS.find((x) => x.name === input.calculator);
  if (!c) throw new UserInputError(`Unknown calculator "${String(input.calculator).slice(0, 40)}". Choose one of: ${CALCULATOR_NAMES.join(", ")}.`);
  try {
    const r = c.run(input.inputs ?? {});
    return {
      kind: "solution" as const,
      calculator: c.name,
      description: c.description,
      result: r.result,
      steps: r.steps.map((s) => (s.math ? { text: s.text, math: s.math } : { text: s.text })),
    };
  } catch (e) {
    if (e instanceof UserInputError) throw new UserInputError(`${e.message} Expected inputs for ${c.name}: ${c.inputs}`);
    if (e instanceof Error && e.name === "CalculatorInputError") throw new UserInputError(`${e.message} Expected inputs for ${c.name}: ${c.inputs}`);
    throw e;
  }
}

export const calculatorHelp = () => CALCULATORS.map((c) => `${c.name}: ${c.description}. Inputs ${c.inputs}`).join("\n");
