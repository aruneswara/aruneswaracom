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
  const itemIndex = collection.indexOf(item);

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
    if (!indexOpen && !selected) return;
    const dismiss = (event) => {
      if (event.key !== "Escape") return;
      if (indexOpen) setIndexOpen(false);
      else setSelected(null);
      indexButton.current?.focus();
    };
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [indexOpen, selected]);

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
    <main className={'effects' + (item ? " effects--inspection" : "")}>
      <header className="effects__header">
        <Link className="effects__brand" to="/" aria-label="Arun Eswara, home">
          <span className="effects__mark" aria-hidden="true"><i /><i /><i /></span> Arun Eswara
        </Link>
        <div className="effects__navigation">
          <Link to="/new2" className="effects__portrait-link" aria-label="Particle portrait"><span>Particle </span>portrait ↗</Link>
          <div className="effects__index-wrap" onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setIndexOpen(false);
          }}>
            <button className="effects__index-button" ref={indexButton} aria-label="Object index" aria-expanded={indexOpen} aria-controls="effects-index" onClick={() => setIndexOpen(!indexOpen)}>
              <span className="effects__index-icon" aria-hidden="true">☷</span> Object index <span className="effects__count">{String(collection.length).padStart(2,"0")}</span>
            </button>
            {indexOpen && <nav className="effects__index" id="effects-index" aria-label="Object index">
              {collection.map((entry, i) => <button key={entry.id} onClick={() => inspect(entry.id)}>
                <small>0{i + 1}</small><span>{entry.object}<small>{entry.project}</small></span><span aria-hidden="true">↗</span>
              </button>)}
            </nav>}
          </div>
        </div>
      </header>
      <div className="effects__exhibit">
        <div className={'effects__stage effects__stage--' + mode} ref={mount}
          role={item && mode === "interactive" ? "group" : undefined}
          aria-label={item && mode === "interactive" ? `Turn the ${item.object} with the arrow keys` : undefined}
          tabIndex={item && mode === "interactive" ? 0 : undefined}
          onKeyDown={(event) => {
            const axes = { ArrowLeft:[-.18,0], ArrowRight:[.18,0], ArrowUp:[0,-.18], ArrowDown:[0,.18] };
            if (item && axes[event.key]) {
              event.preventDefault();
              controller.current?.rotate(...axes[event.key]);
            }
          }}>
          {hover && <span className="effects__label">{collection.find((entry) => entry.id === hover)?.object} ↗</span>}
        </div>
        <div className={'effects__copy' + (item ? " effects__copy--detail" : "")} aria-live="polite">
          {item ? <div key={item.id} className="effects__entry">
            <button className="effects__back" onClick={() => { setSelected(null); indexButton.current?.focus(); }}>← Collection</button>
            <div className="effects__object-name">{item.object}</div>
            <h1>{item.project}</h1>
            <p>{item.detail}</p>
            <Link className="effects__article" to={'/blog-inner/' + item.article}>Read project <span aria-hidden="true">↗</span></Link>
            <div className="effects__pager" aria-label="Browse objects">
              <button aria-label="Previous object" onClick={() => setSelected(collection[(itemIndex+collection.length-1)%collection.length].id)}>←</button>
              <span>{itemIndex+1} / {collection.length}</span>
              <button aria-label="Next object" onClick={() => setSelected(collection[(itemIndex+1)%collection.length].id)}>→</button>
            </div>
          </div> : <div className="effects__entry">
            <h1>Personal<br /><em>effects<span>.</span></em></h1>
            <p>Four objects from my work in software, sound, and assistive technology.</p>
          </div>}
        </div>
      </div>
      <footer className="effects__footer">
        <span className="effects__guide">
          <i aria-hidden="true" />
          {mode === "poster" ? "Explore the object index" : item ? "Drag to turn the object" : <><span className="effects__desktop-guide">Move to push · Drag to lift · Click to inspect</span><span className="effects__touch-guide">Drag to lift · Tap to inspect</span></>}
        </span>
        {mode === "interactive" && <button className="effects__reset" onClick={reset}><span aria-hidden="true">↺</span> Reset scene</button>}
      </footer>
    </main>
  );
}
