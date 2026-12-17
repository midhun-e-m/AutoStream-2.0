import { Gallery, PhotoEditor } from "./Gallery.jsx";
import { adminPages, resolvePage } from "./navigation.js";
import {
  Models,
  ModelPage,
  Orders,
  gears,
  label,
  fits,
  configuration,
} from "./Catalog.jsx";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Gauge,
  ShoppingCart,
  Search,
  ChevronRight,
  User,
  PlayCircle,
  Wrench,
  MessagesSquare,
  CarFront,
  ArrowRight,
  Plus,
  Trash2,
} from "lucide-react";
import "@fontsource/poppins/400.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "./style.css";

async function api(path, data) {
  const upload = data instanceof FormData;
  const response = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: {
            "X-AutoStream": "1",
            ...(!upload && { "Content-Type": "application/json" }),
          },
          body: upload ? data : JSON.stringify(data),
        }
      : {},
  );
  const body = await response.json().catch(() => null);
  if (!response.ok)
    throw Error(
      body?.message ||
        body?.error ||
        "Request failed (" + response.status + ")",
    );
  return body;
}
const money = (n) => "₹" + Number(n).toLocaleString("en-IN");
const tabs = {
  Cars: CarFront,
  "Spare parts": Wrench,
  "Repair guides": PlayCircle,
  Community: MessagesSquare,
};
const kinds = {
  Cars: "Car",
  "Spare parts": "Part",
  "Repair guides": "Guide",
  Community: "Topic",
};
const route = () => decodeURIComponent(location.hash.slice(1)) || "Cars";
function Form({ onSave, children, label, upload = false }) {
  const [busy, set] = useState(false),
    [error, fail] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        set(true);
        fail("");
        try {
          await onSave(upload ? data : Object.fromEntries(data));
          form.reset();
        } catch (err) {
          fail(err.message);
        } finally {
          set(false);
        }
      }}
    >
      {children}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>
        {busy
          ? upload && label.includes("Groq")
            ? "Reading source and generating drafts…"
            : "Working…"
          : label}
      </button>
    </form>
  );
}
const input = (name, placeholder, type = "text", extra = {}) => (
  <input
    required
    name={name}
    aria-label={placeholder}
    placeholder={placeholder}
    type={type}
    {...extra}
  />
);
const details = (placeholder, extra = {}) => (
  <textarea
    required
    aria-label={placeholder}
    name="details"
    placeholder={placeholder}
    {...extra}
  />
);
const makes = [
  "Abarth",
  "Acura",
  "Alfa Romeo",
  "Alpine",
  "Aston Martin",
  "Audi",
  "Bajaj",
  "Bentley",
  "BMW",
  "Bugatti",
  "Buick",
  "BYD",
  "Cadillac",
  "Changan",
  "Chery",
  "Chevrolet",
  "Chrysler",
  "Citroën",
  "CUPRA",
  "Dacia",
  "Daewoo",
  "Daihatsu",
  "Datsun",
  "Denza",
  "Dodge",
  "DS Automobiles",
  "Ferrari",
  "Fiat",
  "Force Motors",
  "Ford",
  "Geely",
  "Genesis",
  "GMC",
  "GWM",
  "Haval",
  "Hindustan Motors",
  "Honda",
  "Hongqi",
  "Hummer",
  "Hyundai",
  "INEOS",
  "Infiniti",
  "Isuzu",
  "Jaguar",
  "Jeep",
  "JSW",
  "Kia",
  "Koenigsegg",
  "Lamborghini",
  "Lancia",
  "Land Rover",
  "Leapmotor",
  "Lexus",
  "Li Auto",
  "Lincoln",
  "Lotus",
  "Lucid",
  "Mahindra",
  "Maruti Suzuki",
  "Maserati",
  "Maybach",
  "Mazda",
  "McLaren",
  "Mercedes-AMG",
  "Mercedes-Benz",
  "Mercedes-Maybach",
  "MG",
  "MINI",
  "Mitsubishi",
  "NIO",
  "Nissan",
  "Opel",
  "Pagani",
  "Peugeot",
  "Polestar",
  "Porsche",
  "Premier",
  "Proton",
  "Ram",
  "Renault",
  "Rivian",
  "Rolls-Royce",
  "SEAT",
  "Škoda",
  "Smart",
  "SsangYong",
  "Subaru",
  "Suzuki",
  "Tata",
  "Tesla",
  "Toyota",
  "Vauxhall",
  "VinFast",
  "Volkswagen",
  "Volvo",
  "Xiaomi",
  "XPeng",
  "Zeekr",
];
function CarFields({ draft = {} }) {
  return (
    <div className="vehicle-fields">
      <label>
        Make
        {input("make", "Choose or type a make", "text", {
          list: "makes",
          maxLength: 50,
          defaultValue: draft.make || "",
        })}
      </label>
      <label>
        Model
        {input("model", "e.g. Swift", "text", {
          maxLength: 60,
          defaultValue: draft.model || "",
        })}
      </label>
      <label>
        Variant
        {input("variant", "e.g. ZXi+ AMT", "text", {
          maxLength: 80,
          defaultValue: draft.variant || "",
        })}
      </label>
      <label>
        Model year
        {input("model_year", "e.g. 2025", "number", {
          min: 1886,
          max: new Date().getFullYear() + 2,
          defaultValue: draft.model_year || "",
        })}
      </label>
    </div>
  );
}
function Specifications({ schema, draft = {}, display = false }) {
  const values = JSON.parse(draft.specs || "{}");
  const [fuel, setFuel] = useState(values.fuel || "");
  const fields = schema.fields.filter((f) => {
    if (display) return values[f.key];
    if (!fuel) return true;
    if (f.scope === "engine") return fuel !== "Electric";
    if (f.scope === "electric")
      return fuel === "Electric" || fuel.toLowerCase().includes("hybrid");
    if (f.scope === "gas") return ["CNG", "LPG"].includes(fuel);
    return true;
  });
  if (!fields.length) return null;
  const groups = [...new Set(fields.map((f) => f.group))];
  if (display)
    return (
      <details open className="spec-table">
        <summary>Specifications · {fields.length}</summary>
        {groups.map((group) => (
          <div key={group}>
            <h4>{group}</h4>
            <dl>
              {fields
                .filter((f) => f.group === group)
                .map((f) => (
                  <div key={f.key}>
                    <dt>{f.label}</dt>
                    <dd>
                      {values[f.key]} {f.unit}
                    </dd>
                  </div>
                ))}
            </dl>
          </div>
        ))}
      </details>
    );
  return (
    <div className="spec-editor">
      {groups.map((group) => (
        <details
          key={group}
          open={
            group === "Powertrain" ||
            fields.some((f) => f.group === group && values[f.key])
          }
        >
          <summary>{group}</summary>
          <div className="vehicle-fields">
            {fields
              .filter((f) => f.group === group)
              .map((f) => (
                <label key={f.key}>
                  {f.label}
                  {f.unit && " (" + f.unit + ")"}
                  {f.type === "choice" ? (
                    <select
                      name={f.key}
                      value={fuel}
                      onChange={(e) => setFuel(e.target.value)}
                    >
                      <option value="">Choose fuel type</option>
                      {schema.fuels.map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      name={f.key}
                      list={f.key === "transmission" ? "gearboxes" : undefined}
                      defaultValue={values[f.key] || ""}
                      type={f.type === "text" ? "text" : "number"}
                      maxLength={180}
                      min={
                        f.key === "airbags"
                          ? 0
                          : f.type === "count"
                            ? 1
                            : 0.0001
                      }
                      step={f.type === "count" ? 1 : 0.0001}
                      max={f.type === "count" ? 999 : 9999999.9999}
                      placeholder={f.unit || "Optional"}
                    />
                  )}
                </label>
              ))}
          </div>
        </details>
      ))}
    </div>
  );
}
function App() {
  const [inventory, setInventory] = useState("Part");
  const [mode, setMode] = useState("AI · Web");
  const [base, setBase] = useState("");
  const [notice, notify] = useState("");
  const [schema, setSchema] = useState({ fields: [], fuels: [] });
  const [revision, bump] = useState(0);
  const [requested, go] = useState(route),
    [me, setMe] = useState(null),
    [items, setItems] = useState([]),
    [cart, setCart] = useState([]),
    [orders, setOrders] = useState([]),
    [drafts, setDrafts] = useState([]);
  const [query, search] = useState(""),
    [selected, choose] = useState(""),
    [error, fail] = useState(""),
    [ready, setReady] = useState(false),
    [kind, setKind] = useState("Car");
  const page = resolvePage(requested, me);
  useEffect(() => {
    if (ready && me && page !== requested) {
      history.replaceState(null, "", "#" + page);
      go(page);
      choose("");
      search("");
    }
  }, [ready, me, page, requested]);
  async function refresh() {
    try {
      const user = await api("me");
      setMe(user);
      const [all, basket, history, pending, definitions] = await Promise.all([
        api("items"),
        user && !user.admin ? api("cart") : [],
        user ? api("orders") : [],
        user?.admin ? api("drafts") : [],
        api("spec-fields"),
      ]);
      setSchema(definitions);
      setItems(all);
      setCart(basket);
      setOrders(history);
      setDrafts(pending);
      fail("");
    } catch (err) {
      fail(
        "Cannot load AutoStream. Check Spring Boot and PostgreSQL. " +
          err.message,
      );
    } finally {
      setReady(true);
    }
  }
  useEffect(() => {
    refresh();
    function change() {
      go(route());
      search("");
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  async function save(path, data = {}, next) {
    const result = await api(path, data);
    await refresh();
    if (path === "login" && result.admin) {
      setMode("AI · Web");
      setKind("Car");
      setBase("");
      notify("");
      next = "Admin";
    }
    if (next) location.hash = next;
  }
  const action = (...args) =>
    save(...args).catch((e) => {
      fail(e.message);
      window.scrollTo(0, 0);
    });
  const cars = items.filter((i) => i.kind === "Car");
  const vehicle = (id) => cars.find((c) => c.id === +id);
  const options = cars.map((c) => (
    <option key={c.id} value={c.id}>
      {label(c)}
    </option>
  ));
  const picker = (
    <select name="car" aria-label="Car" required defaultValue={selected}>
      <option value="">Select car and variant</option>
      {options}
    </select>
  );
  const sign = (
    <a className="btn" href="#Login">
      Sign in to continue
    </a>
  );
  function card(i) {
    const replies = items.filter((r) => r.parent === i.id);
    const car = vehicle(i.car);
    return (
      <article key={i.id}>
        <Gallery key={i.photos || "empty"} item={i} />
        {i.kind === "Guide" && (
          <video controls preload="metadata" src={"/api/video/" + i.id} />
        )}
        <section>
          <small>
            {i.kind === "Part"
              ? fits(i).map(vehicle).filter(Boolean).map(label).join(" / ")
              : car
                ? label(car)
                : "Specifications"}{" "}
            {i.name && " · " + i.name}
          </small>
          <h3>{i.kind === "Car" ? configuration(i) : i.title}</h3>
          {i.details && <p>{i.details}</p>}
          {me?.admin && (
            <details>
              <summary>Manage photos</summary>
              <Form
                upload
                label="Save photos"
                key={i.photos || "new"}
                onSave={(data) => save("gallery/" + i.id, data)}
              >
                <PhotoEditor item={i} />
              </Form>
            </details>
          )}
          {i.kind === "Car" && (
            <Specifications schema={schema} draft={i} display />
          )}
          {i.source && (
            <a
              className="source"
              target="_blank"
              rel="noreferrer"
              href={i.source}
            >
              Manufacturer source ↗
            </a>
          )}
          {i.kind === "Car" && !me?.admin && (
            <div className="links">
              {Object.entries(tabs)
                .slice(1)
                .map(([t, Icon]) => (
                  <a
                    key={t}
                    href={"#" + t}
                    onClick={() => choose(String(i.id))}
                  >
                    <Icon size={17} />
                    {t}
                    <ChevronRight size={16} />
                  </a>
                ))}
            </div>
          )}
          {i.kind === "Part" && (
            <>
              <h3>
                {money(i.price)} <small> · {i.stock} in stock</small>
              </h3>
              {me?.admin ? null : !me ? (
                sign
              ) : (
                <button
                  disabled={!i.stock}
                  onClick={() =>
                    action(
                      "cart/" + i.id,
                      {
                        qty: 1 + (cart.find((r) => r.part === i.id)?.qty || 0),
                      },
                      "Cart",
                    )
                  }
                >
                  <Plus /> Add to cart
                </button>
              )}
              {me?.admin && (
                <Form label="Restock" onSave={(d) => save("stock/" + i.id, d)}>
                  {input("qty", "Units to add", "number", { min: 1 })}
                </Form>
              )}
            </>
          )}
          {["Guide", "Topic"].includes(i.kind) && (
            <details>
              <summary>{replies.length} replies · Join discussion</summary>
              {replies.reverse().map((r) => (
                <p key={r.id}>
                  <b>{r.name}</b>
                  <br />
                  {r.details}
                </p>
              ))}
              {me ? (
                <Form
                  label="Reply"
                  onSave={(d) =>
                    save("discussion", { ...d, car: i.car, parent: i.id })
                  }
                >
                  {details("Your reply")}
                </Form>
              ) : (
                sign
              )}
            </details>
          )}
        </section>
      </article>
    );
  }
  const visible = items.filter(
    (i) =>
      i.kind === (page === "Inventory" ? inventory : kinds[page]) &&
      (page === "Cars" ||
        !selected ||
        (i.kind === "Part"
          ? fits(i).includes(+selected)
          : i.kind === "Car"
            ? i.id === +selected
            : i.car === +selected)) &&
      [
        i.title,
        i.details,
        ...Object.values(JSON.parse(i.specs || "{}")),
        ...(i.kind === "Part"
          ? fits(i).map(vehicle).filter(Boolean).map(label)
          : [vehicle(i.car)?.title]),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const guide = page === "Repair guides";
  if (!ready) return <main>Loading AutoStream…</main>;
  return (
    <>
      <header>
        <nav>
          <a className="brand" href={me?.admin ? "#Admin" : "#Cars"}>
            <Gauge />
            Auto<span>Stream</span>
          </a>
          <div className="tabs">
            {(me?.admin ? adminPages : Object.keys(tabs)).map((t) => (
              <a
                className={page === t ? "active" : ""}
                key={t}
                href={"#" + t}
                onClick={() => choose("")}
              >
                {t === "Admin" ? "Catalog" : t}
              </a>
            ))}
          </div>
          {me?.admin ? (
            <button onClick={() => action("logout", {}, "Login")}>
              Sign out
            </button>
          ) : (
            <>
              <a href="#Cart" aria-label="Cart">
                <ShoppingCart />
                {cart.reduce((s, r) => s + r.qty, 0) || ""}
              </a>
              <a className="btn" href={me ? "#Account" : "#Login"}>
                <User size={17} />
                {me ? "Account" : "Sign in"}
              </a>
            </>
          )}
        </nav>
      </header>
      <main
        key={page}
        className={page === "Admin" ? "catalog-studio" : undefined}
      >
        {error && (
          <p role="alert">
            {error} <button onClick={refresh}>Reload</button>
          </p>
        )}
        {page === "Cars" && (
          <div className="hero">
            <div>
              <small>THE AUTOSTREAM GARAGE</small>
              <h1>
                Know your car<span>.</span>
              </h1>
              <p>
                Explore specs, find matching parts and learn from other owners.
              </p>
              <a className="btn" href="#Spare parts" onClick={() => choose("")}>
                Browse parts <ArrowRight />
              </a>
            </div>
          </div>
        )}
        {page.startsWith("Car/") &&
          (vehicle(page.slice(4)) ? (
            <ModelPage car={vehicle(page.slice(4))} cars={cars} card={card} />
          ) : (
            <p>{ready ? "Car unavailable" : "Loading…"}</p>
          ))}
        {page === "Inventory" && me?.admin && (
          <>
            <div className="bar">
              <h2>Inventory</h2>
              <select
                aria-label="Inventory type"
                value={inventory}
                onChange={(e) => {
                  setInventory(e.target.value);
                  choose("");
                  search("");
                }}
              >
                <option value="Part">Spare parts</option>
                <option value="Car">Cars</option>
              </select>
              <select
                aria-label="Filter inventory by configuration"
                value={selected}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="">All configurations</option>
                {options}
              </select>
              <label>
                <Search size={19} />
                <input
                  type="search"
                  placeholder="Search inventory"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
            </div>
            <div className="grid">{visible.map(card)}</div>
            {!visible.length && <p>No matching items.</p>}
          </>
        )}
        {page === "Orders" && me?.admin && (
          <Orders orders={orders} action={action} money={money} />
        )}
        {kinds[page] && (
          <>
            <div className="bar">
              <h2>{page === "Cars" ? "Explore cars" : page}</h2>
              {page !== "Cars" && (
                <select
                  aria-label="Filter by model"
                  value={selected}
                  onChange={(e) => choose(e.target.value)}
                >
                  <option value="">All cars</option>
                  {options}
                </select>
              )}
              <label>
                <Search size={19} />
                <input
                  type="search"
                  placeholder={"Search " + page.toLowerCase()}
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
            </div>
            {(guide || page === "Community") && (
              <details className="panel">
                <summary>
                  {guide ? "Upload a repair guide" : "Start a discussion"}
                </summary>
                {me ? (
                  <Form
                    upload={guide}
                    label="Publish"
                    onSave={(d) => save(guide ? "guides" : "discussion", d)}
                  >
                    {picker}
                    {input("title", "Title")}
                    {details(
                      guide
                        ? "Describe the repair"
                        : "What’s happening with your car?",
                    )}
                    {guide &&
                      input("file", "MP4 up to 200 MB", "file", {
                        accept: "video/mp4",
                      })}
                    {guide && <small>MP4 · up to 200 MB</small>}
                  </Form>
                ) : (
                  sign
                )}
              </details>
            )}
            <div className={page === "Community" ? "feed" : "grid"}>
              {page === "Cars" ? (
                <Models cars={cars} visible={visible} />
              ) : (
                visible.map(card)
              )}
            </div>
            {!visible.length && <p>{ready ? "No matches yet." : "Loading…"}</p>}
          </>
        )}
        {["Login", "Register"].includes(page) && (
          <article className="auth">
            <section>
              <h2>{page === "Login" ? "Sign in" : "Create account"}</h2>
              <Form
                label={page === "Login" ? "Sign in" : "Register"}
                onSave={async (d) => {
                  if (page === "Register") await api("register", d);
                  await save("login", d, "Cars");
                }}
              >
                {page === "Register" && input("name", "Display name")}
                {input("email", "Email", "email")}
                {input(
                  "password",
                  "Password · minimum 10 characters",
                  "password",
                  { minLength: 10, maxLength: 72 },
                )}
              </Form>
              <a href={page === "Login" ? "#Register" : "#Login"}>
                {page === "Login" ? "Create account" : "Back to sign in"}
              </a>
            </section>
          </article>
        )}
        {page === "Cart" && (
          <>
            <h2>Your cart</h2>
            {!me ? (
              sign
            ) : cart.length === 0 ? (
              <p>Your cart is empty.</p>
            ) : (
              <>
                {cart.map((r) => (
                  <div className="panel bar" key={r.part}>
                    <strong>
                      {r.title} · {money(r.price * r.qty)}
                    </strong>
                    <button
                      onClick={() =>
                        action("cart/" + r.part, { qty: r.qty - 1 })
                      }
                    >
                      −
                    </button>
                    {r.qty}
                    <button
                      onClick={() =>
                        action("cart/" + r.part, { qty: r.qty + 1 })
                      }
                    >
                      +
                    </button>
                    <button
                      aria-label="Remove"
                      onClick={() => action("cart/" + r.part, { qty: 0 })}
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
                <Form
                  label={
                    "Place order · Cash on delivery · " +
                    money(cart.reduce((a, r) => a + r.price * r.qty, 0))
                  }
                  onSave={(d) => save("checkout", d, "Account")}
                >
                  <textarea
                    required
                    name="address"
                    placeholder="Delivery address and phone"
                  />
                </Form>
              </>
            )}
          </>
        )}
        {page === "Account" && me && (
          <>
            <div className="bar">
              <h2>{me.name}</h2>
              <button onClick={() => action("logout", {}, "Cars")}>
                Sign out
              </button>
            </div>
            <h3>My orders</h3>
            {!orders.length && <p>No orders yet.</p>}
            {orders.map((o) => (
              <div className="panel" key={o.id}>
                <small>
                  #{o.id} · {o.status}
                </small>
                <h3>
                  {o.title} × {o.qty} · {money(o.total)}
                </h3>
                <p>
                  {o.name} · {o.address}
                </p>
              </div>
            ))}
          </>
        )}
        {page === "Admin" && me?.admin && (
          <>
            <h2>Catalog studio</h2>
            <datalist id="makes">
              {makes.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
            <datalist id="gearboxes">
              {gears.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
            <a href="#Orders">
              Orders · {orders.length} total ·{" "}
              {orders.filter((o) => o.status !== "Delivered").length} active →
            </a>
            <div className="panel">
              <h3>New draft</h3>
              <div className="modes">
                {["AI · Web", "AI · File", "Manual"].map((m) => (
                  <button
                    key={m}
                    aria-pressed={mode === m}
                    onClick={() => {
                      setMode(m);
                      notify("");
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <Form
                key={mode + revision}
                upload
                label={
                  mode === "Manual"
                    ? "Create draft"
                    : "Generate drafts with Groq"
                }
                onSave={async (d) => {
                  if (mode === "Manual") {
                    await save(
                      "drafts",
                      d.has("photos") ? d : Object.fromEntries(d),
                    );
                    notify("Draft added to the review queue.");
                  } else {
                    const n = await api("imports", d);
                    await refresh();
                    notify(
                      n +
                        " drafts added for review. Check the evidence for each configuration.",
                    );
                  }
                  bump((n) => n + 1);
                }}
              >
                <select
                  aria-label="Draft type"
                  name="kind"
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                >
                  <option>Car</option>
                  <option>Part</option>
                </select>
                {kind === "Part" && picker}
                {mode === "Manual" ? (
                  <>
                    {kind === "Car" ? (
                      <>
                        <select
                          aria-label="Add configuration"
                          value={base}
                          onChange={(e) => setBase(e.target.value)}
                        >
                          <option value="">New model</option>
                          {cars
                            .filter((c) => c.make)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                Add option to {label(c)}
                              </option>
                            ))}
                        </select>
                        <CarFields key={base} draft={vehicle(base)} />
                        <Specifications schema={schema} key={"spec" + base} />
                      </>
                    ) : (
                      input("title", "Part name and number")
                    )}
                    {details(
                      kind === "Car" ? "Additional notes" : "Part description",
                      { required: kind === "Part" },
                    )}
                    <PhotoEditor key={kind + base} />
                  </>
                ) : (
                  <>
                    <p>
                      Groq extracts up to 15 drafts from the selected source.
                      Groq receives text excerpts and images of up to two
                      scanned PDF pages per import. Only use documents you can
                      share with Groq. Confirm every fitment and specification
                      before publishing.
                    </p>
                    {input(
                      "target",
                      kind === "Car"
                        ? "Optional focus, e.g. 2025 Creta, all engines and gearboxes"
                        : "Optional part name or OEM number",
                      "text",
                      { required: false, maxLength: 200 },
                    )}
                    <label>
                      PDF pages (optional)
                      {input("pages", "e.g. 10, 11 or 10-11", "text", {
                        required: false,
                        maxLength: 40,
                      })}
                    </label>
                    <small>
                      For scans, select up to two pages. Leave blank to
                      prioritize text-heavy pages automatically. Include the
                      model name in the focus field.
                    </small>
                    {mode === "AI · Web" ? (
                      input(
                        "source",
                        "Official manufacturer HTML or PDF URL",
                        "url",
                      )
                    ) : (
                      <label>
                        PDF (including scans), TXT or CSV · 10 MB max
                        {input("file", "Brochure", "file", {
                          accept: ".pdf,.txt,.csv",
                        })}
                      </label>
                    )}
                  </>
                )}
              </Form>
              {notice && <p role="status">{notice}</p>}
            </div>
            <h2>Review queue · {drafts.length}</h2>
            {drafts.map((d) => (
              <div className="panel" key={d.id}>
                <small>
                  {d.kind} ·{" "}
                  {vehicle(d.car) ? label(vehicle(d.car)) : configuration(d)}
                </small>
                {d.evidence && (
                  <details>
                    <summary>Review source excerpts</summary>
                    {d.source && (
                      <a
                        className="source"
                        href={d.source}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {d.source}
                      </a>
                    )}
                    <p>{d.evidence}</p>
                  </details>
                )}
                <Form
                  upload
                  label="Approve and publish"
                  onSave={(data) =>
                    save(
                      "publish/" + d.id,
                      data.has("photos") || d.photos
                        ? data
                        : Object.fromEntries(data),
                    )
                  }
                >
                  {d.kind === "Car" ? (
                    <>
                      {!d.make && <p>Original name: {d.title}</p>}
                      <CarFields draft={d} />
                      <Specifications draft={d} schema={schema} />
                    </>
                  ) : (
                    input("title", "Name", "text", { defaultValue: d.title })
                  )}
                  {details("Verified details", {
                    required: d.kind !== "Car",
                    defaultValue: d.details,
                    rows: 9,
                  })}
                  <PhotoEditor item={d} />
                  {input("image", "Optional HTTPS image URL", "url", {
                    required: false,
                  })}
                  {d.kind === "Part" && (
                    <>
                      <details>
                        <summary>Also fits other configurations</summary>
                        <p>
                          Only select verified matches. They will share this
                          part’s stock.
                        </p>
                        {cars
                          .filter((c) => c.id !== d.car)
                          .map((c) => (
                            <label key={c.id}>
                              <input
                                type="checkbox"
                                name={"fit_" + c.id}
                                value={c.id}
                              />
                              {label(c)}
                            </label>
                          ))}
                      </details>
                      {input("price", "Price in INR", "number", {
                        step: 0.01,
                        min: 0.01,
                      })}
                      {input("stock", "Available units", "number", { min: 0 })}
                    </>
                  )}
                  <label>
                    <input required type="checkbox" /> I verified these details
                  </label>
                </Form>
                <button
                  className="secondary"
                  onClick={() => action("reject/" + d.id)}
                >
                  Reject
                </button>
              </div>
            ))}
          </>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
