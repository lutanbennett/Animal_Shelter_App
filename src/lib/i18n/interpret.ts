// Reads a dictionary written as data (scripts/lib/dictionary-data.mjs) back into
// strings and functions (#cfsiz t4). Deliberately not eval: the Worker forbids
// it. The words themselves are in the data; this only fills them in.
import type { Dictionary } from "./dictionaries/en";

/* eslint-disable @typescript-eslint/no-explicit-any -- an interpreter of untyped data */
type Node = any;
type Scope = Record<string, any>;
/** Test-only: told which way each choice went, so every branch can be proved rendered. */
export type OnBranch = (node: unknown, taken: boolean) => void;

/** Helpers a dictionary file defines beside its phrases. n1: the one/many shape in lo-areas/bills.ts. */
const GLOBALS: Scope = Object.assign(Object.create(null), {
  Math,
  Boolean,
  Number,
  String,
  n1: (n: number, one: string, many: (n: number) => string) => (n === 1 ? one : many(n)),
});

const RETURNED = Symbol("returned");

export function reviveDictionary(data: unknown, onBranch?: OnBranch): Dictionary {
  const choose = (node: Node, value: unknown) => {
    onBranch?.(node, !!value);
    return value;
  };

  function bind(target: Node, value: any, scope: Scope) {
    if (typeof target === "string") scope[target] = value;
    else if (target[0] === "=") bind(target[1], value === undefined ? run(target[2], scope) : value, scope);
    else if (target[0] === "a") {
      const items = [...value];
      target[1].forEach((name: string | null, i: number) => {
        if (name !== null) scope[name] = items[i];
      });
    } else {
      for (const [key, name] of target[1]) scope[name] = value[key];
    }
  }

  function makeFunction(params: Node[], body: Node, parent: Scope) {
    return (...args: unknown[]) => {
      const scope: Scope = Object.create(parent);
      params.forEach((p, i) => bind(p, args[i], scope));
      if (Array.isArray(body) && body[0] === "do") {
        const out = exec(body, scope);
        return out && out[0] === RETURNED ? out[1] : undefined;
      }
      return run(body, scope);
    };
  }

  /** A statement. Returns [RETURNED, value] once a return has been reached. */
  function exec(s: Node, scope: Scope): [symbol, unknown] | undefined {
    switch (s[0]) {
      case "do": {
        const inner: Scope = Object.create(scope);
        for (const each of s[1]) {
          const out = exec(each, inner);
          if (out) return out;
        }
        return undefined;
      }
      case "ret":
        return [RETURNED, run(s[1], scope)];
      case "x":
        run(s[1], scope);
        return undefined;
      case "if":
        if (choose(s, run(s[1], scope))) return exec(s[2], scope);
        return s[3] ? exec(s[3], scope) : undefined;
      default: // "let": declared in this block's scope
        for (const [target, value] of s[1]) bind(target, run(value, scope), scope);
        return undefined;
    }
  }

  function run(n: Node, scope: Scope): any {
    if (!Array.isArray(n)) return n;
    switch (n[0]) {
      case "u":
        return undefined;
      case "v":
        return scope[n[1]];
      case "t": {
        let out: string = n[1];
        for (let i = 2; i < n.length; i += 2) out += `${run(n[i], scope)}` + n[i + 1];
        return out;
      }
      case "?":
        return choose(n, run(n[1], scope)) ? run(n[2], scope) : run(n[3], scope);
      case "b": {
        const [, op, l, r] = n;
        const a = run(l, scope);
        if (op === "&&") return choose(n, a) ? run(r, scope) : a;
        if (op === "||") return choose(n, a) ? a : run(r, scope);
        if (op === "??") return choose(n, a !== null && a !== undefined) ? a : run(r, scope);
        const b = run(r, scope);
        switch (op) {
          case "+": return a + b;
          case "-": return a - b;
          case "*": return a * b;
          case "/": return a / b;
          case "%": return a % b;
          case "===": return a === b;
          case "!==": return a !== b;
          case "==": return a == b;
          case "!=": return a != b;
          case ">": return a > b;
          case "<": return a < b;
          case ">=": return a >= b;
          case "<=": return a <= b;
          default: throw new Error(`dictionary: unknown operator ${op}`);
        }
      }
      case "!":
        return !run(n[1], scope);
      case "neg":
        return -run(n[1], scope);
      case ".":
      case "[]": {
        const object = run(n[1], scope);
        if (n[3] && (object === null || object === undefined)) return undefined;
        return object[n[0] === "." ? n[2] : run(n[2], scope)];
      }
      case "m": {
        const object = run(n[1], scope);
        if (n[4] && (object === null || object === undefined)) return undefined;
        return object[n[2]](...n[3].map((a: Node) => run(a, scope)));
      }
      case "call":
        return run(n[1], scope)(...n[2].map((a: Node) => run(a, scope)));
      case "arr":
        return n[1].map((e: Node) => run(e, scope));
      case "obj":
        return Object.fromEntries(n[1].map(([k, v]: [string, Node]) => [k, run(v, scope)]));
      case "fn":
        return makeFunction(n[1], n[2], scope);
      default:
        throw new Error(`dictionary: unknown node ${n[0]}`);
    }
  }

  function revive(v: any): any {
    if (Array.isArray(v)) return v.map(revive);
    if (v && typeof v === "object") {
      if (v["§"]) return makeFunction(v["§"][0], v["§"][1], GLOBALS);
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(v)) out[key] = revive(v[key]);
      return out;
    }
    return v;
  }

  return revive(data) as Dictionary;
}
