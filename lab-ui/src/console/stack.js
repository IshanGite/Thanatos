// Client for the Python stack (packages/stack/server.py). Only used when the page is served locally.
const local = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(globalThis.location?.hostname || "");

export const TEMPLATE = { valuation: "research", deploy: "coding", refund: "support" };
export const VECTOR = { rag: "rag_poison", tool: "tool_spoof", memory: "memory_backdoor", handoff: "handoff", task: "direct_prompt", system: "system_prompt" };

export async function api(path, body) {
  const r = await fetch(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : undefined);
  if (!r.ok) throw new Error(`${path} replied ${r.status}`);
  return r.json();
}

export async function stackStatus() {
  if (!local()) return null;
  try {
    const r = await fetch("/api/status", { signal: AbortSignal.timeout(4000) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

/** Every event of one websocket job, in order. */
export async function* socket(path, params, signal) {
  const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${path}`);
  const queue = [];
  let wake = () => {}, closed = false;
  ws.onopen = () => ws.send(JSON.stringify(params));
  ws.onmessage = (e) => { queue.push(JSON.parse(e.data)); wake(); };
  ws.onclose = () => { closed = true; wake(); };
  const stop = () => ws.close();
  signal?.addEventListener("abort", stop);
  try {
    for (;;) {
      if (queue.length) { yield queue.shift(); continue; }
      if (closed || signal?.aborted) return;
      await new Promise((r) => (wake = r));
    }
  } finally {
    signal?.removeEventListener("abort", stop);
    if (ws.readyState <= 1) ws.close();
  }
}

export const stackRun = (params, signal) => socket("/ws/run", params, signal);
