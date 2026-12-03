// Local run against the real sites with an in-memory KV: node test.mjs
import { run } from "./src/index.js";
const kv = new Map();
const env = { LINEUPS: { get: async (k, t) => kv.has(k) ? (t === "json" ? JSON.parse(kv.get(k)) : kv.get(k)) : null, put: async (k, v) => kv.set(k, v) } };
console.log(await run(env));
console.log(JSON.stringify(JSON.parse(kv.get("state")).sources, null, 1));
console.log(kv.get("lineups").slice(0, 1500));
