import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { collection } from "./collection";
import "./PersonalEffects.css";

const paths = {
  home: "m3 8.5 9-5 9 5-9 5z M3 12l9 5 9-5 M3 15.5l9 5 9-5",
  portrait: "M9 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M5 20c0-4 3-7 7-7s7 3 7 7",
  ortho: "m5 5 5.5 7m2.5 1 6-5 M3 6l4-3 M17 6l4 4 M9 14a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  ribbon: "M8 8h8v8H8z M8 8H5.5A2.5 2.5 0 1 1 8 5.5z M16 8V5.5A2.5 2.5 0 1 1 18.5 8z M16 16h2.5a2.5 2.5 0 1 1-2.5 2.5z M8 16v2.5A2.5 2.5 0 1 1 5.5 16z",
  lyric: "M2.5 12a9.5 9.5 0 1 0 19 0 9.5 9.5 0 1 0-19 0 M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M5.5 12A6.5 6.5 0 0 1 12 5.5",
  sensor: "M2.5 7h19v10h-19z M5 12a2.6 2.6 0 1 0 5.2 0 2.6 2.6 0 1 0-5.2 0 M13.8 12a2.6 2.6 0 1 0 5.2 0 2.6 2.6 0 1 0-5.2 0 M9 17v3m3-3v3m3-3v3",
  reset: "M4 9a8.2 8.2 0 1 1-.2 5 M4 3.5V9h5.5",
  close: "m6 6 12 12M18 6 6 18",
  project: "M6 18 18 6 M7 6h11v11",
};

function Glyph({name}) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

const turns = {ArrowLeft:[-.2,0], ArrowRight:[.2,0], ArrowUp:[0,-.2], ArrowDown:[0,.2]};

export default function PersonalEffects() {
  const mount = useRef(null);
  const controller = useRef(null);
  const [selected, setSelected] = useState(null);
  const [mode, setMode] = useState("loading");
  const item = collection.find(entry => entry.id === selected);

  useEffect(() => {
    let active = true;
    import("./scene").then(({createScene}) => {
      if (!active) return;
      controller.current = createScene(mount.current, {
        inspect: setSelected,
        unavailable() { setSelected(null); setMode("poster"); },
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
    if (!selected) return;
    function onKey(event) {
      if (event.key === "Escape") {
        setSelected(null);
        mount.current?.focus({preventScroll:true});
      } else if (turns[event.key]) {
        event.preventDefault();
        controller.current?.rotate(...turns[event.key]);
      }
    }
    window.addEventListener("keydown",onKey);
    return () => window.removeEventListener("keydown",onKey);
  }, [selected]);

  return (
    <main className="effects" aria-label="Personal effects">
      <div className={'effects__stage effects__stage--' + mode} ref={mount}
        role="group" tabIndex={0} aria-label={item ? item.object + ". Drag or use arrow keys to turn. Escape returns to the collection." : "Floating project objects. Sweep to push, drag to lift, or tap to inspect. The controls below also select each object."} />
      <Link className="effects__control effects__home" to="/" aria-label="Arun Eswara, home"><Glyph name="home" /></Link>
      <Link className="effects__control effects__portrait" to="/new2" aria-label="Particle portrait"><Glyph name="portrait" /></Link>
      <nav className="effects__dock" aria-label="Project objects">
        {collection.map(entry => mode === "poster" ? (
          <Link key={entry.id} className="effects__control" aria-label={entry.project} to={'/blog-inner/' + entry.article}><Glyph name={entry.id} /></Link>
        ) : (
          <button key={entry.id} className="effects__control" aria-label={entry.object} aria-pressed={selected === entry.id}
            onClick={() => setSelected(selected === entry.id ? null : entry.id)}><Glyph name={entry.id} /></button>
        ))}
      </nav>
      {item && <Link className="effects__control effects__project" aria-label={'Open ' + item.project + ' project'} to={'/blog-inner/' + item.article}><Glyph name="project" /></Link>}
      {mode === "interactive" && <button className="effects__control effects__reset" aria-label={item ? "Close inspection" : "Reset scene"}
        onClick={() => { if (item) setSelected(null); else controller.current?.reset(); }}><Glyph name={item ? "close" : "reset"} /></button>}
    </main>
  );
}
