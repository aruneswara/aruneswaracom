import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./ParticlePortrait.css";

const iconPaths = {
  home: "m3 8.5 9-5 9 5-9 5z M3 12l9 5 9-5 M3 15.5l9 5 9-5",
  collection: "m3 4 6-1 1 6-6 1z M14 4h6v6h-6z M4 14h6v6H4z M14 17a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0",
  zoomIn: "M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0 M15 15l6 6 M7 10h6 M10 7v6",
  zoomOut: "M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0 M15 15l6 6 M7 10h6",
  pause: "M8 5v14 M16 5v14",
  play: "m7 4 12 8-12 8z",
};

function Icon({name}) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[name]} /></svg>;
}

export default function ParticlePortrait() {
  const mount = useRef(null);
  const controller = useRef(null);
  const [interactive, setInteractive] = useState(false);
  const [detail, setDetail] = useState(false);
  const [dispersed, setDispersed] = useState(false);
  const [rotating, setRotating] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    let active = true;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setRotating(!preference.matches);
    preference.addEventListener("change", syncMotion);
    import("./scene").then(({createPortrait}) => {
      if (!active) return;
      controller.current = createPortrait(mount.current, {
        ready: () => setInteractive(true), unavailable: () => setInteractive(false),
      });
    }).catch(() => { if (active) setInteractive(false); });
    return () => {
      active = false;
      preference.removeEventListener("change", syncMotion);
      controller.current?.dispose();
      controller.current = null;
    };
  }, []);

  useEffect(() => { if (interactive) controller.current?.setRotation(rotating); }, [interactive, rotating]);
  useEffect(() => { if (interactive) controller.current?.setDetail(detail); }, [interactive, detail]);
  useEffect(() => { if (interactive) controller.current?.setDispersed(dispersed); }, [interactive, dispersed]);

  return (
    <main className={'portrait' + (dispersed ? " portrait--dispersed" : "")}>
      <header className="portrait__header">
        <Link to="/" className="portrait__control" aria-label="Home"><Icon name="home" /></Link>
        <Link to="/new1" className="portrait__control" aria-label="Personal effects"><Icon name="collection" /></Link>
      </header>
      <section className="portrait__gallery" aria-labelledby="portrait-title">
        <h1 className="portrait__caption" id="portrait-title">Arun Eswara</h1>
        <div
          className={'portrait__stage' + (interactive ? " is-live" : "")}
          ref={mount} role="img" aria-label={interactive ? "Particle sculpture of Arun in a blazer. Sweep to scatter the particles. Drag or use the left and right arrows to turn." : "Particle portrait of Arun in a blazer."}
          aria-keyshortcuts={interactive ? "ArrowLeft ArrowRight" : undefined}
          tabIndex={interactive ? 0 : undefined}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.preventDefault();
              controller.current?.turn(event.key === "ArrowLeft" ? -.16 : .16);
            }
          }}
        />
      </section>
      <footer className="portrait__footer">
        {interactive && <div className="portrait__controls" role="group" aria-label="Portrait controls">
          <button type="button" className="portrait__control" aria-label={dispersed ? "Reassemble" : "Disperse"}
            onClick={() => { setDetail(false); setDispersed(!dispersed); }}>
            <span aria-hidden="true" className="portrait__grains"><i /><i /><i /><i /></span>
          </button>
          <button type="button" className="portrait__control" aria-label={detail ? "Full body" : "Close-up"} onClick={() => { setDispersed(false); setDetail(!detail); }}>
            <Icon name={detail ? "zoomOut" : "zoomIn"} />
          </button>
          <button type="button" className="portrait__control" aria-label={rotating ? "Pause rotation" : "Resume rotation"} onClick={() => setRotating(!rotating)}>
            <Icon name={rotating ? "pause" : "play"} />
          </button>
        </div>}
      </footer>
    </main>
  );
}
