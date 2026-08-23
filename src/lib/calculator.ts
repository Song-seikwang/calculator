export type Operator = "+" | "-" | "×" | "÷" | "^" | "yroot";
export type AngleMode = "DEG" | "RAD";
export type UnaryFn =
  | "sin"
  | "cos"
  | "tan"
  | "asin"
  | "acos"
  | "atan"
  | "ln"
  | "log"
  | "exp"
  | "exp10"
  | "sqrt"
  | "cbrt"
  | "square"
  | "cube"
  | "reciprocal"
  | "factorial"
  | "abs";

export type CalculatorState = {
  display: string;
  expression: string;
  accumulator: number | null;
  pendingOp: Operator | null;
  overwrite: boolean;
  waitingForOperand: boolean;
  error: boolean;
  angleMode: AngleMode;
  second: boolean;
};

export const initialState: CalculatorState = {
  display: "0",
  expression: "",
  accumulator: null,
  pendingOp: null,
  overwrite: true,
  waitingForOperand: true,
  error: false,
  angleMode: "DEG",
  second: false,
};

export type CalculatorAction =
  | { type: "DIGIT"; digit: string }
  | { type: "DECIMAL" }
  | { type: "OPERATOR"; operator: Operator }
  | { type: "EQUALS" }
  | { type: "CLEAR" }
  | { type: "BACKSPACE" }
  | { type: "PERCENT" }
  | { type: "SIGN" }
  | { type: "UNARY"; fn: UnaryFn }
  | { type: "CONSTANT"; value: number; label: string }
  | { type: "EXP" }
  | { type: "TOGGLE_SECOND" }
  | { type: "TOGGLE_ANGLE" };

const MAX_DIGITS = 12;
const MAX_EXPONENT_DIGITS = 3;

export function digitCount(value: string): number {
  return value.replace(/e.*$/i, "").replace(/[^0-9]/g, "").length;
}

function exponentDigitCount(value: string): number {
  const match = value.match(/e-?(\d*)/i);
  return match?.[1]?.length ?? 0;
}

export function parseDisplay(value: string): number {
  const cleaned = value.replace(/e-?$/i, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return "Error";

  const rounded = Number(n.toPrecision(12));
  const abs = Math.abs(rounded);

  if (abs >= 1e12 || (abs !== 0 && abs < 1e-9)) {
    return rounded.toExponential(6).replace(/\.?0+e/, "e");
  }

  return String(rounded);
}

export function formatForView(display: string): string {
  if (display === "Error") return display;
  if (/e/i.test(display)) return display;

  const negative = display.startsWith("-");
  const raw = negative ? display.slice(1) : display;
  const [intPart, decPart] = raw.split(".");
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const withDec = decPart !== undefined ? `${grouped}.${decPart}` : grouped;

  return negative ? `-${withDec}` : withDec;
}

export function operatorSymbol(op: Operator): string {
  switch (op) {
    case "yroot":
      return "√";
    case "^":
      return "^";
    default:
      return op;
  }
}

function toRad(value: number, angleMode: AngleMode): number {
  return angleMode === "DEG" ? (value * Math.PI) / 180 : value;
}

function fromRad(value: number, angleMode: AngleMode): number {
  return angleMode === "DEG" ? (value * 180) / Math.PI : value;
}

function cleanTrig(n: number): number {
  if (!Number.isFinite(n)) return n;
  return Math.abs(n) < 1e-12 ? 0 : n;
}

function isTanUndefinedDeg(value: number): boolean {
  const d = ((value % 180) + 180) % 180;
  return Math.abs(d - 90) < 1e-8;
}

function isTanUndefinedRad(value: number): boolean {
  const halfPi = Math.PI / 2;
  const k = value / halfPi;
  return Math.abs(k - Math.round(k)) < 1e-10 && Math.abs(Math.round(k) % 2) === 1;
}

function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0 || n > 170) return NaN;

  let result = 1;
  for (let i = 2; i <= n; i += 1) {
    result *= i;
  }
  return result;
}

function nthRoot(radicand: number, n: number): number {
  if (n === 0) return NaN;
  if (radicand < 0) {
    if (!Number.isInteger(n) || n % 2 === 0) return NaN;
    return -Math.pow(-radicand, 1 / n);
  }
  return Math.pow(radicand, 1 / n);
}

function applyOp(a: number, b: number, op: Operator): number {
  switch (op) {
    case "+":
      return a + b;
    case "-":
      return a - b;
    case "×":
      return a * b;
    case "÷":
      return b === 0 ? NaN : a / b;
    case "^":
      return a ** b;
    case "yroot":
      return nthRoot(b, a);
  }
}

