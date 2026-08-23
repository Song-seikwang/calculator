"use client";

import { useEffect, useReducer } from "react";
import {
  calculatorReducer,
  formatForView,
  initialState,
  isAllClear,
  type Operator,
  type UnaryFn,
} from "@/lib/calculator";

type KeyVariant = "num" | "fn" | "op" | "eq" | "sci";

function Key({
  label,
  ariaLabel,
  variant,
  active = false,
  compact = false,
  onPress,
}: {
  label: string;
  ariaLabel: string;
  variant: KeyVariant;
  active?: boolean;
  compact?: boolean;
  onPress: () => void;
}) {
  const variants: Record<KeyVariant, string> = {
    num: "bg-slate-800/90 text-white hover:bg-slate-700 active:bg-slate-600",
    fn: "bg-slate-500/90 text-white hover:bg-slate-400 active:bg-slate-300",
    op: "bg-amber-500 text-white hover:bg-amber-400 active:bg-amber-300",
    eq: "bg-indigo-500 text-white hover:bg-indigo-400 active:bg-indigo-300",
    sci: "bg-indigo-950/80 text-indigo-100 hover:bg-indigo-900 active:bg-indigo-800",
  };

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={active || undefined}
      onClick={onPress}
      className={[
        compact
          ? "h-10 sm:h-11 rounded-xl text-[13px] sm:text-sm"
          : "h-14 sm:h-16 rounded-2xl text-xl sm:text-2xl",
        "font-medium select-none",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_16px_rgba(0,0,0,0.25)]",
        "transition-all duration-150 ease-out",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300",
        "active:scale-[0.97]",
        active ? "ring-2 ring-white/80 brightness-110" : "",
        variants[variant],
      ].join(" ")}
    >
      {label}
    </button>
  );
}

