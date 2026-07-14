/**
 * calculatorEngine.js
 *
 * A self-contained arithmetic engine built around a plain-text expression
 * string (e.g. "12+sin(30)*2"). It never uses eval()/Function() - instead it
 * runs a small tokenizer, a shunting-yard parser (infix -> RPN), and an RPN
 * evaluator. This gives correct operator precedence, parentheses, and
 * scientific functions "for free" while staying safe and easy to extend:
 * adding a new function or operator only touches a couple of switch cases.
 */

import { numberToLiteral } from './utils.js';

/** Thrown for any user-facing calculation problem (bad input, div/0, etc). */
export class CalculatorError extends Error {}

const PRECEDENCE = { '+': 1, '-': 1, '*': 2, '/': 2, neg: 3, '^': 4 };
const RIGHT_ASSOCIATIVE = new Set(['^', 'neg']);
const FUNCTION_NAMES = ['sqrt', 'sin', 'cos', 'tan', 'log', 'ln'];

// ---------------------------------------------------------------------------
// Tokenizer
// ---------------------------------------------------------------------------

function tokenize(expr) {
  const tokens = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    if (/[\d.]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[\d.]/.test(expr[j])) j++;
      const raw = expr.slice(i, j);
      if ((raw.match(/\./g) || []).length > 1) throw new CalculatorError('Invalid number');
      tokens.push({ type: 'number', value: parseFloat(raw) });
      i = j;
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[a-zA-Z]/.test(expr[j])) j++;
      const name = expr.slice(i, j);
      if (!FUNCTION_NAMES.includes(name)) throw new CalculatorError(`Unknown function: ${name}`);
      tokens.push({ type: 'function', value: name });
      i = j;
      continue;
    }

    if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'operator', value: ch });
      i++;
      continue;
    }

    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }

    throw new CalculatorError(`Unexpected character: ${ch}`);
  }

  return tokens;
}

// ---------------------------------------------------------------------------
// Shunting-yard: infix tokens -> Reverse Polish Notation
// ---------------------------------------------------------------------------

function toRPN(tokens) {
  const output = [];
  const stack = [];
  let prev = null;

  const isUnaryPosition = () =>
    prev === null || prev.type === 'operator' || (prev.type === 'paren' && prev.value === '(');

  for (const token of tokens) {
    if (token.type === 'number') {
      output.push(token);
    } else if (token.type === 'function') {
      stack.push(token);
    } else if (token.type === 'operator') {
      if (isUnaryPosition()) {
        if (token.value === '-') {
          // Unary minus binds only to the next operand; push it directly and
          // let later comparisons pop it at the correct point (see module doc).
          stack.push({ type: 'operator', value: 'neg', arity: 1 });
          prev = token;
          continue;
        }
        if (token.value === '+') {
          // Unary plus is a no-op.
          prev = token;
          continue;
        }
        throw new CalculatorError('Invalid expression');
      }

      const prec = PRECEDENCE[token.value];
      const rightAssoc = RIGHT_ASSOCIATIVE.has(token.value);
      while (stack.length) {
        const top = stack[stack.length - 1];
        if (top.type === 'paren') break;
        const topPrec = PRECEDENCE[top.value];
        if (topPrec > prec || (topPrec === prec && !rightAssoc)) {
          output.push(stack.pop());
        } else break;
      }
      stack.push({ type: 'operator', value: token.value, arity: 2 });
    } else if (token.type === 'paren' && token.value === '(') {
      stack.push(token);
    } else if (token.type === 'paren' && token.value === ')') {
      while (stack.length && !(stack[stack.length - 1].type === 'paren')) {
        output.push(stack.pop());
      }
      if (!stack.length) throw new CalculatorError('Mismatched parentheses');
      stack.pop(); // discard '('
      if (stack.length && stack[stack.length - 1].type === 'function') {
        output.push(stack.pop());
      }
    }
    prev = token;
  }

  while (stack.length) {
    const top = stack.pop();
    if (top.type === 'paren') throw new CalculatorError('Mismatched parentheses');
    output.push(top);
  }

  return output;
}

// ---------------------------------------------------------------------------
// RPN evaluator
// ---------------------------------------------------------------------------