function applyUnary(value: number, fn: UnaryFn, angleMode: AngleMode): number {
  switch (fn) {
    case "sin":
      return cleanTrig(Math.sin(toRad(value, angleMode)));
    case "cos":
      return cleanTrig(Math.cos(toRad(value, angleMode)));
    case "tan":
      if (angleMode === "DEG" && isTanUndefinedDeg(value)) return NaN;
      if (angleMode === "RAD" && isTanUndefinedRad(value)) return NaN;
      return cleanTrig(Math.tan(toRad(value, angleMode)));
    case "asin":
      if (value < -1 || value > 1) return NaN;
      return fromRad(Math.asin(value), angleMode);
    case "acos":
      if (value < -1 || value > 1) return NaN;
      return fromRad(Math.acos(value), angleMode);
    case "atan":
      return fromRad(Math.atan(value), angleMode);
    case "ln":
      return value <= 0 ? NaN : Math.log(value);
    case "log":
      return value <= 0 ? NaN : Math.log10(value);
    case "exp":
      return Math.exp(value);
    case "exp10":
      return 10 ** value;
    case "sqrt":
      return value < 0 ? NaN : Math.sqrt(value);
    case "cbrt":
      return Math.cbrt(value);
    case "square":
      return value * value;
    case "cube":
      return value ** 3;
    case "reciprocal":
      return value === 0 ? NaN : 1 / value;
    case "factorial":
      return factorial(value);
    case "abs":
      return Math.abs(value);
  }
}

function unaryExpression(fn: UnaryFn, value: string): string {
  const v = formatForView(value);
  switch (fn) {
    case "sin":
      return `sin(${v})`;
    case "cos":
      return `cos(${v})`;
    case "tan":
      return `tan(${v})`;
    case "asin":
      return `sin⁻¹(${v})`;
    case "acos":
      return `cos⁻¹(${v})`;
    case "atan":
      return `tan⁻¹(${v})`;
    case "ln":
      return `ln(${v})`;
    case "log":
      return `log(${v})`;
    case "exp":
      return `e^(${v})`;
    case "exp10":
      return `10^(${v})`;
    case "sqrt":
      return `√(${v})`;
    case "cbrt":
      return `∛(${v})`;
    case "square":
      return `(${v})²`;
    case "cube":
      return `(${v})³`;
    case "reciprocal":
      return `1/(${v})`;
    case "factorial":
      return `${v}!`;
    case "abs":
      return `|${v}|`;
  }
}

function expressionPrefix(state: CalculatorState): string {
  if (state.pendingOp && state.accumulator !== null) {
    return `${formatNumber(state.accumulator)} ${operatorSymbol(state.pendingOp)} `;
  }
  return "";
}

function errorState(state: CalculatorState): CalculatorState {
  return {
    ...initialState,
    angleMode: state.angleMode,
    display: "Error",
    error: true,
    overwrite: true,
  };
}

function withResult(
  state: CalculatorState,
  result: number,
  expression: string,
  pendingOp: Operator | null,
): CalculatorState {
  if (!Number.isFinite(result)) {
    return errorState(state);
  }

  return {
    ...state,
    display: formatNumber(result),
    expression,
    accumulator: result,
    pendingOp,
    overwrite: true,
    waitingForOperand: pendingOp !== null,
    error: false,
  };
}

function replaceCurrent(
  state: CalculatorState,
  value: number,
  expression: string,
): CalculatorState {
  if (!Number.isFinite(value)) {
    return errorState(state);
  }

  return {
    ...state,
    display: formatNumber(value),
    expression,
    overwrite: true,
    waitingForOperand: false,
    error: false,
  };
}

export function isAllClear(state: CalculatorState): boolean {
  return (
    state.display === "0" &&
    state.accumulator === null &&
    state.pendingOp === null &&
    !state.error
  );
}

