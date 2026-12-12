import { describe, expect, it } from "vitest";
import { CALCULATORS, solveStepByStep } from "../src/lib/calculators.js";
import { UserInputError } from "../src/lib/engine.js";

const CASES: Record<string, [Record<string, unknown>, RegExp]> = {
  simplify_fraction: [{ fraction: "18/24" }, /3\/4/],
  fraction_calculator: [{ a: "3/4", op: "+", b: "1/6" }, /11\/12/],
  mixed_to_improper: [{ value: "2 3/4" }, /11\/4/],
  improper_to_mixed: [{ value: "11/4" }, /2 3\/4/],
  fraction_to_decimal: [{ value: "3/8" }, /0\.375/],
  decimal_to_fraction: [{ value: "0.375" }, /3\/8/],
  percent_of: [{ percent: 15, whole: 80 }, /12/],
  what_percent: [{ part: 12, whole: 40 }, /30/],
  percent_change: [{ from: 50, to: 65 }, /30/],
  simplify_ratio: [{ parts: [12, 18] }, /2\s*:\s*3/],
  solve_proportion: [{ a: 3, b: 4, c: null, d: 20 }, /15/],
  unit_rate: [{ amount: 12, units: 4, unit_label: "apples" }, /3/],
  ratio_to_fraction: [{ part: 3, whole: 8 }, /3\/8/],
  solve_linear: [{ a: 3, b: 2, c: 1, d: 10 }, /4/],
  solve_system: [{ a1: 1, b1: 1, c1: 5, a2: 1, b2: -1, c2: 1 }, /3/],
  line_through_points: [{ x1: 1, y1: 2, x2: 3, y2: 8 }, /3x/],
  solve_quadratic: [{ a: 1, b: -5, c: 6 }, /2/],
  area: [{ shape: "rectangle", length: 8, width: 5 }, /40/],
  perimeter: [{ shape: "rectangle", length: 8, width: 5 }, /26/],
  volume: [{ shape: "cube", side: 3 }, /27/],
  pythagorean: [{ a: 3, b: 4, c: null }, /5/],
  describe_data: [{ values: [4, 8, 6, 5, 3, 8] }, /./],
  standard_deviation: [{ values: [2, 4, 4, 4, 5, 5, 7, 9] }, /2/],
  convert_units: [{ value: 5, from: "km", to: "m" }, /5,?000/],
  celsius_to_fahrenheit: [{ value: 25 }, /77/],
  fahrenheit_to_celsius: [{ value: 77 }, /25/],
  simple_probability: [{ favourable: 3, total: 12 }, /1\/4|25|0\.25/],
  combinations: [{ n: 5, r: 2 }, /10/],
  permutations: [{ n: 5, r: 2 }, /20/],
  trig_value: [{ ratio: "sin", angle: 30, unit: "deg" }, /0\.5/],
  solve_right_triangle: [{ angle: 30, side: "hypotenuse", length: 10 }, /5/],
};

describe("solve_step_by_step", () => {
  it("covers all 31 calculators", () => {
    expect(CALCULATORS.length).toBe(31);
    expect(Object.keys(CASES).sort()).toEqual(CALCULATORS.map((c) => c.name).sort());
  });
  for (const [name, [inputs, expected]] of Object.entries(CASES)) {
    it(`${name} gives a checked result and steps`, () => {
      const r = solveStepByStep({ calculator: name, inputs });
      expect(r.kind).toBe("solution");
      expect(r.result).toMatch(expected);
      expect(r.steps.length).toBeGreaterThan(0);
    });
  }
  it("gives readable errors for bad input", () => {
    expect(() => solveStepByStep({ calculator: "simplify_fraction", inputs: { fraction: "1/0" } })).toThrow(UserInputError);
    expect(() => solveStepByStep({ calculator: "percent_of", inputs: { percent: "abc", whole: 3 } })).toThrow(/must be a number/);
    expect(() => solveStepByStep({ calculator: "nope", inputs: {} })).toThrow(/Unknown calculator/);
    expect(() => solveStepByStep({ calculator: "area", inputs: { shape: "hexagon" } })).toThrow(UserInputError);
  });
});