function evaluateRPN(rpn) {
  const stack = [];
  const toRadians = (deg) => (deg * Math.PI) / 180;

  for (const token of rpn) {
    if (token.type === 'number') {
      stack.push(token.value);
      continue;
    }

    if (token.type === 'function') {
      const a = stack.pop();
      if (a === undefined) throw new CalculatorError('Invalid expression');
      let result;
      switch (token.value) {
        case 'sin': result = Math.sin(toRadians(a)); break;
        case 'cos': result = Math.cos(toRadians(a)); break;
        case 'tan': result = Math.tan(toRadians(a)); break;
        case 'sqrt':
          if (a < 0) throw new CalculatorError('Invalid input');
          result = Math.sqrt(a);
          break;
        case 'log':
          if (a <= 0) throw new CalculatorError('Invalid input');
          result = Math.log10(a);
          break;
        case 'ln':
          if (a <= 0) throw new CalculatorError('Invalid input');
          result = Math.log(a);
          break;
        default:
          throw new CalculatorError('Unknown function');
      }
      stack.push(result);
      continue;
    }

    // operator
    if (token.arity === 1) {
      const a = stack.pop();
      if (a === undefined) throw new CalculatorError('Invalid expression');
      stack.push(-a);
      continue;
    }

    const b = stack.pop();
    const a = stack.pop();
    if (a === undefined || b === undefined) throw new CalculatorError('Invalid expression');

    let result;
    switch (token.value) {
      case '+': result = a + b; break;
      case '-': result = a - b; break;
      case '*': result = a * b; break;
      case '/':
        if (b === 0) throw new CalculatorError('Cannot divide by zero');
        result = a / b;
        break;
      case '^': result = Math.pow(a, b); break;
      default: throw new CalculatorError('Invalid operator');
    }

    if (!isFinite(result)) throw new CalculatorError('Result is too large');
    stack.push(result);
  }

  if (stack.length !== 1) throw new CalculatorError('Invalid expression');
  return stack[0];
}

function autoCloseParens(expr) {
  let depth = 0;
  for (const ch of expr) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
  }
  return depth > 0 ? expr + ')'.repeat(depth) : expr;
}

function stripTrailingOperators(expr) {
  let end = expr.length;
  while (end > 0 && '+-*/^'.includes(expr[end - 1])) end--;
  return expr.slice(0, end);
}

/** Normalizes an in-progress expression into one that's safe to evaluate. */
export function prepareExpression(expr) {
  return autoCloseParens(stripTrailingOperators(expr));
}

/** Evaluate a full expression string. Throws CalculatorError on failure. */
export function evaluateExpression(expr) {
  const prepared = prepareExpression(expr);
  if (!prepared) return 0;
  return evaluateRPN(toRPN(tokenize(prepared)));
}

// ---------------------------------------------------------------------------
// Text-editing helpers (operate on the raw expression string as the user types)
// ---------------------------------------------------------------------------

/** Finds the [start, end) span of the operand currently being typed/edited. */
function findTrailingOperandSpan(expr) {
  if (!expr) return null;
  const len = expr.length;

  if (expr[len - 1] === ')') {
    let depth = 0;
    for (let i = len - 1; i >= 0; i--) {
      if (expr[i] === ')') depth++;
      else if (expr[i] === '(') {
        depth--;
        if (depth === 0) {
          let start = i;
          let j = i - 1;
          while (j >= 0 && /[a-zA-Z]/.test(expr[j])) j--;
          if (j + 1 < i) start = j + 1; // include a leading function name
          return { start, end: len };
        }
      }
    }
    return null; // unbalanced parens
  }

  const match = expr.match(/(\d+\.?\d*)$/);
  if (!match) return null;
  return { start: len - match[0].length, end: len };
}

function wrapTrailingOperand(expr, wrap) {
  const span = findTrailingOperandSpan(expr);
  if (!span) return expr;
  const operand = expr.slice(span.start, span.end);
  return expr.slice(0, span.start) + wrap(operand) + expr.slice(span.end);
}

