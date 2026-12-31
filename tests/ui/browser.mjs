// Drives headless Chromium over the DevTools protocol, without extra packages. Everything is written below runs/ (snap sandbox).
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const RUNS = fileURLToPath(new URL('../../runs/', import.meta.url));
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function openPage(url, { width = 1366, height = 768, dark = false, touch = false, language = 'en-US', args = [] } = {}) {
  const profile = `${RUNS}chromium-${process.pid}-${openPage.count = (openPage.count ?? 0) + 1}`;
  mkdirSync(profile, { recursive: true });
  const proc = spawn('chromium', ['--headless=new', `--accept-lang=${language}`, '--no-first-run', '--disable-gpu', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${width},${height}`, ...args, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise((resolve, reject) => {
    let text = '';
    const timer = setTimeout(() => reject(new Error(`Chromium did not start: ${text}`)), 30000);
    proc.on('error', reject);
    proc.stderr.on('data', (d) => { text += d; const m = /ws:\/\/[^:]+:(\d+)\//.exec(text); if (m) { clearTimeout(timer); resolve(m[1]); } });
  });
  const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  const waiting = new Map(), problems = [], requests = [];
  let n = 0;
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const p = waiting.get(m.id); waiting.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } else if (m.method === 'Runtime.exceptionThrown') problems.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') problems.push(m.params.args.map((a) => a.description ?? a.value).join(' '));
    else if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++n;
    const timer = setTimeout(() => { waiting.delete(id); reject(new Error(`No answer from Chromium to ${method} ${JSON.stringify(params).slice(0, 200)}`)); }, 60000);
    waiting.set(id, { resolve: (r) => { clearTimeout(timer); resolve(r); }, reject: (e) => { clearTimeout(timer); reject(e); } });
    ws.send(JSON.stringify({ id, method, params })); });
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
  if (touch) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] });
  const page = {
    problems, requests, send,
    async goto(address) { await send('Page.navigate', { url: address }); await page.until('document.readyState === "complete"'); },
    async eval(expression) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    },
    async until(expression, ms = 40000) {
      for (const end = Date.now() + ms; Date.now() < end;) { try { if (await page.eval(expression)) return; } catch { /* page is changing */ } await wait(60); }
      throw new Error(`Timeout: ${expression}`);
    },
    click: (id) => page.eval(`document.getElementById(${JSON.stringify(id)}).click()`),
    /** Mouse press and release in the middle of an element, as a user does it: the element keeps the focus. */
    async mouse(selector) {
      const at = JSON.parse(await page.eval(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); const b = e.getBoundingClientRect(); return JSON.stringify({ x: b.x + b.width / 2, y: b.y + b.height / 2 }); })()`));
      for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 });
    },
    async size(w, h) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: touch }); await wait(400); },
    async press(key, code = key, text) { await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, text }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code }); },
    async shot(name, full = false) {
      const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full, ...(full ? { clip: { x: 0, y: 0, width, height: await page.eval('document.documentElement.scrollHeight'), scale: 1 } } : {}) });
      writeFileSync(`${RUNS}${name}.png`, Buffer.from(r.data, 'base64'));
    },
    async close() {
      try { await send('Browser.close'); } catch { proc.kill(); }
      ws.close(); await Promise.race([new Promise((r) => { proc.on('exit', r); }), wait(5000)]);
      if (proc.exitCode === null) proc.kill('SIGKILL');
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
  await page.goto(url);
  return page;
}
