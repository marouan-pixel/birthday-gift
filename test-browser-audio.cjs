/**
 * Real-browser end-to-end test (headless Chrome + CDP):
 *   upload state (already saved) → open public birthday page →
 *   click "Open envelope" → music must start (no second click) →
 *   continue to next stage → music must keep playing without restart.
 *
 * Autoplay policy is forced STRICT (document-user-activation-required)
 * so only the trusted click can unlock playback — proving the gesture
 * path works the way iPhone Safari requires.
 */
const { spawn } = require("child_process");

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9444;
const BASE = "http://localhost:3100";
const PROFILE = "C:\\Users\\dell\\AppData\\Local\\Temp\\opencode\\chrome-audio-profile";

let failures = 0;
function check(label, cond, extra = "") {
  if (cond) console.log("  PASS " + label);
  else {
    failures++;
    console.log("  FAIL " + label + (extra ? " — " + extra : ""));
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    const INSTRUMENTATION = `
(() => {
  try {
    window.__audios = [];
    window.__playLog = [];
    const OrigAudio = window.Audio;
    function TrackedAudio(...args) {
      const el = new OrigAudio(...args);
      el.__tid = window.__audios.length;
      window.__audios.push(el);
      return el;
    }
    TrackedAudio.prototype = OrigAudio.prototype;
    window.Audio = TrackedAudio;
    const origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      const entry = { src: this.src, ok: null, err: null };
      window.__playLog.push(entry);
      let p;
      try { p = origPlay.apply(this, args); }
      catch (e) { entry.ok = false; entry.err = String(e); throw e; }
      if (p && typeof p.then === "function") {
        return p.then(
          (v) => { entry.ok = true; return v; },
          (e) => { entry.ok = false; entry.err = String(e); throw e; },
        );
      }
      entry.ok = true;
      return p;
    };
  } catch (e) { window.__instrErr = String(e); }
})();
`;

async function main() {
  const chrome = spawn(
    CHROME,
    [
      "--headless",
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${PROFILE}`,
      "--autoplay-policy=document-user-activation-required",
      "--mute-audio",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  try {
    // 1. Wait for DevTools endpoint.
    let version = null;
    for (let i = 0; i < 50 && !version; i++) {
      try {
        version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
      } catch {
        await sleep(200);
      }
    }
    if (!version) throw new Error("Chrome DevTools endpoint never came up");
    console.log("chrome:", version.Browser);

    // 2. Open a tab on the public birthday page.
    const newUrl = `/json/new?${encodeURIComponent(BASE + "/")}`;
    let target;
    try {
      target = await (
        await fetch(`http://127.0.0.1:${PORT}${newUrl}`, { method: "PUT" })
      ).json();
    } catch {
      target = await (await fetch(`http://127.0.0.1:${PORT}${newUrl}`)).json();
    }

    // 3. CDP session.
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
      const r = await rpc("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (r.exceptionDetails) {
        throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400));
      }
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

    const clickButton = async (match) => {
      const text = JSON.stringify(match.text);
      const exact = match.exact ? "true" : "false";
      const rect = await evalJs(`(() => {
        const text = ${text};
        const exact = ${exact};
        const b = [...document.querySelectorAll("button")].find((b) =>
          exact ? b.textContent.trim() === text : b.textContent.includes(text),
        );
        if (!b) return null;
        const r = b.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
      })()`);
      if (!rect || rect.w === 0) return false;
      await rpc("Input.dispatchMouseEvent", { type: "mouseMoved", x: rect.x, y: rect.y });
      await rpc("Input.dispatchMouseEvent", {
        type: "mousePressed", x: rect.x, y: rect.y, button: "left", clickCount: 1,
      });
      await rpc("Input.dispatchMouseEvent", {
        type: "mouseReleased", x: rect.x, y: rect.y, button: "left", clickCount: 1,
      });
      return true;
    };

    const audioState = () =>
      evalJs(`JSON.stringify((() => {
        const els = (window.__audios || []).filter((el) => el.src.includes("/uploads/"));
        const playing = els.filter((el) => !el.paused);
        const best = playing.length
          ? playing.reduce((a, b) => (a.currentTime >= b.currentTime ? a : b))
          : null;
        return {
          instrErr: window.__instrErr || null,
          total: (window.__audios || []).length,
          uploadsEls: els.length,
          anyPlaying: playing.length > 0,
          maxCt: best ? best.currentTime : 0,
          tid: best ? best.__tid : null,
          vol: best ? best.volume : 0,
          playLog: window.__playLog || [],
          pill: !!document.querySelector('[aria-label="Pause music"]'),
        };
      })())`);

    /** Polls until `done(state)` is true or the timeout elapses. */
    const pollAudio = async (done, timeoutMs = 9000) => {
      const t0 = Date.now();
      let state = JSON.parse(await audioState());
      while (!done(state) && Date.now() - t0 < timeoutMs) {
        await sleep(300);
        state = JSON.parse(await audioState());
      }
      return state;
    };

    // 4. Load page with instrumentation in place before any app script.
    await rpc("Page.enable");
    await rpc("Runtime.enable");
    await rpc("Page.addScriptToEvaluateOnNewDocument", { source: INSTRUMENTATION });
    await rpc("Page.navigate", { url: BASE + "/" });

    // Skip the one-time opening film (covered by test-intro-flow.cjs).
    await waitFor("intro film", () =>
      evalJs(`!!document.querySelector(".intro-film") || [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Open envelope")`),
    );
    await evalJs(`sessionStorage.setItem("celia-intro", "done")`);
    await rpc("Page.navigate", { url: BASE + "/" });

    console.log("1. page load + envelope button");
    await waitFor("envelope button", () =>
      evalJs(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Open envelope")`),
    );
    check("Open envelope button visible", true);

    // 5. First (and only) click — must start the music immediately.
    console.log("2. click 'Open envelope' → music starts (strict autoplay policy)");
    check("clicked Open envelope", await clickButton({ text: "Open envelope", exact: true }));

    // Poll: audio must start and advance without any further interaction.
    let state = await pollAudio((s) => s.anyPlaying && s.maxCt > 0.3);
    if (state.instrErr) console.log("  note instrumentation error:", state.instrErr);
    check(
      "no play() rejections (autoplay allowed after gesture)",
      state.playLog.length > 0 && state.playLog.every((e) => e.ok !== false),
      JSON.stringify(state.playLog),
    );
    check("background audio element exists (/uploads/)", state.uploadsEls > 0, JSON.stringify(state));
    check("audio is playing", state.anyPlaying, JSON.stringify(state));
    check("playback position advanced", state.maxCt > 0.3, `ct=${state.maxCt}`);
    // The 700ms volume fade and the React pill render need their own wait.
    state = await pollAudio((s) => s.vol > 0.3 && s.pill, 9000);
    check("fade reached audible volume", state.vol > 0.3, `vol=${state.vol}`);
    check("music pill visible (unlocked)", state.pill === true);
    const tidBefore = state.tid;
    const ctBefore = state.maxCt;

    // 6. Advance to the next stage — same element must keep playing.
    console.log("3. continue to next stage → music keeps playing (no restart)");
    await waitFor("Continue button", () =>
      evalJs(`[...document.querySelectorAll("button")].some((b) => b.textContent.includes("Continue"))`),
    );
    check("clicked Continue", await clickButton({ text: "Continue" }));

    state = await pollAudio((s) => s.anyPlaying && s.tid === tidBefore && s.maxCt > ctBefore + 0.5);
    check("still playing after stage change", state.anyPlaying, JSON.stringify(state));
    check(
      "SAME element continued (no restart)",
      state.tid === tidBefore && state.maxCt > ctBefore,
      `tid ${tidBefore}→${state.tid} ct ${ctBefore}→${state.maxCt}`,
    );
    check(
      "position kept advancing across transition",
      state.maxCt > ctBefore + 0.5,
      `before=${ctBefore} after=${state.maxCt}`,
    );
    check(
      "no play() rejections during transition",
      state.playLog.every((e) => e.ok !== false),
      JSON.stringify(state.playLog),
    );

    console.log(failures === 0 ? "\nALL TESTS PASSED" : `\n${failures} FAILURES`);
  } finally {
    try {
      spawn("taskkill", ["/PID", String(chrome.pid), "/T", "/F"], { stdio: "ignore" });
    } catch {}
  }
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("SCRIPT FAIL", e.message || e);
  process.exit(1);
});
