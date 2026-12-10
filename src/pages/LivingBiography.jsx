import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { biographyEditions } from "../data/livingBiography";
import { profile } from "../data/profile";
import "./LivingBiography.css";

const left = 22;
const top = 64;
const footerHeight = 44;

function fitFrame(width, height) {
  return {
    width: Math.max(42, Math.min(window.innerWidth - left, width)),
    height: Math.max(42, Math.min(window.innerHeight - top - footerHeight, height)),
  };
}

function fitParagraphs(passages) {
  const bounds = passages.getBoundingClientRect();
  const style = getComputedStyle(passages);
  const gap = parseFloat(style.columnGap);
  const columnWidth = parseFloat(style.columnWidth);
  const maxColumns = Math.max(1, Math.floor((bounds.width + gap) / (columnWidth + gap)));
  let bestCount = 0;
  let bestColumns = maxColumns;

  // Adding a column narrows its neighbors. Keep the layout that fits the longest prefix.
  for (let columns = maxColumns; columns >= 1; columns--) {
    passages.style.columnCount = String(columns);
    let count = 0;
    for (const paragraph of passages.children) {
      const rects = paragraph.getClientRects();
      const end = rects[rects.length - 1];
      if (!end || end.right > bounds.right + 0.5 || end.bottom > bounds.bottom + 0.5) break;
      count++;
    }
    if (count > bestCount) {
      bestCount = count;
      bestColumns = columns;
    }
    if (count === passages.childElementCount) break;
  }
  passages.style.columnCount = String(bestColumns);
  return bestCount;
}

export default function LivingBiography() {
  const [paragraphs] = useState(() => biographyEditions[Math.floor(Math.random() * biographyEditions.length)]);
  const [frame, setFrame] = useState(() => fitFrame(620, 520));
  const [reading, setReading] = useState({ count: null, pulse: "idle" });
  const passagesRef = useRef(null);

  useEffect(() => {
    const resize = () => setFrame(({ width, height }) => fitFrame(width, height));
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  useLayoutEffect(() => {
    const passages = passagesRef.current;
    const measure = () => {
      const count = fitParagraphs(passages);
      setReading((previous) => {
        if (previous.count === count) return previous;
        const pulse = previous.count === null ? "idle" : count > previous.count ? "write" : "erase";
        return { count, pulse };
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(passages);
    document.fonts.addEventListener("loadingdone", measure);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, []);

  useEffect(() => {
    if (reading.pulse === "idle") return;
    const idle = window.setTimeout(() => setReading((current) => ({ ...current, pulse: "idle" })), 220);
    return () => window.clearTimeout(idle);
  }, [reading.count, reading.pulse]);

  const wordCount = paragraphs.slice(0, reading.count ?? 0)
    .reduce((sum, paragraph) => sum + paragraph.split(/\s+/).length, 0);

  return (
    <main
      className={`living-bio living-bio--${reading.pulse}`}
      onPointerMove={({ clientX, clientY }) => setFrame(fitFrame(clientX - left, clientY - top))}
    >
      <div className="living-bio__noise" aria-hidden="true" />
      <header className="living-bio__meta">
        <span>an unstable biography</span>
        <span>{Math.round(frame.width)} × {Math.round(frame.height)} / {String(wordCount).padStart(3, "0")} words</span>
      </header>

      <section
        className="living-bio__frame"
        style={{ "--frame-width": `${frame.width}px`, "--frame-height": `${frame.height}px` }}
        aria-live="polite"
      >
        <div className="living-bio__copy">
          <h1>{profile.name}</h1>
          <div className="living-bio__passages" ref={passagesRef}>
            {paragraphs.map((paragraph, index) => (
              <p key={paragraph} className={index < reading.count ? "is-visible" : undefined}>{paragraph}</p>
            ))}
          </div>
        </div>
        <span className="living-bio__corner" aria-hidden="true" />
      </section>

      <footer className="living-bio__instructions">
        <span>shrink to forget</span>
        <span className="living-bio__status">{reading.pulse === "write" ? "generating" : reading.pulse === "erase" ? "deleting" : "the cursor sets the margin"}</span>
        <span>expand to generate</span>
      </footer>
    </main>
  );
}
