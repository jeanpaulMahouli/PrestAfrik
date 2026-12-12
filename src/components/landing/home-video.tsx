"use client";

import { useState } from "react";
import { demoPage, homeVideo } from "./content";
import { Player } from "./demo-videos";
import { Reveal } from "./reveal";

/**
 * « Découvrez PrestAfrik en 2 min » : la vidéo du premier onglet de la page Démo (même lien),
 * avec sa propre miniature. Un clic sur la miniature lance la lecture dans le cadre.
 */
export function HomeVideo() {
  const [playing, setPlaying] = useState(false);
  const video = { ...demoPage.videos[0], poster: homeVideo.poster };

  return (
    <section aria-labelledby="video-title" className="lp-section lp-home-video" id="video">
      <header className="lp-section__head">
        <Reveal as="h2" className="lp-title" id="video-title">
          {homeVideo.title}
        </Reveal>
        <Reveal as="p" className="lp-lead">
          {homeVideo.subtitle}
        </Reveal>
      </header>
      <div className="lp-player lp-home-video__player">
        <Player onPlay={() => setPlaying(true)} playing={playing} video={video} />
      </div>
    </section>
  );
}
