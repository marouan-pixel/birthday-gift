"use client";

import { useEffect, useRef, useState } from "react";
import { NextButton } from "@/components/ui/Buttons";
import { bootIntroFilm } from "./film";
import "./intro-film.css";

/**
 * The opening experience: PROJECT 1's four-act birthday film, mounted
 * as the very first thing the visitor sees. When the tree has settled,
 * the "Enter" handoff appears — pressing it hands over to celia's
 * stage system (once per session; see `markIntroSeen`).
 */
export function IntroFilm({
  reduced,
  onEnter,
}: {
  reduced: boolean;
  onEnter: () => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    return bootIntroFilm({
      root,
      reduced,
      onSettled: () => setSettled(true),
    });
  }, [reduced]);

  return (
    <div ref={rootRef} className="intro-film">
      <p className="sr-only">
        Happy Birthday, My Wife Celia! Here&apos;s to a wonderful year ahead.
      </p>

      {/* The tree world (Act 4). One canvas; it stays transparent until the
          film hands off, then it draws its own warm sky + blossom tree. */}
      <canvas
        id="tree"
        className="tree"
        role="img"
        aria-label="A blossom tree grows and blooms into a heart made of petals"
      />

      {/* ACT 1 — THE INVITATION */}
      <section className="hero" id="hero" aria-label="Draw the bow to open your card">
        <div className="hero__bg" aria-hidden="true" />
        <div className="hero__motes" id="motes" aria-hidden="true" />

        <p className="hero__eyebrow" id="eyebrow">
          a little something, for you
        </p>

        {/* THE TARGET — the heart the arrow flies to (GSAP animates .target) */}
        <div className="targetWrap" aria-hidden="true">
          <div className="target" id="target">
            <span className="heart__glow" aria-hidden="true" />
            <span className="target__heart" id="targetHeart">
              <svg className="heart__svg" viewBox="0 0 100 92" aria-hidden="true">
                <defs>
                  <radialGradient id="hg" cx="38%" cy="30%" r="80%">
                    <stop offset="0%" stopColor="#ffd9e4" />
                    <stop offset="42%" stopColor="#ff6f97" />
                    <stop offset="82%" stopColor="#d81e57" />
                    <stop offset="100%" stopColor="#9d0f3e" />
                  </radialGradient>
                  <linearGradient id="hsheen" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgba(255,255,255,.85)" />
                    <stop offset="34%" stopColor="rgba(255,255,255,0)" />
                  </linearGradient>
                </defs>
                <path
                  d="M50 86.5C26 68 10.5 53.6 10.5 34.6 10.5 20.4 21 11 33.2 11c8.6 0 14.2 4.7 16.8 11.4C52.6 15.7 58.2 11 66.8 11 79 11 89.5 20.4 89.5 34.6 89.5 53.6 74 68 50 86.5Z"
                  fill="url(#hg)"
                />
                <path
                  d="M50 86.5C26 68 10.5 53.6 10.5 34.6 10.5 20.4 21 11 33.2 11c8.6 0 14.2 4.7 16.8 11.4C52.6 15.7 58.2 11 66.8 11 79 11 89.5 20.4 89.5 34.6 89.5 53.6 74 68 50 86.5Z"
                  fill="url(#hsheen)"
                  opacity=".7"
                />
                <ellipse
                  cx="34"
                  cy="30"
                  rx="8.5"
                  ry="5.4"
                  fill="#fff"
                  opacity=".72"
                  style={{ mixBlendMode: "screen" }}
                />
              </svg>
            </span>
          </div>
        </div>

        {/* THE BOW + ARROW — draw the string back, release to fire. The rig is
            placed lower-left and rotated by JS to aim at the heart. */}
        <div
          className="archery"
          id="archery"
          role="button"
          tabIndex={0}
          aria-label="Draw the bow and release to send the arrow to the heart"
        >
          {/* aim line, inside the rig so it points straight at the heart */}
          <div className="aim" id="aim" aria-hidden="true" />

          {/* realistic recurve bow: wooden limbs, leather grip, a live string */}
          <svg className="bow" id="bow" viewBox="0 0 460 300" aria-hidden="true">
            <defs>
              <linearGradient id="limb" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#4a2a1a" />
                <stop offset=".18" stopColor="#6b3f24" />
                <stop offset=".5" stopColor="#8a5127" />
                <stop offset=".82" stopColor="#6b3f24" />
                <stop offset="1" stopColor="#4a2a1a" />
              </linearGradient>
              <linearGradient id="limbHi" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="rgba(255,214,160,.8)" />
                <stop offset="1" stopColor="rgba(255,214,160,0)" />
              </linearGradient>
              <linearGradient id="grip" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#2a1a10" />
                <stop offset=".5" stopColor="#5a3822" />
                <stop offset="1" stopColor="#2a1a10" />
              </linearGradient>
            </defs>
            {/* limb body (taper faked with two stacked strokes) */}
            <path
              className="bow__limb"
              d="M34 96 C 118 168, 168 240, 230 252 C 292 240, 342 168, 426 96"
              fill="none"
              stroke="url(#limb)"
              strokeWidth="13"
              strokeLinecap="round"
            />
            <path
              className="bow__limbHi"
              d="M34 96 C 118 168, 168 240, 230 252 C 292 240, 342 168, 426 96"
              fill="none"
              stroke="url(#limbHi)"
              strokeWidth="3"
              strokeLinecap="round"
              opacity=".7"
            />
            {/* recurve tip hooks */}
            <path
              d="M34 96 C 22 82, 26 70, 40 66"
              fill="none"
              stroke="url(#limb)"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d="M426 96 C 438 82, 434 70, 420 66"
              fill="none"
              stroke="url(#limb)"
              strokeWidth="8"
              strokeLinecap="round"
            />
            {/* leather grip over the belly */}
            <rect x="216" y="206" width="28" height="70" rx="9" fill="url(#grip)" />
            <path
              d="M219 220h22 M219 236h22 M219 252h22"
              stroke="rgba(0,0,0,.35)"
              strokeWidth="2"
            />
            {/* the string: two segments meeting at the nock (JS animates the nock) */}
            <line
              className="bow__str"
              id="strL"
              x1="40"
              y1="70"
              x2="230"
              y2="96"
              stroke="#9a8068"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              className="bow__str"
              id="strR"
              x1="420"
              y1="70"
              x2="230"
              y2="96"
              stroke="#9a8068"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle className="bow__serving" id="serving" cx="230" cy="96" r="4.5" fill="#6f5137" />
          </svg>

          {/* the arrow: winged golden heart tip (Cupid), gold feather fletching */}
          <svg className="arrow" id="arrow" viewBox="0 0 64 220" aria-hidden="true">
            <defs>
              <linearGradient id="shaft" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#4a2c14" />
                <stop offset=".5" stopColor="#8a5a2c" />
                <stop offset="1" stopColor="#3e2410" />
              </linearGradient>
              <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ffe38c" />
                <stop offset=".45" stopColor="#f4a626" />
                <stop offset="1" stopColor="#a85f0e" />
              </linearGradient>
              <linearGradient id="feath" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ff7f9c" />
                <stop offset=".5" stopColor="#e6396a" />
                <stop offset="1" stopColor="#a8154a" />
              </linearGradient>
              <linearGradient id="wing" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ffffff" />
                <stop offset="1" stopColor="#ffe0c4" />
              </linearGradient>
            </defs>

            {/* shaft (dark wood so it reads against the cream) */}
            <rect x="29.4" y="30" width="5.2" height="168" rx="2.6" fill="url(#shaft)" />

            {/* angel wings flanking the heart tip */}
            <g className="arrow__wings">
              <path
                className="wingL"
                d="M31 30 C 10 16, 2 20, 4 34 C 12 30, 20 32, 31 40 Z"
                fill="url(#wing)"
                stroke="rgba(196,132,58,.72)"
                strokeWidth="1.2"
              />
              <path
                className="wingR"
                d="M33 30 C 54 16, 62 20, 60 34 C 52 30, 44 32, 33 40 Z"
                fill="url(#wing)"
                stroke="rgba(196,132,58,.72)"
                strokeWidth="1.2"
              />
            </g>

            {/* golden heart arrowhead (Cupid's love arrow) */}
            <path
              className="arrow__head"
              d="M32 12 C 30 7, 22 6.5, 21.5 13 C 21 18, 27 22, 32 27 C 37 22, 43 18, 42.5 13 C 42 6.5, 34 7, 32 12 Z"
              fill="url(#gold)"
              stroke="#a5701a"
              strokeWidth=".8"
            />
            <ellipse
              cx="27"
              cy="13"
              rx="2.6"
              ry="1.7"
              fill="#fff"
              opacity=".8"
              style={{ mixBlendMode: "screen" }}
            />

            {/* gold feather fletching */}
            <g className="arrow__fletch">
              <path
                d="M32 150 C 16 156, 10 178, 15 200 C 24 194, 30 184, 32 176 Z"
                fill="url(#feath)"
              />
              <path
                d="M32 150 C 48 156, 54 178, 49 200 C 40 194, 34 184, 32 176 Z"
                fill="url(#feath)"
                opacity=".92"
              />
              <path d="M28 160l4 3 M26 170l6 3 M25 180l7 3" stroke="rgba(130,12,48,.45)" strokeWidth="1" />
              <path d="M36 160l-4 3 M38 170l-6 3 M39 180l-7 3" stroke="rgba(130,12,48,.45)" strokeWidth="1" />
            </g>
            {/* nock */}
            <path d="M29 200 L32 205 L35 200" fill="none" stroke="#c9a25a" strokeWidth="2" strokeLinecap="round" />
            {/* invisible tip marker: JS measures it to land the head on the heart */}
            <circle id="tip" cx="32" cy="9" r="0.6" fill="none" />
          </svg>
        </div>

        <p className="hero__hint" id="hint">
          pull &amp; release
        </p>
      </section>

      {/* ACT 2 — THE FLOOD (the burst circle) */}
      <div className="flood" id="flood" aria-hidden="true" />

      {/* ACT 3 — THE WISH (kinetic type on the flood) */}
      <div className="field" id="field" aria-hidden="true">
        <div className="blob blob--1" />
        <div className="blob blob--2" />
        <div className="blob blob--3" />
        <div className="fgrid" id="fgrid" />
        <div className="fvignette" />

        <div className="camera" id="camera">
          <p className="kEyebrow" id="kEyebrow">
            make a wish&hellip;
          </p>
          <h2 className="headline" id="headline">
            <span className="hl__line">
              <span className="mask">
                <span className="hl__word" id="wLine1">
                  Happy
                </span>
              </span>
            </span>
            <span className="hl__line">
              <span className="mask">
                <span className="hl__word" id="wLine2">
                  Birthday, My Wife Celia!&nbsp;❤️
                </span>
              </span>
            </span>
          </h2>
          <svg className="uline" id="uline" viewBox="0 0 300 26" fill="none" aria-hidden="true">
            <path
              className="uline__path"
              d="M8 16C56 7 132 4 178 6c30 1 78 5 114 12-40 3-108 4-176 3"
              stroke="currentColor"
              strokeWidth="3.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <p className="kSub" id="kSub">
            to someone worth celebrating
          </p>
        </div>

        <div className="bar bar--top" id="barTop" />
        <div className="bar bar--bot" id="barBot" />
      </div>

      {/* The gold light that bridges the rose wish into the dawn of the tree. */}
      <div className="bloom" id="bloom" aria-hidden="true" />

      {/* ACT 4 — THE HAND-LETTERED WISH (over the tree) */}
      <div className="wish" id="wish" aria-hidden="true">
        <p className="wish__eyebrow" id="wEyebrow">
          and&hellip; make it count
        </p>
        <div className="wish__heroWrap">
          <h1 className="wish__hero" id="wHero">
            Happy Birthday, My Wife Celia!&nbsp;❤️
          </h1>
        </div>
        <span className="wish__rule" id="wRule" />
        <p className="wish__sub" id="wSub">
          here&rsquo;s to a year that blooms
        </p>
      </div>

      {/* One lens over the whole film: vignette + fine grain. */}
      <div className="grade" aria-hidden="true">
        <div className="grade__vignette" />
        <div className="grade__grain" />
      </div>

      {/* The handoff into celia — appears once the tree has settled. */}
      <div className={`intro-enter${settled ? " is-in" : ""}`}>
        <NextButton onClick={onEnter} disabled={!settled}>
          Enter
        </NextButton>
      </div>
    </div>
  );
}

export default IntroFilm;