export default function Calculator() {
  const [state, dispatch] = useReducer(calculatorReducer, initialState);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }

      const { key } = event;

      if (key >= "0" && key <= "9") {
        event.preventDefault();
        dispatch({ type: "DIGIT", digit: key });
        return;
      }

      const map: Record<string, () => void> = {
        ".": () => dispatch({ type: "DECIMAL" }),
        ",": () => dispatch({ type: "DECIMAL" }),
        "+": () => dispatch({ type: "OPERATOR", operator: "+" }),
        "-": () => dispatch({ type: "OPERATOR", operator: "-" }),
        "*": () => dispatch({ type: "OPERATOR", operator: "×" }),
        x: () => dispatch({ type: "OPERATOR", operator: "×" }),
        X: () => dispatch({ type: "OPERATOR", operator: "×" }),
        "/": () => dispatch({ type: "OPERATOR", operator: "÷" }),
        "^": () => dispatch({ type: "OPERATOR", operator: "^" }),
        "!": () => dispatch({ type: "UNARY", fn: "factorial" }),
        Enter: () => dispatch({ type: "EQUALS" }),
        "=": () => dispatch({ type: "EQUALS" }),
        Escape: () => dispatch({ type: "CLEAR" }),
        Delete: () => dispatch({ type: "CLEAR" }),
        Backspace: () => dispatch({ type: "BACKSPACE" }),
        "%": () => dispatch({ type: "PERCENT" }),
      };

      const handler = map[key];
      if (handler) {
        event.preventDefault();
        handler();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const display = formatForView(state.display);
  const displaySize =
    display.length > 14
      ? "text-3xl sm:text-4xl"
      : display.length > 10
        ? "text-4xl sm:text-5xl"
        : "text-5xl sm:text-6xl";

  const op = (operator: Operator) => () =>
    dispatch({ type: "OPERATOR", operator });

  const unary = (fn: UnaryFn) => () => dispatch({ type: "UNARY", fn });

  const sci = (
    primary: { label: string; aria: string },
    secondary: { label: string; aria: string },
    onPrimary: () => void,
    onSecondary: () => void,
    active = false,
  ) => (
    <Key
      label={state.second ? secondary.label : primary.label}
      ariaLabel={state.second ? secondary.aria : primary.aria}
      variant="sci"
      compact
      active={active}
      onPress={state.second ? onSecondary : onPrimary}
    />
  );

  return (
    <section className="w-full max-w-[26rem]">
      <div className="rounded-[2rem] border border-white/10 bg-slate-950/70 p-4 shadow-2xl backdrop-blur-xl sm:p-6">
        <header className="mb-4 flex items-end justify-between px-1">
          <div>
            <p className="text-xs font-medium tracking-[0.2em] text-slate-400 uppercase">
              Scientific
            </p>
            <h1 className="text-lg font-semibold text-white">과학 계산기</h1>
          </div>
          <p className="text-right text-xs text-slate-500">
            {state.angleMode} · {state.second ? "2nd" : "1st"}
            <span className="mt-0.5 block">키보드 입력 지원</span>
          </p>
        </header>

        <div
          className="mb-4 rounded-3xl bg-black/40 px-5 py-5 shadow-inner sm:py-6"
          aria-live="polite"
          aria-atomic="true"
        >
          <p className="min-h-6 truncate text-right text-sm text-slate-400">
            {state.expression || "\u00A0"}
          </p>
          <p
            className={`mt-1 break-all text-right font-mono font-semibold leading-none tracking-tight text-white ${displaySize}`}
          >
            {display}
          </p>
        </div>

        <div className="mb-3 grid grid-cols-5 gap-2">
          <Key
            label="2nd"
            ariaLabel="2nd 기능"
            variant="sci"
            compact
            active={state.second}
            onPress={() => dispatch({ type: "TOGGLE_SECOND" })}
          />
          <Key
            label={state.angleMode}
            ariaLabel="각도 단위 전환"
            variant="sci"
            compact
            onPress={() => dispatch({ type: "TOGGLE_ANGLE" })}
          />
          {sci(
            { label: "sin", aria: "사인" },
            { label: "sin⁻¹", aria: "역사인" },
            unary("sin"),
            unary("asin"),
          )}
          {sci(
            { label: "cos", aria: "코사인" },
            { label: "cos⁻¹", aria: "역코사인" },
            unary("cos"),
            unary("acos"),
          )}
          {sci(
            { label: "tan", aria: "탄젠트" },
            { label: "tan⁻¹", aria: "역탄젠트" },
            unary("tan"),
            unary("atan"),
          )}

          {sci(
            { label: "xʸ", aria: "거듭제곱" },
            { label: "ʸ√x", aria: "거듭제곱근" },
            op("^"),
            op("yroot"),
            state.pendingOp === "^" || state.pendingOp === "yroot",
          )}
          {sci(
            { label: "log", aria: "상용로그" },
            { label: "10ˣ", aria: "10의 거듭제곱" },
            unary("log"),
            unary("exp10"),
          )}
          {sci(
            { label: "ln", aria: "자연로그" },
            { label: "eˣ", aria: "자연상수 거듭제곱" },
            unary("ln"),
            unary("exp"),
          )}
          {sci(
            { label: "√", aria: "제곱근" },
            { label: "∛", aria: "세제곱근" },
            unary("sqrt"),
            unary("cbrt"),
          )}
          {sci(
            { label: "x²", aria: "제곱" },
            { label: "x³", aria: "세제곱" },
            unary("square"),
            unary("cube"),
          )}

          <Key
            label="π"
            ariaLabel="파이"
            variant="sci"
            compact
            onPress={() => dispatch({ type: "CONSTANT", value: Math.PI, label: "π" })}
          />
          <Key
            label="e"
            ariaLabel="자연상수"
            variant="sci"
            compact
            onPress={() =>
              dispatch({ type: "CONSTANT", value: Math.E, label: "e" })
            }
          />
          {sci(
            { label: "1/x", aria: "역수" },
            { label: "|x|", aria: "절댓값" },
            unary("reciprocal"),
            unary("abs"),
          )}
          <Key
            label="n!"
            ariaLabel="팩토리얼"
            variant="sci"
            compact
            onPress={() => dispatch({ type: "UNARY", fn: "factorial" })}
          />
          <Key
            label="EE"
            ariaLabel="지수 표기"
            variant="sci"
            compact
            onPress={() => dispatch({ type: "EXP" })}
          />
        </div>

        <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
          <Key
            label={isAllClear(state) || state.error ? "AC" : "C"}
            ariaLabel="지우기"
            variant="fn"
            onPress={() => dispatch({ type: "CLEAR" })}
          />
          <Key
            label="±"
            ariaLabel="부호 변경"
            variant="fn"
            onPress={() => dispatch({ type: "SIGN" })}
          />
          <Key
            label="%"
            ariaLabel="퍼센트"
            variant="fn"
            onPress={() => dispatch({ type: "PERCENT" })}
          />
          <Key
            label="÷"
            ariaLabel="나누기"
            variant="op"
            active={state.pendingOp === "÷"}
            onPress={op("÷")}
          />

          <Key label="7" ariaLabel="7" variant="num" onPress={() => dispatch({ type: "DIGIT", digit: "7" })} />
          <Key label="8" ariaLabel="8" variant="num" onPress={() => dispatch({ type: "DIGIT", digit: "8" })} />
          <Key label="9" ariaLabel="9" variant="num" onPress={() => dispatch({ type: "DIGIT", digit: "9" })} />
          <Key
            label="×"
            ariaLabel="곱하기"
            variant="op"
            active={state.pendingOp === "×"}
            onPress={op("×")}
          />

          <Key label="4" ariaLabel="4" variant="num" onPress={() => dispatch({ type: "DIGIT", digit: "4" })} />
          <Key label="5" ariaLabel="5" variant="num" onPress={() => dispatch({ type: "DIGIT", digit: "5" })} />
          <Key label="6" ariaLabel="6" variant="num" onPress={() => dispatch({ type: "DIGIT", digit: "6" })} />
          <Key
            label="−"
            ariaLabel="빼기"
            variant="op"
            active={state.pendingOp === "-"}
            onPress={op("-")}
          />

          <Key label="1" ariaLabel="1" variant="num" onPress={() => dispatch({ type: "DIGIT", digit: "1" })} />
          <Key label="2" ariaLabel="2" variant="num" onPress={() => dispatch({ type: "DIGIT", digit: "2" })} />
          <Key label="3" ariaLabel="3" variant="num" onPress={() => dispatch({ type: "DIGIT", digit: "3" })} />
          <Key
            label="+"
            ariaLabel="더하기"
            variant="op"
            active={state.pendingOp === "+"}
            onPress={op("+")}
          />

          <Key
            label="0"
            ariaLabel="0"
            variant="num"
            onPress={() => dispatch({ type: "DIGIT", digit: "0" })}
          />
          <Key
            label="."
            ariaLabel="소수점"
            variant="num"
            onPress={() => dispatch({ type: "DECIMAL" })}
          />
          <Key
            label="⌫"
            ariaLabel="한 글자 지우기"
            variant="num"
            onPress={() => dispatch({ type: "BACKSPACE" })}
          />
          <Key
            label="="
            ariaLabel="결과"
            variant="eq"
            onPress={() => dispatch({ type: "EQUALS" })}
          />
        </div>
      </div>
    </section>
  );
}
