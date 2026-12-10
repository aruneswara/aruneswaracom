import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { collection } from "./collection";
import "./PersonalEffects.css";

export default function PersonalEffects() {
  const mount = useRef(null);
  const controller = useRef(null);
  const indexButton = useRef(null);
  const [indexOpen, setIndexOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [mode, setMode] = useState("loading");
  const [hover, setHover] = useState(null);
  const item = collection.find((entry) => entry.id === selected);

  useEffect(() => {
    let active = true;
    const node = mount.current;
    import("./scene").then(({ createScene }) => {
      if (!active) return;
      controller.current = createScene(node, {
        inspect(id) { setSelected(id); setIndexOpen(false); },
        hover: setHover,
        unavailable() { setHover(null); setMode("poster"); },
      });
      setMode("interactive");
    }).catch(() => { if (active) setMode("poster"); });
    return () => {
      active = false;
      controller.current?.dispose();
      controller.current = null;
    };
  }, []);

  useEffect(() => {
    if (mode === "interactive") controller.current?.focus(selected);
  }, [selected, mode]);

  useEffect(() => {
    if (!indexOpen) return;
    const dismiss = (event) => {
      if (event.key === "Escape") { setIndexOpen(false); indexButton.current?.focus(); }
    };
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [indexOpen]);

  function inspect(id) {
    setSelected(id);
    setIndexOpen(false);
    indexButton.current?.focus();
  }

  function reset() {
    controller.current?.reset();
    setSelected(null);
    setIndexOpen(false);
    setHover(null);
  }

  return (
    <main className="effects">
      <header className="effects__header">
        <Link className="effects__brand" to="/" aria-label="Arun Eswara, home">
          <span className="effects__mark" aria-hidden="true"><i /><i /><i /></span> Arun Eswara
        </Link>
        <div className="effects__index-wrap" onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setIndexOpen(false);
        }}>
          <button className="effects__index-button" ref={indexButton} aria-expanded={indexOpen} aria-controls="effects-index" onClick={() => setIndexOpen(!indexOpen)}>
            <span className="effects__index-icon" aria-hidden="true">☷</span> Object index <span className="effects__count">04</span>
          </button>
          {indexOpen && <nav className="effects__index" id="effects-index" aria-label="Object index">
            {collection.map((entry, i) => <button key={entry.id} onClick={() => inspect(entry.id)}>
              <small>0{i + 1}</small><span>{entry.object}<small>{entry.project}</small></span><span aria-hidden="true">↗</span>
            </button>)}
          </nav>}
        </div>
      </header>
      <div className="effects__exhibit">
        <div className={'effects__stage effects__stage--' + mode} ref={mount} aria-hidden="true">
          {hover && <span className="effects__label">{collection.find((entry) => entry.id === hover)?.object} ↗</span>}
        </div>
        <div className={'effects__copy' + (item ? " effects__copy--detail" : "")} aria-live="polite">
          {item ? <div key={item.id} className="effects__entry">
            <button className="effects__back" onClick={() => setSelected(null)}>← Collection</button>
            <h1>{item.project}</h1>
            <p>{item.detail}</p>
            <Link className="effects__article" to={'/blog-inner/' + item.article}>Read project <span aria-hidden="true">↗</span></Link>
          </div> : <div className="effects__entry">
            <h1>Personal<br /><em>effects<span>.</span></em></h1>
            <p>Four objects from my work in software, sound, and assistive technology.</p>
          </div>}
        </div>
      </div>
      <footer className="effects__footer">
        <span className="effects__guide">
          <i aria-hidden="true" />
          {mode === "poster" ? "Explore the object index" : <><span className="effects__desktop-guide">Move to push · Drag to lift · Click to inspect</span><span className="effects__touch-guide">Drag to lift · Tap to inspect</span></>}
        </span>
        {mode === "interactive" && <button className="effects__reset" onClick={reset}><span aria-hidden="true">↺</span> Reset scene</button>}
      </footer>
    </main>
  );
}
