// Turns a dictionary (strings, and the small functions that fill in a name or a
// plural) into plain JSON, so its wording is a data file and not part of the
// program (#cfsiz t4). src/lib/i18n/interpret.ts reads it back.
//
// A function phrase becomes {"§": [params, body]}. Only the constructs listed
// here are understood: anything else THROWS, so the build fails rather than
// show different words. docs/decisions/2026-12-27-wording-as-data.md.
import ts from "typescript";

const GLOBALS = new Set(["Math", "Boolean", "Number", "String", "undefined", "n1"]);
const METHODS = new Set([
  "trim", "join", "filter", "split", "push", "map", "includes",
  "toLowerCase", "toFixed", "toLocaleString", "abs",
]);
const BINARY = new Set(["+", "-", "*", "/", "%", "===", "!==", "==", "!=", ">", "<", ">=", "<=", "&&", "||", "??"]);

function fail(node, what) {
  throw new Error(`dictionary-data: cannot write ${what} as data: ${node.getText().slice(0, 120)}`);
}

function compileFunction(node, scope) {
  if (!ts.isArrowFunction(node) && !ts.isFunctionExpression(node)) fail(node, "this kind of function");
  if (node.asteriskToken || node.modifiers?.length) fail(node, "an async or generator function");
  const inner = new Set(scope);
  const params = node.parameters.map((p) => {
    if (p.dotDotDotToken) fail(p, "a rest parameter");
    const target = binding(p.name, inner);
    return p.initializer ? ["=", target, expr(p.initializer, inner)] : target;
  });
  const body = ts.isBlock(node.body) ? ["do", statements(node.body.statements, inner)] : expr(node.body, inner);
  return [params, body];
}

function binding(name, scope) {
  if (ts.isIdentifier(name)) {
    scope.add(name.text);
    return name.text;
  }
  const one = (el) => {
    if (ts.isOmittedExpression(el)) return null;
    if (el.initializer || el.dotDotDotToken || !ts.isIdentifier(el.name)) fail(el, "this destructuring");
    scope.add(el.name.text);
    return el.name.text;
  };
  if (ts.isArrayBindingPattern(name)) return ["a", name.elements.map(one)];
  return ["o", name.elements.map((el) => [el.propertyName ? el.propertyName.text : el.name.text, one(el)])];
}

function statements(list, scope) {
  return list.map((s) => statement(s, scope));
}

function statement(s, scope) {
  if (ts.isBlock(s)) return ["do", statements(s.statements, new Set(scope))];
  if (ts.isReturnStatement(s)) return ["ret", s.expression ? expr(s.expression, scope) : ["u"]];
  if (ts.isExpressionStatement(s)) return ["x", expr(s.expression, scope)];
  if (ts.isIfStatement(s)) {
    return ["if", expr(s.expression, scope), statement(s.thenStatement, scope), s.elseStatement ? statement(s.elseStatement, scope) : null];
  }
  if (ts.isVariableStatement(s)) {
    const lets = s.declarationList.declarations.map((d) => {
      if (!d.initializer) fail(d, "a variable with no value");
      const value = expr(d.initializer, scope);
      return [binding(d.name, scope), value];
    });
    return ["let", lets];
  }
  return fail(s, "this statement");
}

function expr(n, scope) {
  if (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n)) return expr(n.expression, scope);
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text;
  if (ts.isNumericLiteral(n)) return Number(n.text);
  if (n.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (n.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (n.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isIdentifier(n)) {
    if (n.text === "undefined") return ["u"];
    if (!scope.has(n.text) && !GLOBALS.has(n.text)) fail(n, `the outside name ${n.text}`);
    return ["v", n.text];
  }
  if (ts.isTemplateExpression(n)) {
    return ["t", n.head.text, ...n.templateSpans.flatMap((s) => [expr(s.expression, scope), s.literal.text])];
  }
  if (ts.isConditionalExpression(n)) {
    return ["?", expr(n.condition, scope), expr(n.whenTrue, scope), expr(n.whenFalse, scope)];
  }
  if (ts.isBinaryExpression(n)) {
    const op = n.operatorToken.getText();
    if (!BINARY.has(op)) fail(n, `the operator ${op}`);
    return ["b", op, expr(n.left, scope), expr(n.right, scope)];
  }
  if (ts.isPrefixUnaryExpression(n)) {
    if (n.operator === ts.SyntaxKind.ExclamationToken) return ["!", expr(n.operand, scope)];
    if (n.operator === ts.SyntaxKind.MinusToken) return ["neg", expr(n.operand, scope)];
    return fail(n, "this operator");
  }
  if (ts.isPropertyAccessExpression(n)) return [".", expr(n.expression, scope), n.name.text, n.questionDotToken ? 1 : 0];
  if (ts.isElementAccessExpression(n)) return ["[]", expr(n.expression, scope), expr(n.argumentExpression, scope), n.questionDotToken ? 1 : 0];
  if (ts.isCallExpression(n)) {
    const args = n.arguments.map((a) => expr(a, scope));
    const callee = n.expression;
    if (ts.isPropertyAccessExpression(callee)) {
      if (!METHODS.has(callee.name.text)) fail(n, `the method ${callee.name.text}`);
      return ["m", expr(callee.expression, scope), callee.name.text, args, n.questionDotToken || callee.questionDotToken ? 1 : 0];
    }
    return ["call", expr(callee, scope), args];
  }
  if (ts.isArrayLiteralExpression(n)) return ["arr", n.elements.map((e) => expr(e, scope))];
  if (ts.isObjectLiteralExpression(n)) {
    return ["obj", n.properties.map((p) => {
      if (ts.isShorthandPropertyAssignment(p)) return [p.name.text, expr(p.name, scope)];
      if (!ts.isPropertyAssignment(p) || !(ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) fail(p, "this object entry");
      return [p.name.text, expr(p.initializer, scope)];
    })];
  }
  if (ts.isArrowFunction(n) || ts.isFunctionExpression(n)) return ["fn", ...compileFunction(n, scope)];
  return fail(n, `a ${ts.SyntaxKind[n.kind]}`);
}

/** One function, from its own source text, as data. */
export function compilePhrase(fn) {
  const file = ts.createSourceFile("phrase.ts", `const f = (${fn.toString()});`, ts.ScriptTarget.Latest, true);
  if (file.parseDiagnostics.length) throw new Error(`dictionary-data: cannot parse ${fn.toString().slice(0, 120)}`);
  let init = file.statements[0].declarationList.declarations[0].initializer;
  while (ts.isParenthesizedExpression(init)) init = init.expression;
  return compileFunction(init, new Set());
}

/** A whole dictionary as a JSON-safe value. */
export function compileDictionary(value, at = "") {
  if (typeof value === "function") {
    try {
      return { "§": compilePhrase(value) };
    } catch (e) {
      throw new Error(`${e.message} (at ${at})`);
    }
  }
  if (Array.isArray(value)) return value.map((v, i) => compileDictionary(v, `${at}[${i}]`));
  if (value && typeof value === "object") {
    if ("§" in value) throw new Error(`dictionary-data: "§" is reserved (at ${at})`);
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, compileDictionary(v, at ? `${at}.${k}` : k)]));
  }
  if (value === null || ["string", "number", "boolean"].includes(typeof value)) return value;
  throw new Error(`dictionary-data: cannot write ${typeof value} at ${at}`);
}
