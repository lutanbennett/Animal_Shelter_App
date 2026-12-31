// #crshd t6 (CR-07): a raw `error.message` must not reach a person. It names tables, columns and
// constraints. Use dbErrorText() / databaseFailure() / dbRefusal() (src/lib/db-error-text.ts).
const ERRORISH = /(^e$|^err$|error$|^[a-z]{1,2}Err$|Err$|^failed$)/i;
const SINK_KEY = /error|message|detail|note|text/i;
const SINK_CALL = /^(refuse|failed|setError|explain|friendlyDbError|withNotice|push)$/;

function lastName(node) {
  if (!node) return "";
  if (node.type === "ChainExpression" || node.type === "TSNonNullExpression" || node.type === "TSAsExpression") return lastName(node.expression);
  if (node.type === "Identifier") return node.name;
  if (node.type === "MemberExpression") return node.property.name ?? "";
  return "";
}

function reachesPerson(node) {
  let child = node;
  for (let p = node.parent; p; child = p, p = p.parent) {
    switch (p.type) {
      case "ChainExpression":
      case "TSNonNullExpression":
      case "TSAsExpression":
      case "TemplateLiteral":
      case "AwaitExpression":
      case "ArrayExpression":
      case "LogicalExpression":
        continue;
      case "BinaryExpression":
        if (p.operator === "+") continue;
        return false;
      case "ConditionalExpression":
        if (p.test === child) return false;
        continue;
      case "MemberExpression":
        // .slice(), .trim(), .filter(Boolean) still carry the text; .includes() is a question about it.
        if (p.object === child && ["slice", "trim", "filter", "join"].includes(p.property.name)) continue;
        return false;
      case "NewExpression":
        return lastName(p.callee) === "Response";
      case "CallExpression": {
        if (p.callee === child) continue;
        return SINK_CALL.test(lastName(p.callee));
      }
      case "Property":
        return p.value === child && SINK_KEY.test(p.key.name ?? p.key.value ?? "");
      case "VariableDeclarator":
        // `let message = error.message` is built to be shown; a `const message` is usually only matched against.
        return /error/i.test(p.id.name ?? "") || (p.parent.kind === "let" && SINK_KEY.test(p.id.name ?? ""));
      case "AssignmentExpression":
        return /error/i.test(lastName(p.left));
      case "ReturnStatement":
      case "JSXExpressionContainer":
        return true;
      default:
        return false;
    }
  }
  return false;
}

const rule = {
  meta: {
    type: "problem",
    messages: {
      raw: "Raw error.message reaches a person. Use dbErrorText() from @/lib/db-error-text (or databaseFailure()/dbRefusal()).",
    },
    schema: [],
  },
  create(context) {
    return {
      MemberExpression(node) {
        if (node.property.name !== "message") return;
        const object = lastName(node.object);
        if (!ERRORISH.test(object)) return;
        if (reachesPerson(node)) context.report({ node, messageId: "raw" });
      },
    };
  },
};

export default rule;
