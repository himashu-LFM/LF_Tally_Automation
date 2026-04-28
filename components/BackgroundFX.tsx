//  "use client";

//  import { useEffect } from "react";

//  declare global {
//    interface Window {
//      particlesJS?: any;
//    }
//  }

//  function loadScript(src: string) {
//    return new Promise<void>((resolve, reject) => {
//      if (document.querySelector(`script[src="${src}"]`)) {
//        resolve();
//        return;
//      }
//      const script = document.createElement("script");
//      script.src = src;
//      script.async = true;
//      script.onload = () => resolve();
//      script.onerror = () => reject(new Error(`Failed to load ${src}`));
//      document.body.appendChild(script);
//    });
//  }

//  export default function BackgroundFX() {
//    useEffect(() => {
//      if (typeof window === "undefined") return;

//      async function initParticles() {
//        try {
//          await loadScript(
//            "https://cdn.jsdelivr.net/npm/particles.js@2.0.0/particles.min.js",
//          );

//          if (window.particlesJS) {
//            window.particlesJS("tallyflow-particles", {
//              particles: {
//                number: { value: 80, density: { enable: true, value_area: 800 } },
//                color: { value: "#38bdf8" },
//                shape: { type: "circle" },
//                opacity: {
//                  value: 0.45,
//                  random: true,
//                },
//                size: {
//                  value: 3,
//                  random: true,
//                },
//                line_linked: {
//                  enable: true,
//                  distance: 130,
//                  color: "#0ea5e9",
//                  opacity: 0.35,
//                  width: 1,
//                },
//                move: {
//                  enable: true,
//                  speed: 1.0,
//                  direction: "none",
//                  random: true,
//                  straight: false,
//                  out_mode: "out",
//                },
//              },
//              interactivity: {
//                detect_on: "canvas",
//                events: {
//                  onhover: { enable: true, mode: "grab" },
//                  onclick: { enable: false, mode: "push" },
//                  resize: true,
//                },
//                modes: {
//                  grab: { distance: 180, line_linked: { opacity: 0.6 } },
//                },
//              },
//              retina_detect: true,
//            });
//          }
//        } catch (e) {
//          console.warn("BackgroundFX: particles.js failed to load", e);
//        }
//      }

//      initParticles();
//    }, []);

//    return (
//      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
//        <div
//          id="tallyflow-particles"
//          className="absolute inset-0 opacity-70 mix-blend-screen"
//        />
//        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.25),transparent_55%),radial-gradient(circle_at_bottom,_rgba(34,197,94,0.18),transparent_55%)]" />
//      </div>
//    );
//  }

"use client";

import { useEffect, useState } from "react";
import Particles, { initParticlesEngine } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";

export default function BackgroundFX() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initParticlesEngine(async (engine) => {
      await loadSlim(engine);
    }).then(() => setReady(true));
  }, []);

  if (!ready) return null;

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* Soft animated gradient glow behind everything */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.22),transparent_55%),radial-gradient(circle_at_bottom,_rgba(34,197,94,0.18),transparent_55%)]" />

      {/* Blurry moving blobs for extra depth */}
      <div className="absolute -left-32 top-10 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl animate-[blob_26s_infinite_alternate]" />
      <div className="absolute -right-24 top-40 h-72 w-72 rounded-full bg-cyan-500/18 blur-3xl animate-[blob_30s_infinite_alternate]" />
      <div className="absolute left-1/3 -bottom-32 h-96 w-96 rounded-full bg-sky-500/16 blur-3xl animate-[blob_34s_infinite_alternate]" />

      {/* Faint grid overlay to feel like a dashboard canvas */}
      <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(to_right,rgba(148,163,184,0.4)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.4)_1px,transparent_1px)] [background-size:80px_80px]" />

      {/* Network lines / particles layer */}
      <Particles
        id="tsparticles"
        options={{
          background: { color: "transparent" },
          fpsLimit: 60,
          particles: {
            number: {
              value: 85,
              density: {
                enable: true,
                width: 900,
                height: 900,
              },
            },
            color: { value: ["#22c55e", "#22d3ee", "#38bdf8"] },
            links: {
              enable: true,
              distance: 150,
              color: "#22d3ee",
              opacity: 0.45,
              width: 1.1,
            },
            move: {
              enable: true,
              speed: 0.7,
              random: true,
              direction: "none",
              outModes: { default: "out" },
            },
            opacity: {
              value: { min: 0.3, max: 0.6 },
            },
            size: { value: { min: 1, max: 3.2 } },
          },
          interactivity: {
            events: {
              onHover: { enable: true, mode: "grab" },
              resize: { enable: true },
            },
            modes: {
              grab: {
                distance: 190,
                links: { opacity: 0.85 },
              },
            },
          },
          detectRetina: true,
        }}
      />
    </div>
  );
}