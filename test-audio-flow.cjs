const crypto = require("crypto");
const base = "http://localhost:3100";

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function id3Mp3() {
  const header = Buffer.from([0x49, 0x44, 0x33, 0x04, 0x00, 0x00, 0, 0, 0, 0]); // ID3v2
  const frame = Buffer.alloc(417);
  frame[0] = 0xff;
  frame[1] = 0xfb;
  frame[2] = 0x90;
  frame[3] = 0x00;
  frame.fill(0x55, 4);
  return Buffer.concat([header, frame]);
}

function junk(n) {
  return Buffer.alloc(n, 0x00);
}

function wavFile() {
  const fmt = Buffer.concat([
    Buffer.from("fmt "),
    Buffer.from([16, 0, 0, 0]),
    Buffer.from([1, 0, 1, 0, 0x44, 0xac, 0, 0, 0x88, 0x58, 1, 0, 2, 0, 16, 0]),
    Buffer.from("data"),
    Buffer.from([8, 0, 0, 0]),
    Buffer.from([0, 0, 0, 0, 0, 0, 0, 0]),
  ]);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(4 + fmt.length);
  return Buffer.concat([Buffer.from("RIFF"), size, Buffer.from("WAVE"), fmt]);
}

function m4aFile() {
  const b = Buffer.alloc(32);
  b.writeUInt32BE(32, 0);
  b.write("ftyp", 4);
  b.write("M4A ", 8);
  b.write("isom", 12);
  return b;
}

function zipFile() {
  const b = Buffer.alloc(600);
  b[0] = 0x50;
  b[1] = 0x4b;
  b[2] = 0x03;
  b[3] = 0x04;
  for (let i = 4; i < 600; i++) b[i] = (i * 37) % 256; // binary-ish body
  return b;
}

async function upload(files) {
  const fd = new FormData();
  for (const f of files) {
    fd.append("files", new Blob([f.buf], { type: f.mime }), f.name);
  }
  const res = await fetch(base + "/api/admin/audio", { method: "POST", body: fd });
  const data = await res.json();
  return { status: res.status, data };
}

let failures = 0;
function check(label, cond, extra = "") {
  if (cond) console.log("  PASS " + label);
  else {
    failures++;
    console.log("  FAIL " + label + (extra ? " — " + extra : ""));
  }
}

