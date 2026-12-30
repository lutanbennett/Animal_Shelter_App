# no-undef for .mjs uses the globals eslint-config-next already declares

`#undef t1`. `no-undef` is on for `worker/`, `logo-worker/` and `scripts/` `.mjs` files.

**Globals are inherited, not listed again.** `eslint-config-next` already declares the Node and browser globals for
`.mjs`. The `globals` package is only a transitive dependency here, so importing it would have meant adding a package.

**Cost:** the set is the same for scripts and Workers, so a script reading a browser name such as `status` or `name`
without declaring it still passes (browser names are needed for the Playwright callbacks). A Worker-only global
(`HTMLRewriter`, `WebSocketPair`) would be reported; declare it on that block when one is first used.
