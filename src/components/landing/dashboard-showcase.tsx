"use client";

import Image from "next/image";
import { useEffect, useRef, type CSSProperties } from "react";
import { dashboard } from "./content";
import { Reveal } from "./reveal";

/**
 * Tableau de bord (maquette « Fonc ») : une carte par fonctionnalité. Au défilement, chaque carte reste
 * épinglée en haut de l'écran et la suivante vient se poser par-dessus ; la carte recouverte recule
 * légèrement (réduite et atténuée). Sans animation quand le visiteur réduit les animations.
 */
export function DashboardShowcase() {
  const cardsRef = useRef<Array<HTMLElement | null>>([]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;

    const update = () => {
      frame = 0;
      const cards = cardsRef.current.filter((card): card is HTMLElement => Boolean(card));
      cards.forEach((card, i) => {
        const next = cards[i + 1];
        if (!next) return;
        // Avancée de la carte suivante : 0 quand elle entre par le bas, 1 quand elle est épinglée sur celle-ci.
        const top = card.getBoundingClientRect().top;
        const nextTop = next.getBoundingClientRect().top;
        const distance = Math.max(1, window.innerHeight - top);
        const progress = Math.min(1, Math.max(0, 1 - (nextTop - top) / distance));
        card.style.setProperty("--cover", progress.toFixed(3));
      });
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <section aria-labelledby="dashboard-title" className="lp-section lp-dashboard" id="fonctionnalites">
      <span aria-hidden="true" className="lp-glow lp-glow--left" />
      <header className="lp-section__head">
        <Reveal as="h2" className="lp-title" id="dashboard-title">
          {dashboard.title}
        </Reveal>
        <Reveal as="p" className="lp-lead">
          {dashboard.subtitle}
        </Reveal>
      </header>

      <ol className="lp-stack">
        {dashboard.features.map((feature, i) => (
          <li
            className={`lp-stack__card${i === dashboard.features.length - 1 ? " lp-stack__card--last" : ""}`}
            key={feature.title}
            ref={(el) => {
              cardsRef.current[i] = el;
            }}
            style={{ "--i": i } as CSSProperties}
          >
            <h3 className="lp-stack__title">{feature.title}</h3>
            <p className="lp-stack__text">
              <strong>{feature.lead}</strong>
              {feature.text}
            </p>
            <div className="lp-stack__shot">
              <Image
                alt={feature.alt}
                height={feature.height}
                sizes="(max-width: 767px) 92vw, 64vw"
                src={feature.image}
                width={feature.width}
              />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
