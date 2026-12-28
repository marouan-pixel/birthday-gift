/** Gift box screenshots across viewports: node shot-gift.cjs [suffix] */
const { spawn } = require("child_process");
const fs = require("fs");

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9560 + Math.floor(Math.random() * 30);
const BASE = "http://localhost:3100";
const PROFILE = `C:\\Users\\dell\\AppData\\Local\\Temp\\opencode\\chrome-gift-${Date.now()}`;
const suffix = process.argv[2] || "";

const VIEWPORTS = [
  { tag: "small-phone", width: 320, height: 568, mobile: true },
  { tag: "phone", width: 390, height: 844, mobile: true },
  { tag: "phone-landscape", width: 844, height: 390, mobile: true },
  { tag: "mid", width: 600, height: 900, mobile: true },
  { tag: "tablet", width: 768, height: 1024, mobile: true },
  { tag: "desktop", width: 1280, height: 800, mobile: false },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failures = 0;
function check(label, cond, extra = "") {
  if (cond) console.log("  PASS " + label);
  else {
    failures++;
    console.log("  FAIL " + label + (extra ? " — " + extra : ""));
  }
}

async function main() {
  const chrome = spawn(
    CHROME,
    [
      "--headless",
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${PROFILE}`,
      "--mute-audio",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  try {
    let version = null;
    for (let i = 0; i < 50 && !version; i++) {
      try {
        version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
      } catch {
        await sleep(200);
      }
    }
    if (!version) throw new Error("no devtools");

    const newUrl = `/json/new?${encodeURIComponent(BASE + "/")}`;
    let target;
    try {
      target = await (await fetch(`http://127.0.0.1:${PORT}${newUrl}`, { method: "PUT" })).json();
    } catch {
      target = await (await fetch(`http://127.0.0.1:${PORT}${newUrl}`)).json();
    }

    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.addEventListener("open", res, { once: true });
      ws.addEventListener("error", () => rej(new Error("ws error")), { once: true });
    });
    let nextId = 1;
    const pending = new Map();
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
    const rpc = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
        setTimeout(() => {
          if (pending.has(id)) {
            pending.delete(id);
            reject(new Error(`CDP timeout: ${method}`));
          }
        }, 20000);
      });
    const evalJs = async (expression) => {
      const r = await rpc("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300));
      return r.result.value;
    };
    const waitFor = async (label, fn, timeoutMs = 30000) => {
      const t0 = Date.now();
      for (;;) {
        const v = await fn();
        if (v) return v;
        if (Date.now() - t0 > timeoutMs) throw new Error("timeout: " + label);
        await sleep(250);
      }
    };

    await rpc("Page.enable");
    await rpc("Runtime.enable");
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      for (const t of list) {
        if (t.type === "page" && t.id !== target.id) {
          await fetch(`http://127.0.0.1:${PORT}/json/close/${t.id}`, { method: "PUT" }).catch(() => {});
        }
      }
    } catch {}

    for (const vp of VIEWPORTS) {
      console.log(`\n=== ${vp.tag} ${vp.width}x${vp.height} ===`);
      await rpc("Emulation.setDeviceMetricsOverride", {
        width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.mobile,
      });
      await rpc("Page.navigate", { url: BASE + "/" });
      await waitFor("mounted", () => evalJs(`!!document.body`));
      await evalJs(
        `sessionStorage.setItem("celia-intro","done"); sessionStorage.setItem("celia-stage","gift"); "ok"`,
      );
      await rpc("Page.navigate", { url: BASE + "/" });
      await waitFor("gift stage", () =>
        evalJs(`(() => { try { return !!document.body && document.body.innerText.includes("This is for you"); } catch { return false; } })()`),
      );
      // WebGL scene mounted + first frames rendered.
      await waitFor("canvas", () => evalJs(`!!document.querySelector("canvas")`), 30000);
      await sleep(3500);
      await rpc("Page.bringToFront");
      await sleep(400);
      for (let i = 0; i < 3; i++) {
        const r = await rpc("Page.captureScreenshot", { format: "png" });
        fs.writeFileSync(`exp-gift-${vp.tag}${suffix}.png`, Buffer.from(r.data, "base64"));
        await sleep(350);
      }
      console.log(`  saved exp-gift-${vp.tag}${suffix}.png`);

      if (process.argv.includes("--open")) {
        const rect = await waitFor("open button", () =>
          evalJs(`(() => {
            const b = [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Open your gift"));
            if (!b) return null;
            const r = b.getBoundingClientRect();
            return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
          })()`),
        );
        await rpc("Input.dispatchMouseEvent", { type: "mouseMoved", x: rect.x, y: rect.y });
        await rpc("Input.dispatchMouseEvent", { type: "mousePressed", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
        await rpc("Input.dispatchMouseEvent", { type: "mouseReleased", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
        try {
          await waitFor("diamond phase", () =>
            evalJs(`(() => { try { return document.body.innerText.includes("One last thing"); } catch { return false; } })()`),
            30000,
          );
        } catch (e) {
          const txt = await evalJs(`(() => { try { return document.body.innerText.slice(0,300).replace(/\\n/g," | "); } catch { return "err"; } })()`).catch(() => "?");
          const hit = await evalJs(`(() => { const el = document.elementFromPoint(${rect.x}, ${rect.y}); return el ? el.tagName + "." + el.className : "none"; })()`).catch(() => "?");
          console.log(`  click at ${rect.x},${rect.y} hit=${hit} body="${txt}"`);
          throw e;
        }
        await sleep(3000);
        await rpc("Page.bringToFront");
        await sleep(400);
        const r = await rpc("Page.captureScreenshot", { format: "png" });
        fs.writeFileSync(`exp-gift-${vp.tag}-diamond${suffix}.png`, Buffer.from(r.data, "base64"));
        console.log(`  saved exp-gift-${vp.tag}-diamond${suffix}.png`);
      }
    }

    console.log(failures === 0 ? "\nALL TESTS PASSED" : `\n${failures} FAILURES`);
  } finally {
    try {
      spawn("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore" });
    } catch {}
  }
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("FAIL", e.message || e);
  process.exit(1);
});
