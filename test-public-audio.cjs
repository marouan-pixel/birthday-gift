const fs = require("fs");
const path = require("path");

const base = "http://localhost:3100";
let failures = 0;

function check(label, cond, extra = "") {
  if (cond) console.log("  PASS " + label);
  else {
    failures++;
    console.log("  FAIL " + label + (extra ? " — " + extra : ""));
  }
}

async function main() {
  // 1. Settings (incl. music library URL) reach the public page payload.
  console.log("1. public page ships music settings to the client");
  const page = await fetch(base + "/");
  const html = await page.text();
  check("page 200", page.status === 200, String(page.status));
  const urlMatch = html.match(/\/uploads\/audio-[A-Za-z0-9_-]+\.mp3/);
  check("RSC payload contains /uploads/audio-…mp3", !!urlMatch, "no audio url in HTML");
  check("payload contains music.enabled", html.includes("enabled"), "");
  const audioUrl = urlMatch ? urlMatch[0] : null;

  // 2. Admin settings API still serves the library (admin preview source).
  console.log("2. admin settings/library intact (preview source)");
  const s = await (await fetch(base + "/api/admin/settings")).json();
  check("settings 200", !!s.settings);
  check("music.enabled true", s.settings?.music?.enabled === true);
  check("library has tracks", (s.settings?.music?.library?.length ?? 0) > 0);
  const libUrl = s.settings?.music?.library?.[0]?.url;
  if (libUrl && !audioUrl) {
    // payload regex may differ (blob URL in prod) — fall back to library url
  }
  const url = audioUrl ?? libUrl;
  check("audio url resolved", !!url, String(url));

  // 3. Public audio GET — no auth/cookies required.
  console.log("3. public audio GET (no auth) + headers");
  const res = await fetch(base + url);
  const buf = Buffer.from(await res.arrayBuffer());
  check("200", res.status === 200, String(res.status));
  const ct = res.headers.get("content-type") || "";
  check("content-type audio/mpeg", ct.startsWith("audio/mpeg"), ct);
  check("accept-ranges: bytes", (res.headers.get("accept-ranges") || "") === "bytes");
  // Next.js serves route responses with Transfer-Encoding: chunked (even
  // JSON), so Content-Length is optional here — body integrity is checked
  // against the stored file below instead.
  const declared = res.headers.get("content-length");
  check(
    "body length sane",
    buf.length > 0 && (!declared || Number(declared) === buf.length),
    `declared=${declared} body=${buf.length}`,
  );

  // Compare against file on disk (local mode).
  const filePath = path.join(process.cwd(), "data", "uploads", path.basename(url));
  const disk = fs.existsSync(filePath) ? fs.readFileSync(filePath) : null;
  check("file exists in persistent storage", !!disk);
  if (disk) {
    check("full body byte-identical to stored file", buf.equals(disk));
    const size = disk.length;

    // 4. Range: first 100 bytes.
    console.log("4. Range bytes=0-99 → 206");
    const r1 = await fetch(base + url, { headers: { Range: "bytes=0-99" } });
    const b1 = Buffer.from(await r1.arrayBuffer());
    check("206", r1.status === 206, String(r1.status));
    check(
      "content-range",
      (r1.headers.get("content-range") || "") === `bytes 0-99/${size}`,
      r1.headers.get("content-range") || "",
    );
    check("100 bytes", b1.length === 100, String(b1.length));
    check("bytes match file head", b1.equals(disk.subarray(0, 100)));

    // 5. Range: suffix (last 100 bytes).
    console.log("5. Range bytes=-100 → 206 (suffix)");
    const r2 = await fetch(base + url, { headers: { Range: "bytes=-100" } });
    const b2 = Buffer.from(await r2.arrayBuffer());
    check("206", r2.status === 206, String(r2.status));
    check(
      "content-range",
      (r2.headers.get("content-range") || "") === `bytes ${size - 100}-${size - 1}/${size}`,
      r2.headers.get("content-range") || "",
    );
    check("bytes match file tail", b2.equals(disk.subarray(size - 100)));

    // 6. Open-ended range (how browsers start streaming media).
    console.log("6. Range bytes=0- → 206 open-ended");
    const r3 = await fetch(base + url, { headers: { Range: "bytes=0-" } });
    const b3 = Buffer.from(await r3.arrayBuffer());
    check("206", r3.status === 206, String(r3.status));
    check(
      "content-range covers whole file",
      (r3.headers.get("content-range") || "") === `bytes 0-${size - 1}/${size}`,
      r3.headers.get("content-range") || "",
    );
    check("full body returned", b3.equals(disk));

    // 7. Unsatisfiable range → 416.
    console.log("7. Range bytes=999999999- → 416");
    const r4 = await fetch(base + url, { headers: { Range: "bytes=999999999-" } });
    check("416", r4.status === 416, String(r4.status));
    check("content-range */size", (r4.headers.get("content-range") || "") === `bytes */${size}`);

    // 8. HEAD probe.
    console.log("8. HEAD → metadata");
    const r5 = await fetch(base + url, { method: "HEAD" });
    check("200", r5.status === 200, String(r5.status));
    const headLen = r5.headers.get("content-length");
    check(
      "content-length (when present) matches",
      !headLen || Number(headLen) === size,
      `declared=${headLen} size=${size}`,
    );
    check("accept-ranges", (r5.headers.get("accept-ranges") || "") === "bytes");
    const headBody = Buffer.from(await r5.arrayBuffer());
    check("no body", headBody.length === 0, String(headBody.length));
  }

  // 9. Admin preview + pages still work.
  console.log("9. admin preview endpoints unaffected");
  const lib = await fetch(base + "/api/admin/audio");
  check("audio library GET 200", lib.status === 200, String(lib.status));
  const musicPage = await fetch(base + "/admin/music");
  check("admin music page 200", musicPage.status === 200, String(musicPage.status));
  const adminHtml = await musicPage.text();
  check("admin page has stage soundtracks UI", adminHtml.includes("Stage soundtracks"));

  // 10. No cookies/auth sent anywhere above — implicit proof of public access.

  console.log(failures === 0 ? "\nALL TESTS PASSED" : `\n${failures} FAILURES`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("SCRIPT FAIL", e);
  process.exit(1);
});
