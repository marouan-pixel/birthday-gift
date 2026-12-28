/**
 * New birthday-content test (headless Chrome + CDP):
 *   jump to each stage → assert the new copy is rendered → screenshot.
 * Covers: greeting 1 (celebration), new letter body, "Sweet Whispers"
 * memory card, Arabic surprise (RTL), big greeting 2 (final, pre-reveal),
 * plus mobile and reduced-motion passes.
 */
const { spawn } = require("child_process");
const fs = require("fs");

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9478;
const BASE = "http://localhost:3100";
const PROFILE = "C:\\Users\\dell\\AppData\\Local\\Temp\\opencode\\chrome-birthday-profile";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const AR = "هذه مجرد بداية مفاجآتكِ! \u2764\uFE0F";
const GREETING1 = "Happy Birthday, Celia \u2764\uFE0F";
const GREETING2_LINE = "Happy Birthday Again,";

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
      for (let i = 0; i < 3; i++) {
        await rpc("Page.captureScreenshot", { format: "png" });
        await sleep(300);
      }
      const r = await rpc("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(file, Buffer.from(r.data, "base64"));
      console.log("  saved " + file);
    };

    const jumpTo = async (stage) => {
      await evalJs(
        `sessionStorage.setItem("celia-intro","done"); sessionStorage.setItem("celia-stage",${JSON.stringify(stage)}); "ok"`,
      );
      await rpc("Page.navigate", { url: BASE + "/" });
      await waitFor("stage " + stage + " mounted", () =>
        evalJs(`document.body.innerText.length > 20`),
      );
    };

    const hasText = (t) => evalJs(`document.body.innerText.includes(${JSON.stringify(t)})`);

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

    // Establish the origin first.
    await rpc("Page.navigate", { url: BASE + "/" });
    await waitFor("app mounted", () => evalJs(`!!document.querySelector("main, div")`));

    console.log("1. desktop — greeting 1 on celebration");
    await jumpTo("celebration");
    await waitFor("greeting 1 text", () => hasText(GREETING1));
    check("greeting 1 present", true);
    await sleep(3500);
    await shot("shot-b-celebration.png");

    console.log("2. desktop — new letter body");
    await jumpTo("letter");
    await waitFor("letter promise text", () => hasText("And always remember"));
    check("new promise paragraph present", true);
    check(
      "old surprise sentence removed",
      !(await hasText("this is just the beginning")),
    );
    check("letter title intact", await hasText("Happy Birthday \u2764\uFE0F"));
    check(
      "other paragraphs intact",
      (await hasText("You deserve all the beautiful things")) &&
        (await hasText("I hope your life is always full of happiness")),
    );
    // The whole body types out at 22ms/char — wait for it to finish.
    await waitFor("letter typing done", () => hasText("I promise. \u2764\uFE0F"), 30000);
    check("letter typing completes with new ending", true);
    await sleep(3500);
    await shot("shot-b-letter.png");

    console.log("3. desktop — Sweet Whispers memory card");
    await jumpTo("album");
    await waitFor("Sweet Whispers title", () => hasText("Sweet Whispers"));
    check("script title present", true);
    check("delicate paragraph present", await hasText("Little moments, gentle smiles"));
    check(
      "translucent card wrapper present",
      await evalJs(
        `!![...document.querySelectorAll("p")].find((p) => p.textContent.trim() === "Sweet Whispers")?.closest("div.backdrop-blur-md")`,
      ),
    );
    await sleep(3500);
    await shot("shot-b-album.png");

    console.log("4. desktop — Arabic surprise (RTL)");
    await jumpTo("special");
    await waitFor("Arabic surprise", () => hasText(AR));
    check("exact Arabic surprise text present", true);
    check(
      "existing Arabic message preserved",
      await evalJs(`document.body.innerText.includes("تستاهلي")`),
    );
    check(
      "surprise paragraph is dir=rtl lang=ar",
      await evalJs(
        `(() => {
          const p = [...document.querySelectorAll("p")].find((p) => p.textContent.includes(${JSON.stringify(AR)}));
          return !!p && p.getAttribute("dir") === "rtl" && p.getAttribute("lang") === "ar";
        })()`,
      ),
    );
    await sleep(4500);
    await shot("shot-b-special.png");

    console.log("5. desktop — big greeting 2 on final (pre-reveal)");
    await jumpTo("final");
    await waitFor("greeting 2 line", () => hasText(GREETING2_LINE));
    check("line 1 present", true);
    check("Celia prominent", await evalJs(`document.body.innerText.includes("Celia")`));
    check("My Wife present", await hasText("My Wife"));
    check("lead still present", await hasText("one last thing to tell you"));
    await sleep(3500);
    await shot("shot-b-final.png");

    console.log("6. mobile — greeting 1, memory card, greeting 2");
    await rpc("Emulation.setDeviceMetricsOverride", {
      width: 390, height: 844, deviceScaleFactor: 1, mobile: true,
    });

    await jumpTo("celebration");
    await waitFor("greeting 1 mobile", () => hasText(GREETING1));
    await sleep(3500);
    await shot("shot-b-celebration-mobile.png");

    await jumpTo("album");
    await waitFor("Sweet Whispers mobile", () => hasText("Sweet Whispers"));
    await sleep(3500);
    await shot("shot-b-album-mobile.png");

    await jumpTo("final");
    await waitFor("greeting 2 mobile", () => hasText(GREETING2_LINE));
    await sleep(3500);
    await shot("shot-b-final-mobile.png");
    check("mobile passes completed", true);

    console.log("7. reduced motion — new copy still renders");
    await rpc("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    await rpc("Emulation.setDeviceMetricsOverride", {
      width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
    });

    await jumpTo("celebration");
    await waitFor("greeting 1 reduced", () => hasText(GREETING1));
    check("greeting 1 renders reduced", true);

    await jumpTo("album");
    await waitFor("Sweet Whispers reduced", () => hasText("Sweet Whispers"));
    check("memory card renders reduced", true);

    await jumpTo("special");
    await waitFor("Arabic reduced", () => hasText(AR));
    check("Arabic surprise renders reduced", true);

    await jumpTo("final");
    await waitFor("greeting 2 reduced", () => hasText(GREETING2_LINE));
    check("greeting 2 renders reduced", true);
    await shot("shot-b-final-reduced.png");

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
