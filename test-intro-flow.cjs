/**
 * Opening film → "Enter" handoff test (headless Chrome + CDP):
 *   fresh session shows the bow/film (no envelope) → keyboard Enter on the
 *   bow fires the shot → film plays to the tree → "Enter" enables →
 *   clicking it reveals the envelope stage and persists the intro flag →
 *   a reload skips straight to the envelope. A second tab with
 *   prefers-reduced-motion must show the static tree with Enter enabled
 *   immediately.
 */
const { spawn } = require("child_process");
const fs = require("fs");

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9466;
const BASE = "http://localhost:3100";
const PROFILE = "C:\\Users\\dell\\AppData\\Local\\Temp\\opencode\\chrome-intro-profile";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failures = 0;
function check(label, cond, extra = "") {
  if (cond) console.log("  PASS " + label);
  else {
    failures++;
    console.log("  FAIL " + label + (extra ? " — " + extra : ""));
  }
}

async function connect(url) {
  const newUrl = `/json/new?${encodeURIComponent(url)}`;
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
  const errors = [];
  const consoleErrors = [];
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
      return;
    }
    if (msg.method === "Runtime.exceptionThrown") {
      const d = msg.params.exceptionDetails || {};
      errors.push(String(d.exception && d.exception.description || d.text || "exception").slice(0, 300));
    }
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      const text = (msg.params.args || [])
        .map((a) => a.value !== undefined ? String(a.value) : (a.description || ""))
        .join(" ");
      consoleErrors.push(text.slice(0, 300));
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
      }, 30000);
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
      if (Date.now() - t0 > timeoutMs) throw new Error("timeout waiting for " + label);
      await sleep(250);
    }
  };

  const shot = async (file) => {
    const r = await rpc("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(file, Buffer.from(r.data, "base64"));
    console.log("  saved " + file);
  };

  const clickAt = async (rect) => {
    await rpc("Input.dispatchMouseEvent", { type: "mouseMoved", x: rect.x, y: rect.y });
    await rpc("Input.dispatchMouseEvent", { type: "mousePressed", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
    await rpc("Input.dispatchMouseEvent", { type: "mouseReleased", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
  };

  const clickEnterButton = async () => {
    const rect = await evalJs(`(() => {
      const b = document.querySelector(".intro-enter button");
      if (!b || b.disabled) return null;
      const r = b.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
    if (!rect) return false;
    await clickAt(rect);
    return true;
  };

  await rpc("Page.enable");
  await rpc("Runtime.enable");

  return { rpc, evalJs, waitFor, shot, clickEnterButton, errors, consoleErrors, ws };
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

    /* ================= Phase 1: desktop full flow ================= */
    console.log("1. fresh session shows the film (no envelope)");
    const t1 = await connect(BASE + "/");
    const { rpc, evalJs, waitFor, shot, clickEnterButton, errors, consoleErrors } = t1;

    await rpc("Emulation.setDeviceMetricsOverride", {
      width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
    });
    await rpc("Page.navigate", { url: BASE + "/" });

    await waitFor("intro film mounted", () =>
      evalJs(`!!document.querySelector(".intro-film")`),
    );
    check("intro film mounted", true);
    check(
      "envelope NOT shown yet",
      !(await evalJs(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Open envelope")`)),
    );

    await waitFor("Act 1 reveal (hint faded in)", () =>
      evalJs(`(parseFloat(getComputedStyle(document.getElementById("hint")).opacity) || 0) >= 0.99`),
      20000,
    );
    await shot("shot-intro-act1.png");

    console.log("2. keyboard Enter on the bow fires the shot");
    await evalJs(`document.getElementById("archery").focus(), "ok"`);
    await rpc("Input.dispatchKeyEvent", {
      type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13,
    });
    await rpc("Input.dispatchKeyEvent", {
      type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13,
    });

    await waitFor("Act 3 birthday title", () =>
      evalJs(`(parseFloat(getComputedStyle(document.getElementById("kEyebrow")).opacity) || 0) >= 0.5`),
      45000,
    );
    check("film reached the birthday title (Act 3)", true);
    check(
      "music pill visible during intro (gesture unlocked audio)",
      !!(await evalJs(`!!document.querySelector('[aria-label="Play music"],[aria-label="Pause music"]')`)),
    );
    await shot("shot-intro-act3.png");

    console.log("3. film settles → Enter enables → handoff");
    await waitFor("Enter enabled after settle", () =>
      evalJs(`(() => {
        const b = document.querySelector(".intro-enter button");
        return !!(b && !b.disabled && b.closest(".intro-enter").classList.contains("is-in"));
      })()`),
      60000,
    );
    check("Enter button enabled once the tree settled", true);
    await shot("shot-intro-final.png");

    check("clicked Enter", await clickEnterButton());
    await waitFor("envelope stage", () =>
      evalJs(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Open envelope")`),
      15000,
    );
    check("envelope stage revealed", true);
    check(
      "intro flag persisted",
      (await evalJs(`sessionStorage.getItem("celia-intro")`)) === "done",
    );
    check(
      "intro unmounted",
      !(await evalJs(`!!document.querySelector(".intro-film")`)),
    );
    await shot("shot-intro-envelope.png");

    console.log("4. reload → intro skipped (once per session)");
    await rpc("Page.reload", { ignoreCache: false });
    await waitFor("envelope after reload", () =>
      evalJs(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Open envelope")`),
      15000,
    );
    check(
      "intro skipped on reload",
      !(await evalJs(`!!document.querySelector(".intro-film")`)),
    );

    check("no uncaught page exceptions during the film", errors.length === 0, errors.join(" | "));
    const preEnterErrors = consoleErrors; // everything so far happened before the handoff
    check(
      "no console errors during the film",
      preEnterErrors.length === 0,
      preEnterErrors.join(" | "),
    );

    /* ================= Phase 2: mobile full flow ================= */
    console.log("5. mobile (390x844) film → Enter → envelope");
    const tm = await connect(BASE + "/");
    await tm.rpc("Emulation.setDeviceMetricsOverride", {
      width: 390, height: 844, deviceScaleFactor: 2, mobile: true,
    });
    await tm.rpc("Page.navigate", { url: BASE + "/" });
    await tm.waitFor("mobile intro mounted", () =>
      tm.evalJs(`!!document.querySelector(".intro-film")`),
    );
    await tm.waitFor("mobile Act 1 reveal", () =>
      tm.evalJs(`(parseFloat(getComputedStyle(document.getElementById("hint")).opacity) || 0) >= 0.99`),
      20000,
    );
    await tm.shot("shot-intro-mobile-act1.png");
    await tm.evalJs(`document.getElementById("archery").focus(), "ok"`);
    await tm.rpc("Input.dispatchKeyEvent", {
      type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13,
    });
    await tm.rpc("Input.dispatchKeyEvent", {
      type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13,
    });
    await tm.waitFor("mobile Enter enabled", () =>
      tm.evalJs(`(() => {
        const b = document.querySelector(".intro-enter button");
        return !!(b && !b.disabled && b.closest(".intro-enter").classList.contains("is-in"));
      })()`),
      60000,
    );
    check("mobile: Enter enabled after settle", true);
    await tm.shot("shot-intro-mobile-final.png");
    check("mobile: clicked Enter", await tm.clickEnterButton());
    await tm.waitFor("mobile envelope stage", () =>
      tm.evalJs(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Open envelope")`),
      15000,
    );
    check("mobile: envelope stage revealed", true);
    check("mobile: no uncaught page exceptions", tm.errors.length === 0, tm.errors.join(" | "));

    /* ================= Phase 3: reduced motion ================= */
    console.log("6. prefers-reduced-motion → static tree, Enter immediate");
    const t2 = await connect(BASE + "/");
    await t2.rpc("Emulation.setDeviceMetricsOverride", {
      width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
    });
    await t2.rpc("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    await t2.rpc("Page.navigate", { url: BASE + "/" });

    await t2.waitFor("reduced intro settled", () =>
      t2.evalJs(`(() => {
        const b = document.querySelector(".intro-enter button");
        return !!(b && !b.disabled && b.closest(".intro-enter").classList.contains("is-in"));
      })()`),
      10000,
    );
    check("Enter enabled immediately under reduced motion", true);
    check(
      "envelope NOT shown yet (reduced)",
      !(await t2.evalJs(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Open envelope")`)),
    );
    await t2.shot("shot-intro-reduced.png");
    check("clicked Enter (reduced)", await t2.clickEnterButton());
    await t2.waitFor("envelope stage (reduced)", () =>
      t2.evalJs(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Open envelope")`),
      15000,
    );
    check("envelope stage revealed (reduced)", true);
    check("no uncaught page exceptions (reduced)", t2.errors.length === 0, t2.errors.join(" | "));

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
