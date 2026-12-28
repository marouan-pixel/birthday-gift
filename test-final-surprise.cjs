/**
 * FinalStage closing-line test (headless Chrome + CDP):
 *   jump straight to the final stage → "Tell me ❤️" → the card message
 *   lands → "Thank you, my love..." types out with the caret → only after
 *   typing finishes do the heart divider and Replay button appear.
 */
const { spawn } = require("child_process");
const fs = require("fs");

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9477;
const BASE = "http://localhost:3100";
const PROFILE = "C:\\Users\\dell\\AppData\\Local\\Temp\\opencode\\chrome-final-profile";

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
    if (!version) throw new Error("DevTools endpoint never came up");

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
      if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400));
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

    const shot = async (file) => {
      await rpc("Page.bringToFront");
      await sleep(350);
      // Headless can serve a stale front buffer — cycle a few captures so the
      // final one includes the latest presented frame.
      for (let i = 0; i < 3; i++) {
        await rpc("Page.captureScreenshot", { format: "png" });
        await sleep(300);
      }
      const r = await rpc("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(file, Buffer.from(r.data, "base64"));
      console.log("  saved " + file);
    };

    const clickButton = async (text) => {
      const rect = await evalJs(`(() => {
        const b = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === ${JSON.stringify(text)});
        if (!b) return null;
        const r = b.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      })()`);
      if (!rect) return false;
      await rpc("Input.dispatchMouseEvent", { type: "mouseMoved", x: rect.x, y: rect.y });
      await rpc("Input.dispatchMouseEvent", { type: "mousePressed", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
      await rpc("Input.dispatchMouseEvent", { type: "mouseReleased", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
      return true;
    };

    await rpc("Page.enable");
    await rpc("Runtime.enable");

    // Leave a single page target so the compositor can't grab another tab's surface.
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      for (const t of list) {
        if (t.type === "page" && t.id !== target.id) {
          await fetch(`http://127.0.0.1:${PORT}/json/close/${t.id}`, { method: "PUT" }).catch(() => {});
        }
      }
    } catch { /* best effort */ }

    await rpc("Emulation.setDeviceMetricsOverride", {
      width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
    });

    // Jump straight to the final stage (intro seen, stage persisted).
    await rpc("Page.navigate", { url: BASE + "/" });
    await waitFor("app mounted", () => evalJs(`!!document.querySelector("main, div")`));
    await evalJs(`sessionStorage.setItem("celia-intro", "done"); sessionStorage.setItem("celia-stage", "final"); "ok"`);
    await rpc("Page.navigate", { url: BASE + "/" });

    console.log("1. final stage lead + Tell me");
    await waitFor("Tell me button", () =>
      evalJs(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Tell me \\u2764\\uFE0F")`),
    );
    check("lead screen with Tell me button", true);

    check("clicked Tell me", await clickButton("Tell me \u2764\uFE0F"));

    console.log("2. card message lands, then the surprise types out");
    await waitFor("card message", () =>
      evalJs(`document.body.innerText.includes("I hope this little surprise")`),
    );
    check("admin message visible", true);

    // The typing starts ~1.2s after the card mounts — catch it mid-reveal.
    await waitFor("surprise started typing", () =>
      evalJs(`(() => {
        const t = document.body.innerText;
        return t.includes("Thank you") && !t.includes("forever. \\u2764\\uFE0F");
      })()`),
      8000,
    );
    check("surprise typing (partial text + caret)", true);
    check(
      "replay NOT shown while typing",
      !(await evalJs(`[...document.querySelectorAll("button")].some((b) => b.textContent.includes("Replay the surprise"))`)),
    );
    await shot("shot-final-typing.png");

    console.log("3. typing done → divider + Replay appear");
    await waitFor("typing finished", () =>
      evalJs(`document.body.innerText.includes("forever. \\u2764\\uFE0F")`),
      10000,
    );
    check("full surprise line present", true);
    await waitFor("Replay after typing", () =>
      evalJs(`[...document.querySelectorAll("button")].some((b) => b.textContent.includes("Replay the surprise"))`),
      8000,
    );
    check("Replay button appears after typing", true);
    // Headless software compositing can lag presents by a second or two —
    // give it time so the captured frame includes the finished Replay button.
    await sleep(3500);
    await shot("shot-final-done.png");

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