function appendDigit(expr, digit) {
  if (/(?:^|[-+*/^(])0$/.test(expr) && digit !== '0') {
    return expr.slice(0, -1) + digit;
  }
  return expr + digit;
}

function appendDecimal(expr) {
  const span = findTrailingOperandSpan(expr);
  if (!span) return `${expr}0.`;
  const operand = expr.slice(span.start, span.end);
  if (operand.includes('.') || operand.endsWith(')')) return expr;
  return `${expr}.`;
}

function appendOperator(expr, op) {
  if (!expr) return op === '-' ? '-' : expr;

  const last = expr[expr.length - 1];
  if (last === '(') return op === '-' ? expr + '-' : expr;

  if ('+-*/^'.includes(last)) {
    const secondLast = expr[expr.length - 2];
    const lastIsUnaryMinus = last === '-' && (expr.length === 1 || '+-*/^('.includes(secondLast));
    if (op === '-' && !lastIsUnaryMinus) return expr + op; // start a signed operand
    return expr.slice(0, -1) + op; // replace the trailing operator
  }

  return expr + op;
}

function appendFunction(expr, name) {
  const span = findTrailingOperandSpan(expr);
  if (!span) return `${expr}${name}(`;
  const operand = expr.slice(span.start, span.end);
  return expr.slice(0, span.start) + `${name}(${operand})` + expr.slice(span.end);
}

function toggleSign(expr) {
  const span = findTrailingOperandSpan(expr);
  if (!span) return expr;
  const { start } = span;

  if (start > 0 && expr[start - 1] === '-') {
    const before = expr[start - 2];
    const isUnary = start - 1 === 0 || (before && '+-*/^('.includes(before));
    if (isUnary) return expr.slice(0, start - 1) + expr.slice(start);
  }
  return expr.slice(0, start) + '-' + expr.slice(start);
}

function clearTrailingEntry(expr) {
  const span = findTrailingOperandSpan(expr);
  if (!span) return stripTrailingOperators(expr);
  return span.start === 0 ? '' : expr.slice(0, span.start);
}

// ---------------------------------------------------------------------------
// Stateful model used by the UI
// ---------------------------------------------------------------------------

export class ExpressionCalculator {
  constructor() {
    this.reset();
  }

  reset() {
    this.expression = '';
    this.isError = false;
    this.errorMessage = '';
    this.justEvaluated = false;
  }

  /** Prepares state before an edit; `startsFresh` clears after '=' for digits/functions. */
  _prepare(startsFresh) {
    if (this.isError) {
      this.reset();
      return;
    }
    if (this.justEvaluated) {
      if (startsFresh) this.expression = '';
      this.justEvaluated = false;
    }
  }

  inputDigit(digit) {
    this._prepare(true);
    this.expression = appendDigit(this.expression, digit);
  }

  inputDecimal() {
    this._prepare(true);
    this.expression = appendDecimal(this.expression);
  }

  inputOperator(op) {
    this._prepare(false); // chain from the previous result
    this.expression = appendOperator(this.expression, op);
  }

  inputFunction(name) {
    this._prepare(true);
    this.expression = appendFunction(this.expression, name);
  }

  inputSquare() {
    this._prepare(true);
    this.expression = wrapTrailingOperand(this.expression, (o) => `(${o})^2`);
  }

  inputParen(kind) {
    this._prepare(true);
    if (kind === 'open') {
      this.expression += '(';
      return;
    }
    const opens = (this.expression.match(/\(/g) || []).length;
    const closes = (this.expression.match(/\)/g) || []).length;
    if (opens > closes) this.expression += ')';
  }

  inputPercent() {
    this._prepare(true);
    this.expression = wrapTrailingOperand(this.expression, (o) => `(${o}/100)`);
  }

  inputSign() {
    this._prepare(true);
    this.expression = toggleSign(this.expression);
  }

  inputValue(value) {
    this._prepare(true);
    const literal = numberToLiteral(value);
    const span = findTrailingOperandSpan(this.expression);
    if (span) {
      this.expression = this.expression.slice(0, span.start) + literal + this.expression.slice(span.end);
    } else {
      this.expression += literal;
    }
  }

  backspace() {
    if (this.isError) {
      this.reset();
      return;
    }
    this.expression = this.expression.slice(0, -1);
    this.justEvaluated = false;
  }

  clearEntry() {
    if (this.isError) {
      this.reset();
      return;
    }
    this.expression = clearTrailingEntry(this.expression);
  }

  allClear() {
    this.reset();
  }

  /** Attempts a non-throwing live preview of the current expression. */
  preview() {
    if (this.isError || !this.expression) return null;
    try {
      return evaluateExpression(this.expression);
    } catch {
      return null;
    }
  }

  /** Commits the current expression, returning { ok, value, expression } or { ok:false, error }. */
  evaluate() {
    try {
      const exprForHistory = prepareExpression(this.expression);
      const value = evaluateExpression(this.expression);
      this.expression = numberToLiteral(value);
      this.isError = false;
      this.justEvaluated = true;
      return { ok: true, value, expression: exprForHistory };
    } catch (err) {
      this.isError = true;
      this.errorMessage = err instanceof CalculatorError ? err.message : 'Error';
      this.justEvaluated = true;
      return { ok: false, error: this.errorMessage };
    }
  }
}
