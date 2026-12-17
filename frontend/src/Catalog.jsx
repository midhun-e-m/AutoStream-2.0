import { cover } from "./Gallery.jsx";
import React, { useState } from "react";
import { ArrowRight, CarFront } from "lucide-react";

export const gears = [
  "Manual (MT)",
  "Automatic (AT)",
  "Torque converter AT",
  "AMT",
  "AGS (AMT)",
  "iMT",
  "CVT",
  "IVT",
  "e-CVT",
  "DCT",
  "DSG",
  "Single-speed EV",
  "5-speed MT",
  "6-speed MT",
  "6-speed AT",
  "7-speed DCT",
  "7-speed DSG",
  "8-speed AT",
];
export const modelName = (c) =>
  c.make && c.model
    ? [c.make, c.model, c.model_year].filter(Boolean).join(" ")
    : c.title;
export function configuration(c) {
  const s = JSON.parse(c.specs || "{}");
  return (
    [
      ...new Set(
        [
          c.variant,
          s.fuel,
          s.engine,
          s.displacement && s.displacement + " cc",
          s.motor,
          s.battery && s.battery + " kWh",
          s.power && s.power + " kW",
          s.transmission,
          s.drive,
        ].filter(Boolean),
      ),
    ].join(" · ") || c.title
  );
}
export const sameModel = (a, b) =>
  modelName(a).toLowerCase() === modelName(b).toLowerCase();
export const label = (c) =>
  c.make ? modelName(c) + " · " + configuration(c) : c.title;
export const fits = (i) => (i.fits || String(i.car)).split(",").map(Number);
export function Models({ visible, cars }) {
  return visible
    .filter((c, index) => visible.findIndex((v) => sameModel(c, v)) === index)
    .map((c) => {
      const choices = cars.filter((v) => sameModel(v, c));
      const image = cover(c) || choices.map(cover).find(Boolean);
      const fuels = [
        ...new Set(
          choices.map((v) => JSON.parse(v.specs).fuel).filter(Boolean),
        ),
      ];
      return (
        <article key={c.id}>
          <a className="model-link" href={"#Car/" + c.id}>
            {image ? (
              <img src={image} alt="" />
            ) : (
              <div className="silhouette">
                <CarFront size={70} />
              </div>
            )}
            <section>
              <small>
                {choices.length} configuration{choices.length === 1 ? "" : "s"}
              </small>
              <h3>{modelName(c)}</h3>
              <p>{fuels.join(" · ") || c.details}</p>
              <strong>
                View details <ArrowRight size={18} />
              </strong>
            </section>
          </a>
        </article>
      );
    });
}
export function ModelPage({ car, cars, card }) {
  const choices = cars.filter((c) => sameModel(c, car));
  return (
    <>
      <a href="#Cars">← All cars</a>
      <h2>{modelName(car)}</h2>
      <div className="model-page">
        <aside className="panel">
          <h3>Available configurations</h3>
          <p>Select a trim, engine and gearbox to see compatible parts.</p>
          {choices.map((c) => (
            <a
              key={c.id}
              className={c.id === car.id ? "chosen" : ""}
              href={"#Car/" + c.id}
            >
              {configuration(c)}
            </a>
          ))}
        </aside>
        {card(car)}
      </div>
    </>
  );
}
export function Orders({ orders, action, money }) {
  const [status, set] = useState("All");
  const [term, search] = useState("");
  const results = orders.filter(
    (o) =>
      (status === "All" || status === o.status) &&
      [o.title, o.name, "#" + o.id, o.address]
        .join(" ")
        .toLowerCase()
        .includes(term.toLowerCase()),
  );
  const sum = (rows) => money(rows.reduce((n, o) => n + Number(o.total), 0));
  const metrics = {
    Orders: orders.length,
    Units: orders.reduce((n, o) => n + o.qty, 0),
    "Booked value": sum(orders),
    "Delivered value": sum(orders.filter((o) => o.status === "Delivered")),
  };
  const next = { Confirmed: "Packed", Packed: "Shipped", Shipped: "Delivered" };
  return (
    <>
      <div className="bar">
        <h2>Orders</h2>
        <a className="btn" href="#Admin">
          Catalog studio
        </a>
      </div>
      <p>
        All time · Cash on delivery · Each ordered part is tracked separately.
      </p>
      <div className="metrics">
        {Object.entries(metrics).map(([name, n]) => (
          <div className="panel" key={name}>
            <small>{name}</small>
            <h3>{n}</h3>
          </div>
        ))}
      </div>
      <div className="bar">
        <input
          type="search"
          placeholder="Order, customer or part"
          value={term}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Order status"
          value={status}
          onChange={(e) => set(e.target.value)}
        >
          {["All", ...Object.keys(next), "Delivered"].map((s) => (
            <option key={s} value={s}>
              {s} ({orders.filter((o) => s === "All" || o.status === s).length})
            </option>
          ))}
        </select>
      </div>
      {!results.length && <p>No matching orders.</p>}
      {results.map((o) => (
        <div className="panel" key={o.id}>
          <small>
            #{o.id} · {o.status} · {new Date(o.created).toLocaleString("en-IN")}
          </small>
          <h3>
            {o.title} × {o.qty} · {money(o.total)}
          </h3>
          <p>
            {o.name} · {o.address}
          </p>
          {next[o.status] && (
            <button
              onClick={() => action("orders/" + o.id, { status: o.status })}
            >
              Mark {next[o.status]}
            </button>
          )}
        </div>
      ))}
    </>
  );
}
