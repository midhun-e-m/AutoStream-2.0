import React, { useState, useRef, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  X,
  Images,
  Expand,
  Trash2,
} from "lucide-react";
import "./gallery.css";

const ids = (item) => item?.photos?.split(",") || [];
const url = (id) => "/api/photos/" + id;
export const cover = (item) =>
  ids(item).length ? url(ids(item)[0]) : item.image;

function Preview({ entry }) {
  const [src, set] = useState(entry.id ? url(entry.id) : "");
  useEffect(() => {
    if (!entry.file) return;
    const local = URL.createObjectURL(entry.file);
    set(local);
    return () => URL.revokeObjectURL(local);
  }, [entry]);
  return src ? <img src={src} alt="" /> : null;
}

export function PhotoEditor({ item }) {
  const root = useRef(null);
  const [entries, set] = useState(() => ids(item).map((id) => ({ id })));
  const [error, fail] = useState("");
  useEffect(() => {
    const form = root.current.closest("form");
    function attach({ formData }) {
      formData.set("previousPhotos", item?.photos || "");
      formData.set("photoOrder", entries.map((e) => e.id || "new").join(","));
      entries.forEach((e) => {
        if (e.file) formData.append("photos", e.file);
      });
    }
    form.addEventListener("formdata", attach);
    return () => form.removeEventListener("formdata", attach);
  }, [entries, item]);
  function select(event) {
    const files = Array.from(event.target.files);
    event.target.value = "";
    if (!files.length) return;
    if (files.length + entries.length > 10)
      return fail("Choose up to 10 photos in total.");
    if (
      files.some(
        (f) =>
          !["image/jpeg", "image/png"].includes(f.type) || f.size > 8388608,
      )
    )
      return fail("Choose JPEG or PNG files up to 8 MB each.");
    fail("");
    set([
      ...entries,
      ...files.map((file) => ({ file, key: crypto.randomUUID() })),
    ]);
  }
  function move(index, delta) {
    const copy = [...entries];
    copy.splice(index + delta, 0, copy.splice(index, 1)[0]);
    set(copy);
  }
  return (
    <div className="photo-editor" ref={root}>
      <label className="photo-add">
        <Images size={20} />
        Add photos · {entries.length}/10
        <input
          type="file"
          accept="image/jpeg,image/png"
          multiple
          onChange={select}
          disabled={entries.length === 10}
        />
      </label>
      <p>JPEG or PNG · 8 MB each · First photo is the cover.</p>
      {error && <p role="alert">{error}</p>}
      <div className="photo-list">
        {entries.map((entry, n) => (
          <div key={entry.id || entry.key}>
            <Preview entry={entry} />
            {n === 0 && <b>Cover</b>}
            <div>
              <button
                type="button"
                aria-label="Move earlier"
                disabled={!n}
                onClick={() => move(n, -1)}
              >
                <ChevronLeft />
              </button>
              <button
                type="button"
                aria-label="Move later"
                disabled={n === entries.length - 1}
                onClick={() => move(n, 1)}
              >
                <ChevronRight />
              </button>
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => {
                  fail("");
                  set(entries.filter((e) => e !== entry));
                }}
              >
                <Trash2 />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Gallery({ item }) {
  const sources = [...ids(item).map(url), item.image].filter(Boolean);
  const [index, set] = useState(0);
  const dialog = useRef(null),
    start = useRef(0);
  const n = sources.length;
  if (!n) return null;
  const move = (d) => set((i) => (i + d + n) % n);
  const keys = (e) => {
    if (e.key === "ArrowLeft") move(-1);
    if (e.key === "ArrowRight") move(1);
  };
  const swipe = {
    onTouchStart: (e) => (start.current = e.touches[0].clientX),
    onTouchEnd: (e) => {
      const d = e.changedTouches[0].clientX - start.current;
      if (Math.abs(d) > 45) move(d > 0 ? -1 : 1);
    },
  };
  const alt = item.title + " · Photo " + (index + 1) + " of " + n;
  const arrows = n > 1 && (
    <>
      <button
        className="prev"
        aria-label="Previous photo"
        onClick={() => move(-1)}
      >
        <ChevronLeft />
      </button>
      <button className="next" aria-label="Next photo" onClick={() => move(1)}>
        <ChevronRight />
      </button>
      <output aria-live="polite">
        {index + 1} / {n}
      </output>
    </>
  );
  return (
    <div className="gallery" onKeyDown={keys}>
      <div className="stage" {...swipe}>
        <button
          className="enlarge"
          aria-label={"Enlarge " + alt}
          onClick={() => dialog.current.showModal()}
        >
          <img loading="lazy" src={sources[index]} alt={alt} />
          <Expand />
        </button>
        {arrows}
      </div>
      {n > 1 && (
        <div className="thumbs">
          {sources.map((src, i) => (
            <button
              key={src}
              aria-label={"Show photo " + (i + 1)}
              aria-pressed={index === i}
              onClick={() => set(i)}
            >
              <img loading="lazy" src={src} alt="" />
            </button>
          ))}
        </div>
      )}
      <dialog ref={dialog} aria-label={item.title}>
        <div className="stage" {...swipe}>
          <img loading="lazy" src={sources[index]} alt={alt} />
          {arrows}
          <button
            className="close"
            aria-label="Close gallery"
            onClick={() => dialog.current.close()}
          >
            <X />
          </button>
        </div>
      </dialog>
    </div>
  );
}
