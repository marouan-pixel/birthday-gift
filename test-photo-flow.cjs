const fs = require("fs");
const base = "http://localhost:3100";

async function main() {
  // 1. upload
  const fd = new FormData();
  fd.append("files", new Blob([fs.readFileSync("test-photo.jpg")], { type: "image/jpeg" }), "test-photo.jpg");
  const up = await fetch(base + "/api/admin/photos", { method: "POST", body: fd });
  const upData = await up.json();
  if (!up.ok) throw new Error("upload: " + JSON.stringify(upData));
  const photo = upData.settings.photos[0];
  console.log("uploaded", photo.id, photo.url);

  // 2. caption
  const cap = await fetch(`${base}/api/admin/photos/${photo.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ caption: "Sunset test" }),
  });
  const capData = await cap.json();
  console.log("caption:", cap.ok, capData.settings?.photos?.[0]?.caption);

  // 3. fetch the photo file (local storage URL)
  const head = await fetch(base + photo.url);
  console.log("photo file:", head.status, head.headers.get("content-type"));

  // 4. replace with a second image
  const sharp = require("sharp");
  const png = await sharp({ create: { width: 640, height: 480, channels: 3, background: { r: 60, g: 100, b: 220 } } }).png().toBuffer();
  const fd2 = new FormData();
  fd2.append("files", new Blob([png], { type: "image/png" }), "replacement.png");
  const rep = await fetch(`${base}/api/admin/photos/${photo.id}/replace`, { method: "POST", body: fd2 });
  const repData = await rep.json();
  const newUrl = repData.settings?.photos?.[0]?.url;
  console.log("replace:", rep.ok, "newUrl differs:", newUrl !== photo.url, "caption kept:", repData.settings?.photos?.[0]?.caption);
  const oldHead = await fetch(base + photo.url);
  const newHead = await fetch(base + newUrl);
  console.log("old file gone:", oldHead.status === 404, "new file ok:", newHead.status === 200, newHead.headers.get("content-type"));

  // 5. reorder (single photo — just verify endpoint)
  const re = await fetch(base + "/api/admin/photos/reorder", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids: [photo.id] }),
  });
  console.log("reorder:", re.ok);

  // 6. delete
  const del = await fetch(`${base}/api/admin/photos/${photo.id}`, { method: "DELETE" });
  const delData = await del.json();
  console.log("delete:", del.ok, "count now:", delData.settings.photos.length);
  const goneHead = await fetch(base + newUrl);
  console.log("file removed:", goneHead.status === 404);
}

main().catch((e) => {
  console.error("FAIL", e.message);
  process.exit(1);
});