export function calculatorReducer(
  state: CalculatorState,
  action: CalculatorAction,
): CalculatorState {
  switch (action.type) {
    case "DIGIT": {
      if (state.error) {
        return calculatorReducer(
          { ...initialState, angleMode: state.angleMode },
          action,
        );
      }

      if (state.overwrite) {
        const startingFresh = state.pendingOp === null;
        return {
          ...state,
          display: action.digit,
          overwrite: false,
          waitingForOperand: false,
          expression: startingFresh ? "" : state.expression,
          accumulator: startingFresh ? null : state.accumulator,
        };
      }

      if (/e/i.test(state.display)) {
        if (exponentDigitCount(state.display) >= MAX_EXPONENT_DIGITS) return state;
        if (/e-?$/i.test(state.display) || /e-?\d+$/i.test(state.display)) {
          return { ...state, display: `${state.display}${action.digit}` };
        }
        return state;
      }

      if (state.display === "0") {
        return { ...state, display: action.digit };
      }

      if (state.display === "-0") {
        return { ...state, display: `-${action.digit}` };
      }

      if (digitCount(state.display) >= MAX_DIGITS) return state;

      return { ...state, display: `${state.display}${action.digit}` };
    }

    case "DECIMAL": {
      if (state.error) {
        return {
          ...initialState,
          angleMode: state.angleMode,
          display: "0.",
          overwrite: false,
          waitingForOperand: false,
        };
      }

      if (state.overwrite) {
        const startingFresh = state.pendingOp === null;
        return {
          ...state,
          display: "0.",
          overwrite: false,
          waitingForOperand: false,
          expression: startingFresh ? "" : state.expression,
          accumulator: startingFresh ? null : state.accumulator,
        };
      }

      if (/e/i.test(state.display) || state.display.includes(".")) return state;

      return { ...state, display: `${state.display}.` };
    }

    case "OPERATOR": {
      if (state.error) return state;

      const current = parseDisplay(state.display);

      if (state.waitingForOperand && state.pendingOp && state.accumulator !== null) {
        return {
          ...state,
          pendingOp: action.operator,
          expression: `${formatNumber(state.accumulator)} ${operatorSymbol(action.operator)}`,
        };
      }

      if (state.accumulator !== null && state.pendingOp && !state.waitingForOperand) {
        const result = applyOp(state.accumulator, current, state.pendingOp);
        return withResult(
          state,
          result,
          `${formatNumber(result)} ${operatorSymbol(action.operator)}`,
          action.operator,
        );
      }

      return {
        ...state,
        accumulator: current,
        pendingOp: action.operator,
        overwrite: true,
        waitingForOperand: true,
        expression: `${formatNumber(current)} ${operatorSymbol(action.operator)}`,
      };
    }

    case "EQUALS": {
      if (state.error || state.pendingOp === null || state.accumulator === null) {
        return state;
      }

      const current = parseDisplay(state.display);
      const result = applyOp(state.accumulator, current, state.pendingOp);

      return withResult(
        state,
        result,
        `${formatNumber(state.accumulator)} ${operatorSymbol(state.pendingOp)} ${formatForView(state.display)} =`,
        null,
      );
    }

    case "CLEAR": {
      const { angleMode } = state;

      if (isAllClear(state) || state.error) {
        return { ...initialState, angleMode };
      }

      if (state.display !== "0" && !state.overwrite) {
        return {
          ...state,
          display: "0",
          overwrite: true,
          waitingForOperand: true,
          second: false,
        };
      }

      return { ...initialState, angleMode };
    }

    case "BACKSPACE": {
      if (state.error) {
        return { ...initialState, angleMode: state.angleMode };
      }
      if (state.overwrite) return state;

      const next = state.display.slice(0, -1);

      if (next === "" || next === "-") {
        return { ...state, display: "0", overwrite: true };
      }

      return { ...state, display: next };
    }

    case "PERCENT": {
      if (state.error) return state;

      const current = parseDisplay(state.display);
      let next = current / 100;

      if (state.pendingOp && state.accumulator !== null) {
        if (state.pendingOp === "+" || state.pendingOp === "-") {
          next = (state.accumulator * current) / 100;
        }
      }

      return replaceCurrent(
        state,
        next,
        `${expressionPrefix(state)}${formatForView(state.display)}%`,
      );
    }

    case "SIGN": {
      if (state.error) return state;

      if (state.waitingForOperand) {
        return {
          ...state,
          display: "-0",
          overwrite: false,
          waitingForOperand: false,
        };
      }

      const eIndex = state.display.search(/e/i);
      if (eIndex >= 0) {
        const mantissa = state.display.slice(0, eIndex + 1);
        const exp = state.display.slice(eIndex + 1);
        const nextExp = exp.startsWith("-") ? exp.slice(1) : `-${exp}`;
        return { ...state, display: `${mantissa}${nextExp}`, overwrite: false };
      }

      if (state.display === "0" || state.display === "0.") {
        return {
          ...state,
          display: state.display.replace("0", "-0"),
          overwrite: false,
        };
      }

      if (state.display.startsWith("-")) {
        return { ...state, display: state.display.slice(1) };
      }

      return { ...state, display: `-${state.display}` };
    }

    case "UNARY": {
      if (state.error) return state;

      const current = parseDisplay(state.display);
      const result = applyUnary(current, action.fn, state.angleMode);

      return replaceCurrent(
        state,
        result,
        `${expressionPrefix(state)}${unaryExpression(action.fn, state.display)}`,
      );
    }

    case "CONSTANT": {
      if (state.error) {
        return {
          ...initialState,
          angleMode: state.angleMode,
          display: formatNumber(action.value),
          expression: action.label,
          overwrite: true,
        };
      }

      const startingFresh = state.overwrite && state.pendingOp === null;

      return {
        ...state,
        display: formatNumber(action.value),
        expression: startingFresh
          ? action.label
          : `${expressionPrefix(state)}${action.label}`,
        overwrite: true,
        waitingForOperand: false,
        error: false,
        accumulator: startingFresh ? null : state.accumulator,
      };
    }

    case "EXP": {
      if (state.error) {
        return {
          ...initialState,
          angleMode: state.angleMode,
          display: "1e",
          overwrite: false,
          waitingForOperand: false,
        };
      }

      if (state.overwrite) {
        const startingFresh = state.pendingOp === null;
        return {
          ...state,
          display: "1e",
          overwrite: false,
          waitingForOperand: false,
          expression: startingFresh ? "" : state.expression,
          accumulator: startingFresh ? null : state.accumulator,
        };
      }

      if (/e/i.test(state.display)) return state;

      return { ...state, display: `${state.display}e` };
    }

    case "TOGGLE_SECOND":
      return { ...state, second: !state.second };

    case "TOGGLE_ANGLE":
      return { ...state, angleMode: state.angleMode === "DEG" ? "RAD" : "DEG" };

    default:
      return state;
  }
}
