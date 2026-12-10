import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./ParticlePortrait.css";

export default function ParticlePortrait() {
  const mount = useRef(null);
  const controller = useRef(null);
  const [count, setCount] = useState(0);
  const [poster, setPoster] = useState(false);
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
        ready: setCount, unavailable: () => setPoster(true),
      });
    }).catch(() => { if (active) setPoster(true); });
    return () => {
      active = false;
      preference.removeEventListener("change", syncMotion);
      controller.current?.dispose();
      controller.current = null;
    };
  }, []);

  useEffect(() => { controller.current?.setRotation(rotating); }, [count, rotating]);
  useEffect(() => { controller.current?.setDetail(detail); }, [count, detail]);
  useEffect(() => { controller.current?.setDispersed(dispersed); }, [count, dispersed]);

  const interactive = count > 0 && !poster;
  return (
    <main className={'portrait' + (dispersed ? " portrait--dispersed" : "")}>
      <header className="portrait__header">
        <Link to="/" className="portrait__name">Arun Eswara</Link>
        <Link to="/new1" className="portrait__other">Personal effects <span aria-hidden="true">↗</span></Link>
      </header>
      <section className="portrait__gallery" aria-labelledby="portrait-title">
        <div className="portrait__caption">
          <h1 id="portrait-title">Particle<br /> portrait<span>.</span></h1>
          {interactive && <span className="portrait__count">{count.toLocaleString("en-US")} particles</span>}
          {interactive && <button type="button" className="portrait__disperse" aria-pressed={dispersed}
            onClick={() => { setDetail(false); setDispersed(!dispersed); }}>
            <span aria-hidden="true" className="portrait__grains"><i /><i /><i /><i /></span>
            {dispersed ? "Reassemble" : "Disperse"}
          </button>}
        </div>
        <div
          className={'portrait__stage' + (interactive ? " is-live" : "")}
          ref={mount} role="img" aria-label={interactive ? "Particle sculpture of Arun in a blazer. Use the left and right arrow keys to turn it." : "Particle portrait of Arun in a blazer."}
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
        <p className="portrait__hint" aria-live="polite">
          <i aria-hidden="true" />{poster ? "Still portrait" : interactive ?
            <><span className="portrait__mouse">Sweep to scatter · Drag to turn</span><span className="portrait__touch">Touch to scatter · Drag to turn</span></> :
            "Forming portrait…"}
        </p>
        {interactive && <div className="portrait__controls">
          <button type="button" className="portrait__zoom" aria-pressed={detail} onClick={() => { setDispersed(false); setDetail(!detail); }}>
            <span aria-hidden="true">{detail ? "−" : "+"}</span> {detail ? "Full body" : "Close-up"}
          </button>
          <button type="button" className="portrait__spin" onClick={() => setRotating(!rotating)}>
            <span aria-hidden="true" className={rotating ? "portrait__pause" : "portrait__play"} />
            {rotating ? "Pause rotation" : "Resume rotation"}
          </button>
        </div>}
      </footer>
    </main>
  );
}
