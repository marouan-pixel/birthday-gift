/** Capture the intro film's new greeting text: Act 3 + Act 4, desktop + mobile. */
const { spawn } = require("child_process");
const fs = require("fs");

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9520 + Math.floor(Math.random() * 30);
const BASE = "http://localhost:3100";
const PROFILE = `C:\\Users\\dell\\AppData\\Local\\Temp\\opencode\\chrome-introtext-${Date.now()}`;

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
    const shot = async (file) => {
      await rpc("Page.bringToFront");
      await sleep(400);
      for (let i = 0; i < 4; i++) {
        const r = await rpc("Page.captureScreenshot", { format: "png" });
        fs.writeFileSync(file, Buffer.from(r.data, "base64"));
        await sleep(350);
      }
      console.log("  saved " + file);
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

    const driveToAct3 = async () => {
      await waitFor("intro mounted", () => evalJs(`!!document.querySelector(".intro-film")`));
      await waitFor("Act 1 hint", () =>
        evalJs(`(parseFloat(getComputedStyle(document.getElementById("hint")).opacity) || 0) >= 0.99`),
        20000,
      );
      await evalJs(`document.getElementById("archery").focus(), "ok"`);
      await rpc("Input.dispatchKeyEvent", {
        type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13,
      });
      await rpc("Input.dispatchKeyEvent", {
        type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13,
      });
      await waitFor("Act 3 eyebrow", () =>
        evalJs(`(parseFloat(getComputedStyle(document.getElementById("kEyebrow")).opacity) || 0) >= 0.5`),
        45000,
      );
    };

    const shotQuick = async (file) => {
      await rpc("Page.bringToFront");
      await sleep(250);
      const r = await rpc("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(file, Buffer.from(r.data, "base64"));
      console.log("  saved " + file);
    };

    const assertAct3 = async (tag, maxRows2) => {
      // Act 3 is only on screen ~1.3s→3.4s after the shot — land inside it.
      await sleep(1300);
      const t1 = await evalJs(`document.getElementById("wLine1").textContent.replace(/\\s+/g," ").trim()`);
      const t2 = await evalJs(`document.getElementById("wLine2").textContent.replace(/\\u00A0/g," ").replace(/\\s+/g," ").trim()`);
      console.log(`  ${tag} wLine1="${t1}" wLine2="${t2}"`);
      check(`${tag} line 1 text`, t1 === "Happy");
      check(`${tag} line 2 text`, t2 === "Birthday, My Wife Celia! \u2764\uFE0F");
      // Line 1 stays one row; line 2 may wrap but only up to the expected rows.
      const rows = await evalJs(`(() => {
        const lineH = (el) => parseFloat(getComputedStyle(el).fontSize) * 0.92;
        const h1 = document.getElementById("wLine1").getBoundingClientRect().height;
        const h2 = document.getElementById("wLine2").getBoundingClientRect().height;
        return { rows1: Math.round(h1 / lineH(document.getElementById("wLine1")) * 10) / 10,
                 rows2: Math.round(h2 / lineH(document.getElementById("wLine2")) * 10) / 10,
                 h1: Math.round(h1), h2: Math.round(h2) };
      })()`);
      console.log(`  ${tag} rows=${JSON.stringify(rows)}`);
      check(`${tag} line 1 single row`, rows.rows1 <= 1.5);
      check(`${tag} line 2 <= ${maxRows2} rows`, rows.rows2 <= maxRows2 + 0.5, `rows2=${rows.rows2}`);
      // No word box may itself wrap (words are atomic — breaks only at spaces).
      const midWord = await evalJs(`(() => {
        const lineH = (el) => parseFloat(getComputedStyle(el).fontSize) * 0.92;
        const bad = [];
        for (const w of document.querySelectorAll("#wLine1 .hl__wd, #wLine2 .hl__wd"))
          if (w.getBoundingClientRect().height > lineH(w) * 1.5) bad.push(w.textContent);
        return bad;
      })()`);
      check(`${tag} no mid-word break`, midWord.length === 0, JSON.stringify(midWord));
      // The word spaces must render real width (not collapse) — each .hl__sp.
      const spaceOk = await evalJs(`(() => {
        const sps = [...document.querySelectorAll("#wLine2 .hl__sp")];
        if (!sps.length) return false;
        return sps.every((s) => s.getBoundingClientRect().width > 1);
      })()`);
      check(`${tag} word space renders`, spaceOk);
      await shotQuick(tag === "desktop" ? "exp-act3-desktop.png" : "exp-act3-mobile.png");
    };

    const driveToWish = async () => {
      await waitFor("wish is-in", () =>
        evalJs(`document.querySelector(".wish") && document.querySelector(".wish").classList.contains("is-in")`),
        60000,
      );
      await sleep(3000); // write-on + breath settle
    };

    const assertWish = async (tag) => {
      const hero = await evalJs(`document.getElementById("wHero").innerText.replace(/\\u00A0/g," ").replace(/\\s+/g," ").trim()`);
      console.log(`  ${tag} wHero="${hero}"`);
      check(`${tag} wish hero text`, hero === "Happy Birthday, My Wife Celia! \u2764\uFE0F");
      const visible = await evalJs(`(() => {
        const el = document.getElementById("wHero");
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.left >= -4 && r.right <= window.innerWidth + 4;
      })()`);
      check(`${tag} wish hero within viewport`, visible);
    };

    /* ---- desktop ---- */
    console.log("1. desktop — Act 3");
    await rpc("Emulation.setDeviceMetricsOverride", {
      width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
    });
    await rpc("Page.navigate", { url: BASE + "/" });
    await driveToAct3();
    await assertAct3("desktop", 3);

    console.log("2. desktop — Act 4 wish");
    await driveToWish();
    await assertWish("desktop");
    await shot("exp-act4-desktop.png");

    /* ---- mobile (fresh page) ---- */
    console.log("3. mobile — Act 3");
    await rpc("Emulation.setDeviceMetricsOverride", {
      width: 390, height: 844, deviceScaleFactor: 1, mobile: true,
    });
    await rpc("Page.navigate", { url: BASE + "/" });
    await driveToAct3();
    await assertAct3("mobile", 4);

    console.log("4. mobile — Act 4 wish");
    await driveToWish();
    await assertWish("mobile");
    await shot("exp-act4-mobile.png");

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
