/**
 * A built copy of the site served by `vite preview`, read in headless Chrome
 * over the DevTools protocol (Node's own WebSocket, no browser library).
 * Chrome comes from CHROME_PATH, else google-chrome / chromium on PATH.
 */
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, preview } from "vite";

function chromePath() {
  const candidates = [process.env.CHROME_PATH, "google-chrome", "google-chrome-stable", "chromium", "chromium-browser"].filter(Boolean);
  return candidates.find((bin) => spawnSync(bin, ["--version"], { stdio: "ignore" }).status === 0) ?? null;
}

async function launch(bin, profile) {
  const child = spawn(bin, ["--headless=new", "--no-sandbox", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--window-size=1280,1800", "about:blank"], {
    stdio: ["ignore", "ignore", "pipe"],
  });
  const url = await new Promise((resolve, reject) => {
    let text = "";
    const timer = setTimeout(() => reject(new Error("Chrome did not open a DevTools port")), 30000);
    child.stderr.on("data", (chunk) => {
      text += chunk;
      const match = text.match(/DevTools listening on (ws:\/\/\S+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
    child.on("exit", () => reject(new Error(`Chrome exited: ${text.slice(-400)}`)));
  });
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  let id = 0;
  const pending = new Map();
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    const wait = pending.get(message.id);
    if (!wait) return;
    pending.delete(message.id);
    if (message.error) wait.reject(new Error(message.error.message));
    else wait.resolve(message.result);
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      id += 1;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  return { child, socket, send };
}

/**
 * Build the site, serve it, and hand `use` a `page(path)` opener. Each page
 * exposes `evaluate(expression)` and `waitFor(expression)`.
 */
export async function withBuiltSite(root, use) {
  const bin = chromePath();
  if (!bin) throw new Error("DOM checks need Chrome: set CHROME_PATH or put google-chrome on PATH");
  const outDir = mkdtempSync(join(tmpdir(), "pct-dom-"));
  const profile = mkdtempSync(join(tmpdir(), "pct-chrome-"));
  await build({ root, logLevel: "error", build: { outDir, emptyOutDir: true } });
  const server = await preview({ root, logLevel: "error", build: { outDir }, preview: { port: 0, host: "127.0.0.1" } });
  const origin = new URL(server.resolvedUrls.local[0]).origin;
  const browser = await launch(bin, profile);
  const page = async (path, { width = 1280 } = {}) => {
    const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await browser.send("Target.attachToTarget", { targetId, flatten: true });
    const send = (method, params) => browser.send(method, params, sessionId);
    await send("Emulation.setDeviceMetricsOverride", { width, height: 1800, deviceScaleFactor: 1, mobile: false });
    await send("Page.enable");
    await send("Page.navigate", { url: `${origin}${path}` });
    const evaluate = async (expression) => {
      const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (exceptionDetails) throw new Error(`${path}: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
      return result.value;
    };
    const waitFor = async (expression, timeout = 20000) => {
      const end = Date.now() + timeout;
      while (Date.now() < end) {
        if (await evaluate(`Boolean(${expression})`).catch(() => false)) return true;
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
      return false;
    };
    return { send, evaluate, waitFor, close: () => browser.send("Target.closeTarget", { targetId }) };
  };
  try {
    return await use(page);
  } finally {
    browser.socket.close();
    const exited = browser.child.exitCode !== null ? Promise.resolve() : new Promise((resolve) => browser.child.once("exit", resolve));
    browser.child.kill("SIGKILL");
    await exited;
    await new Promise((resolve) => server.httpServer.close(resolve));
    rmSync(outDir, { recursive: true, force: true });
    /* Chrome's helper processes can still be writing the profile for a moment after the browser exits. */
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    } catch (error) {
      console.warn(`could not remove ${profile}: ${error.code}`);
    }
  }
}
