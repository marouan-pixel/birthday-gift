/** Screenshots the envelope stage at desktop + mobile sizes (headless Chrome CDP). */
const { spawn } = require("child_process");
const fs = require("fs");

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9455;
const BASE = "http://localhost:3100";
const PROFILE = "C:\\Users\\dell\\AppData\\Local\\Temp\\opencode\\chrome-shot-profile";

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
    if (!version) throw new Error("DevTools endpoint never came up");

    const newUrl = `/json/new?${encodeURIComponent(BASE + "/")}`;
    let target;
    try {
      target = await (
        await fetch(`http://127.0.0.1:${PORT}${newUrl}`, { method: "PUT" })
      ).json();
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
      const r = await rpc("Runtime.evaluate", { expression, returnByValue: true });
      if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300));
      return r.result.value;
    };

    await rpc("Page.enable");
    await rpc("Runtime.enable");

    const waitFor = async (label, fn, timeoutMs = 20000) => {
      const t0 = Date.now();
      for (;;) {
        if (await fn()) return;
        if (Date.now() - t0 > timeoutMs) throw new Error("timeout: " + label);
        await sleep(250);
      }
    };

    const shot = async (file) => {
      const r = await rpc("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(file, Buffer.from(r.data, "base64"));
      console.log("saved", file);
    };

    // Desktop
    await rpc("Emulation.setDeviceMetricsOverride", {
      width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
    });
    await rpc("Page.navigate", { url: BASE + "/" });
    // Skip the one-time opening film (covered by test-intro-flow.cjs).
    await waitFor("intro or envelope", () =>
      evalJs(`!!document.querySelector(".intro-film") || [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Open envelope")`),
    );
    await evalJs(`sessionStorage.setItem("celia-intro", "done")`);
    await rpc("Page.navigate", { url: BASE + "/" });
    await waitFor("envelope", () =>
      evalJs(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Open envelope")`),
    );
    await sleep(900); // let entrance animations settle
    await shot("shot-desktop.png");

    // Mobile
    await rpc("Emulation.setDeviceMetricsOverride", {
      width: 390, height: 844, deviceScaleFactor: 2, mobile: true,
    });
    await sleep(700);
    await shot("shot-mobile.png");

    // Desktop mid-opening (click Open envelope, capture during flap fold)
    await rpc("Emulation.setDeviceMetricsOverride", {
      width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
    });
    await sleep(400);
    const rect = await evalJs(`(() => {
      const b = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Open envelope");
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
    if (rect) {
      await rpc("Input.dispatchMouseEvent", { type: "mouseMoved", x: rect.x, y: rect.y });
      await rpc("Input.dispatchMouseEvent", { type: "mousePressed", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
      await rpc("Input.dispatchMouseEvent", { type: "mouseReleased", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
      await sleep(700); // mid-flap-open
      await shot("shot-opening.png");
      await sleep(2500); // fully opened
      await shot("shot-opened.png");
    }
  } finally {
    try {
      spawn("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore" });
    } catch {}
  }
  process.exit(0);
}

main().catch((e) => {
  console.error("FAIL", e.message || e);
  process.exit(1);
});
