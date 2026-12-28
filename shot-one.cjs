/** Single-stage screenshot: node shot-one.cjs <stage> <outfile> */
const { spawn } = require("child_process");
const fs = require("fs");

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9480 + Math.floor(Math.random() * 40);
const BASE = "http://localhost:3100";
const PROFILE = `C:\\Users\\dell\\AppData\\Local\\Temp\\opencode\\chrome-shotone-${Date.now()}`;

const stage = process.argv[2] || "celebration";
const out = process.argv[3] || `exp-${stage}.png`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
    const waitFor = async (label, fn, timeoutMs = 20000) => {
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

    await rpc("Emulation.setDeviceMetricsOverride", {
      width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
    });

    await rpc("Page.navigate", { url: BASE + "/" });
    await waitFor("mounted", () =>
      evalJs(`!!document.querySelector("main, div") && !!document.body`),
    );
    // Full navigations leave a stale compositor surface — optionally land on a
    // source stage and advance by CLICKING (same document → fresh frames).
    const viaClick = process.argv[4] === "click";
    const startStage = viaClick ? "celebration" : stage;
    await evalJs(
      `sessionStorage.setItem("celia-intro","done"); sessionStorage.setItem("celia-stage",${JSON.stringify(startStage)}); "ok"`,
    );
    await rpc("Page.navigate", { url: BASE + "/" });

    const marker = {
      celebration: "Happy Birthday, Celia",
      letter: "And always remember",
      album: "Sweet Whispers",
      special: "\u0647\u0630\u0647 \u0645\u062c\u0631\u062f \u0628\u062f\u0627\u0621\u0629",
      final: "Happy Birthday Again,",
    }[stage] || stage;

    const hasMarker = () =>
      evalJs(
        `(() => { try { return !!document.body && document.body.innerText.includes(${JSON.stringify(marker)}); } catch { return false; } })()`,
      );

    if (viaClick) {
      const clickText = process.argv[5] || "A letter for you";
      const rect = await waitFor("button " + clickText, () =>
        evalJs(`(() => {
          const b = [...document.querySelectorAll("button")].find((b) => b.textContent.includes(${JSON.stringify(clickText)}));
          if (!b) return null;
          const r = b.getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        })()`),
      );
      await rpc("Input.dispatchMouseEvent", { type: "mouseMoved", x: rect.x, y: rect.y });
      await rpc("Input.dispatchMouseEvent", { type: "mousePressed", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
      await rpc("Input.dispatchMouseEvent", { type: "mouseReleased", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
      console.log("clicked through: " + clickText);
    }

    await waitFor("marker " + marker, hasMarker);
    // Settle: animations done + compositor caught up.
    await sleep(6000);

    await rpc("Page.bringToFront");
    await sleep(500);
    for (let i = 0; i < 4; i++) {
      const r = await rpc("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(out, Buffer.from(r.data, "base64"));
      await sleep(400);
    }
    // Log what the DOM says at capture time for correlation.
    const head = await evalJs(
      `(() => { try { return document.body ? document.body.innerText.slice(0, 90).replace(/\\n/g, " | ") : "no-body"; } catch { return "err"; } })()`,
    );
    console.log(`saved ${out} | DOM at capture: ${head}`);
  } finally {
    try {
      spawn("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore" });
    } catch {}
  }
}

main().catch((e) => {
  console.error("FAIL", e.message || e);
  process.exit(1);
});