async function main() {
  const longName = `My Song (Final Mix) — birthday version ${"long".repeat(20)}.mp3`;

  console.log("0. snapshot pre-existing library (test isolation)");
  const before = await (await fetch(base + "/api/admin/audio")).json();
  const initialIds = new Set(before.library.map((t) => t.id));

  console.log("1. clean ID3 MP3, long/special name, unusual MIME (application/octet-stream)");
  const id3 = id3Mp3();
  let r = await upload([{ name: longName, mime: "application/octet-stream", buf: id3 }]);
  check("accepted", r.status === 200, JSON.stringify(r.data));
  let track = r.data.added?.[0];
  if (track) {
    check("display name keeps special chars", track.name.includes("(Final Mix)"), track.name);
    check("display name capped", track.name.length <= 200);
    const fileRes = await fetch(base + track.url);
    const bytes = Buffer.from(await fileRes.arrayBuffer());
    check("preview 200", fileRes.status === 200);
    check("content-type audio/mpeg", (fileRes.headers.get("content-type") || "").startsWith("audio/mpeg"), fileRes.headers.get("content-type"));
    check("original bytes preserved", sha256(bytes) === sha256(id3));
    var id1 = track.id;
  }

  console.log("2. MP3 with 200 bytes of junk before ID3");
  r = await upload([{ name: "junk-prefix.mp3", mime: "audio/mpeg", buf: Buffer.concat([junk(200), id3]) }]);
  check("accepted", r.status === 200, JSON.stringify(r.data));
  var id2 = r.data.added?.[0]?.id;

  console.log("3. MP3 with junk, no ID3, only frame sync (claims via .mp3)");
  const syncOnly = Buffer.concat([
    junk(150),
    Buffer.from([0xff, 0xf3, 0x90, 0x00]),
    Buffer.alloc(400, 0x44),
  ]);
  r = await upload([{ name: "sync only.mp3", mime: "", buf: syncOnly }]);
  check("accepted", r.status === 200, JSON.stringify(r.data));
  var id3t = r.data.added?.[0]?.id;

  console.log("4. UTF-8 BOM before ID3");
  r = await upload([
    { name: "bom.mp3", mime: "audio/mp3", buf: Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), id3]) },
  ]);
  check("accepted (audio/mp3 MIME)", r.status === 200, JSON.stringify(r.data));
  var id4 = r.data.added?.[0]?.id;

  console.log("5. WAV file");
  const wav = wavFile();
  r = await upload([{ name: "voice note (1).wav", mime: "audio/wav", buf: wav }]);
  check("accepted", r.status === 200, JSON.stringify(r.data));
  const wavTrack = r.data.added?.[0];
  if (wavTrack) {
    const wr = await fetch(base + wavTrack.url);
    check("wav preview content-type", (wr.headers.get("content-type") || "") === "audio/wav", wr.headers.get("content-type"));
    var id5 = wavTrack.id;
  }

  console.log("6. M4A (ftyp M4A brand)");
  r = await upload([{ name: "song.m4a", mime: "audio/mp4", buf: m4aFile() }]);
  check("accepted", r.status === 200, JSON.stringify(r.data));
  var id6 = r.data.added?.[0]?.id;

  console.log("7. no-extension name, MIME audio/mpeg, ID3 content");
  r = await upload([{ name: "birthday track", mime: "audio/mpeg", buf: id3 }]);
  check("accepted", r.status === 200, JSON.stringify(r.data));
  const noExt = r.data.added?.[0];
  if (noExt) {
    const nr = await fetch(base + noExt.url);
    check("stored as .mp3 with audio/mpeg", nr.headers.get("content-type") === "audio/mpeg" && noExt.url.endsWith(".mp3"), noExt.url);
    var id7 = noExt.id;
  }

  console.log("8. text file renamed .mp3 → clear error");
  r = await upload([
    { name: "not audio.mp3", mime: "audio/mpeg", buf: Buffer.from("Lorem ipsum dolor sit amet, this is plain text.") },
  ]);
  check("rejected", r.status === 422, String(r.status));
  check("clear message", /not a playable audio file/.test(r.data.error || ""), r.data.error);

  console.log("9. zip renamed .mp3 → clear error (signature blacklist)");
  r = await upload([{ name: "archive.mp3", mime: "", buf: zipFile() }]);
  check("rejected", r.status === 422, String(r.status));
  check("clear message", /not a playable audio file/.test(r.data.error || ""), r.data.error);

  console.log("10. empty file → empty-specific error");
  r = await upload([{ name: "empty.mp3", mime: "audio/mpeg", buf: Buffer.alloc(0) }]);
  check("rejected", r.status === 422, String(r.status));
  check("empty message", /the file is empty/.test(r.data.error || ""), r.data.error);

  console.log("11. library listing + cleanup");
  const list = await (await fetch(base + "/api/admin/audio")).json();
  check(
    "library has 7 new tracks on top of pre-existing",
    list.library.length === initialIds.size + 7,
    `${list.library.length} vs initial ${initialIds.size} + 7`,
  );
  for (const id of [id1, id2, id3t, id4, id5, id6, id7]) {
    if (!id) continue;
    const del = await fetch(base + "/api/admin/audio/" + id, { method: "DELETE" });
    if (!del.ok) check("delete " + id, false, String(del.status));
  }
  const list2 = await (await fetch(base + "/api/admin/audio")).json();
  check(
    "library restored to initial state after cleanup",
    list2.library.length === initialIds.size &&
      list2.library.every((t) => initialIds.has(t.id)),
    `${list2.library.length} vs initial ${initialIds.size}`,
  );

  console.log(failures === 0 ? "\nALL TESTS PASSED" : `\n${failures} FAILURES`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("SCRIPT FAIL", e);
  process.exit(1);
});
