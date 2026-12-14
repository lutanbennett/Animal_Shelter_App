// Stands in for .open-next/worker.js so `node --test` can load worker/index.mjs. Test-only.
export class DOQueueHandler {}
export class DOShardedTagCache {}
export class BucketCachePurge {}
export default { fetch: async () => new Response("{}", { status: 200 }) };
