"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { testimonials } from "./content";
import { ArrowIcon, StarIcon } from "./icons";
import { Reveal } from "./reveal";

const AUTOPLAY_MS = 10_000;
const SLIDE_MS = 600;
/** Cartes rendues de part et d'autre de la carte centrale (la deuxième sert pendant le glissement). */
const SIDE = 2;

/**
 * Carrousel de témoignages : la carte centrale est mise en avant, ses voisines dépassent sur les côtés.
 * Au changement, ce sont les cartes entières qui glissent horizontalement (le contenu ne bouge pas dans sa carte).
 * Défilement automatique toutes les 10 s, en pause au survol ; flèches, clavier et glissé sur mobile.
 */
export function Testimonials() {
  const items = testimonials.items;
  const [current, setCurrent] = useState(0);
  // Glissement en cours : -1 (vers la droite), 0 (repos) ou 1 (vers la gauche).
  const [shift, setShift] = useState<-1 | 0 | 1>(0);
  // Remise en place instantanée après un glissement (sans transition).
  const [resetting, setResetting] = useState(false);
  const [paused, setPaused] = useState(false);
  const busy = useRef(false);
  const touchX = useRef(0);

  const step = useCallback(
    (dir: 1 | -1) => {
      if (busy.current) return;
      busy.current = true;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setShift(dir);
      window.setTimeout(
        () => {
          // La rangée revient à sa place sans transition, centrée sur la nouvelle carte : rien ne saute à l'écran.
          setResetting(true);
          setCurrent((c) => (c + dir + items.length) % items.length);
          setShift(0);
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              setResetting(false);
              busy.current = false;
            }),
          );
        },
        reduce ? 0 : SLIDE_MS,
      );
    },
    [items.length],
  );

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => step(1), AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [paused, step, current]);

  const offsets = Array.from({ length: SIDE * 2 + 1 }, (_, i) => i - SIDE);

  return (
    <section aria-labelledby="testimonials-title" className="lp-section lp-testimonials" id="temoignages">
      <span aria-hidden="true" className="lp-glow lp-glow--left" />
      <Reveal as="h2" className="lp-title lp-title--display" id="testimonials-title">
        {testimonials.title}
      </Reveal>

      <div
        aria-roledescription="carrousel"
        className={`lp-testimonials__track${resetting ? " is-resetting" : ""}`}
        onBlur={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
        }}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        style={{ "--shift": shift } as CSSProperties}
      >
        {offsets.map((offset) => {
          const item = items[(((current + offset) % items.length) + items.length) % items.length];
          // Pendant le glissement, la carte qui arrive au centre prend déjà la mise en avant.
          const isCurrent = offset === shift;
          return (
            <figure aria-hidden={offset !== 0} className={`lp-quote${isCurrent ? " is-current" : ""}`} key={offset}>
              <div className="lp-quote__body">
                <Image alt="" className="lp-quote__photo" height={107} src={item.photo} width={107} />
                <figcaption>
                  <strong className="lp-quote__name">{item.name}</strong>
                  <span className="lp-quote__role">{item.role}</span>
                </figcaption>
                <blockquote className="lp-quote__text">{item.text}</blockquote>
                <div aria-label={`${item.rating} étoiles sur 5`} className="lp-quote__stars" role="img">
                  {Array.from({ length: item.rating }, (_, i) => (
                    <StarIcon key={i} />
                  ))}
                </div>
              </div>
            </figure>
          );
        })}
      </div>

      <div className="lp-testimonials__nav">
        <button aria-label="Témoignage précédent" className="lp-arrow" onClick={() => step(-1)} type="button">
          <ArrowIcon direction="left" />
        </button>
        <button aria-label="Témoignage suivant" className="lp-arrow" onClick={() => step(1)} type="button">
          <ArrowIcon />
        </button>
      </div>
    </section>
  );
}
