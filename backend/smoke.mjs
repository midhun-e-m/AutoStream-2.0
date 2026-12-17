// Run only on a disposable database. Creates a user, demo records, and an order.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
const base = "http://127.0.0.1:5173/api/";
const title = "Smoke-" + randomUUID();
let cookie = "";
async function call(path, data, status = 200) {
  const multipart = data instanceof FormData;
  const res = await fetch(base + path, {
    headers: {
      cookie,
      "X-AutoStream": "1",
      ...(!multipart && { "Content-Type": "application/json" }),
    },
    method: data ? "POST" : "GET",
    body: multipart ? data : JSON.stringify(data),
  });
  if (res.headers.has("set-cookie"))
    cookie = res.headers.get("set-cookie").split(";")[0];
  const text = await res.text();
  assert.equal(res.status, status, path + " " + text.slice(0, 150));
  return text && JSON.parse(text);
}
console.log(title);
const vehicle = { make: "Test", model: title, variant: "Sport", model_year: "2025" };
const account = {
  email: title + "@example.invalid",
  password: randomUUID(),
  name: title,
};
await call("register", account);
await call("login", account);
await call("drafts", undefined, 403);
const customer = cookie;
cookie = "";
await call("login", {
  email: "admin@autostream.local",
  password: readFileSync(".env", "utf8").match(/ADMIN_PASSWORD=(\S+)/)[1],
});
const admin = cookie;
await call("drafts", { ...vehicle, kind: "Car", source: "http://localhost/" }, 400);
async function publish(kind, car) {
  const data = { ...vehicle, kind, title, details: "test", car, price: "50", stock: "1" };
  await call("drafts", data);
  const draft = (await call("drafts")).find((r) => r.title.includes(title) && r.kind === kind);
  assert(!(await call("items")).some((r) => r.id === draft.id));
  await call("publish/" + draft.id, data);
  assert((await call("items")).some((r) => r.id === draft.id));
  return draft.id;
}
const car = await publish("Car"),
  part = await publish("Part", car);
console.log("Permissions, URL guard and publication passed");
cookie = customer;
await call("cart/" + part, { qty: 2 }, 400);
await call("cart/" + part, { qty: 1 });
await call("checkout", { address: title });
const order = (await call("orders"))[0];
assert.equal(order.total, 50);
assert.equal((await call("cart")).length, 0);
await call("orders/" + order.id, { status: "Confirmed" }, 403);
await call("discussion", { title, details: "test", car });
const parent = (await call("items")).find(
  (i) => i.kind === "Topic" && i.title === title,
).id;
await call("discussion", { parent, details: "test reply", car });
console.log("Checkout, stock and discussions passed");
if (process.argv[2]) {
  const form = new FormData();
  form.set("title", title);
  form.set("car", car);
  form.set("details", "test");
  form.set(
    "file",
    new Blob([readFileSync(process.argv[2])], { type: "video/mp4" }),
    "sample.mp4",
  );
  await call("guides", form);
  const guide = (await call("items")).find(
    (i) => i.kind === "Guide" && i.car === car,
  );
  const range = await fetch(base + "video/" + guide.id, {
    headers: { Range: "bytes=0-99" },
  });
  assert.equal(range.status, 206);
  assert.equal((await range.arrayBuffer()).byteLength, 100);
  console.log("Video upload and playback range passed");
}
cookie = admin;
await call("orders/" + order.id, { status: "Confirmed" });
assert.equal(
  (await call("orders")).find((r) => r.id === order.id).status,
  "Packed",
);
console.log("Order tracking passed");
