/**
 * Browser check: pages that run src/vault-pack.js still render, with no uncaught
 * error, when the basis prints file is missing. Serves a built `dist` with every
 * prints.json answering 404 and drives headless Chrome over the DevTools protocol.
 *
 *   node scripts/prints-missing.mjs [distDir]
 *
 * Chrome comes from CHROME_PATH or the usual install names; no npm dependency.
 * `npm run check` runs it after its build; SKIP_BROWSER_CHECK=1 skips it there.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "/positioning-pct/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2" };

export function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  for (const name of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]) {
    const found = spawnSync("which", [name], { encoding: "utf8" }).stdout.trim();
    if (found) return found;
  }
  return "";
}

function serve(dist) {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (!path.startsWith(BASE) || path.endsWith("/prints.json")) {
      res.writeHead(404, { "content-type": "text/plain" }).end("not found");
      return;
    }
    let file = join(dist, path.slice(BASE.length));
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file)) {
      res.writeHead(404, { "content-type": "text/plain" }).end("not found");
      return;
    }
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done(server)));
}

async function devtoolsPort(profile, child) {
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 100; i++) {
    if (existsSync(portFile)) return readFileSync(portFile, "utf8").split("\n")[0];
    if (child.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("Chrome did not open a DevTools port");
}

async function visit(port, url) {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, fail) => ((ws.onopen = ok), (ws.onerror = fail)));
  let id = 0;
  const waiting = new Map();
  const found = { uncaught: [], consoleErrors: [], printsRequests: [] };
  let loaded;
  const loadFired = new Promise((r) => (loaded = r));
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id && waiting.has(msg.id)) waiting.get(msg.id)(msg.result);
    if (msg.method === "Runtime.exceptionThrown") {
      const detail = msg.params.exceptionDetails;
      found.uncaught.push(detail.exception?.description ?? detail.text);
    }
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") found.consoleErrors.push(msg.params.args.map((arg) => arg.description ?? arg.value).join(" "));
    if (msg.method === "Network.requestWillBeSent" && /\/prints\.json(\?|$)/.test(msg.params.request.url)) found.printsRequests.push(msg.params.request.url);
    if (msg.method === "Page.loadEventFired") loaded();
  };
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
  for (const domain of ["Runtime", "Network", "Page"]) await send(`${domain}.enable`);
  await send("Page.navigate", { url });
  await Promise.race([loadFired, new Promise((r) => setTimeout(r, 15000))]);
  const settle = await send("Runtime.evaluate", {
    awaitPromise: true,
    returnByValue: true,
    expression: `new Promise((done) => {
      const start = Date.now();
      const tick = () => {
        const root = document.getElementById("pack") || document.getElementById("trade-ideas");
        const text = root?.innerText ?? "";
        if ((root && root.dataset.ready === "1" && root.children.length && !/Loading/i.test(text)) || Date.now() - start > 10000) {
          setTimeout(() => done({ ready: root?.dataset.ready ?? "", children: root?.children.length ?? 0, failed: /did not load/i.test(text), text: text.slice(0, 200) }), 800);
        } else setTimeout(tick, 100);
      };
      tick();
    })`,
  });
  ws.close();
  return { ...found, page: settle.result.value };
}

/** Runs each page with the prints file missing; returns one result per page. */
export async function printsMissing(dist, pages = ["positioning/ideas/", "vault/soft-crowded/"]) {
  const chrome = findChrome();
  if (!chrome) throw new Error("no Chrome found; set CHROME_PATH");
  const server = await serve(dist);
  const profile = mkdtempSync(join(tmpdir(), "prints-missing-"));
  const child = spawn(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
  try {
    const port = await devtoolsPort(profile, child);
    const origin = `http://127.0.0.1:${server.address().port}${BASE}`;
    const results = [];
    for (const page of pages) results.push({ path: page, ...(await visit(port, origin + page)) });
    return results;
  } finally {
    child.kill("SIGKILL");
    server.close();
    /* Chrome can still hold profile files for a moment after the kill; a cleanup race must never fail the check. */
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {}
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const results = await printsMissing(resolve(process.argv[2] ?? "dist"));
  console.log(JSON.stringify(results, null, 1));
  if (results.some((result) => result.uncaught.length)) process.exit(1);
}
