"use client";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** All choreography lives here. Without JS or with reduced motion, nothing is ever hidden. */
export default function Motion() {
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(".name-word", { yPercent: 105, duration: 1, stagger: 0.12, ease: "expo.out" });
      gsap.utils.toArray("[data-reveal]").forEach((el) => {
        gsap.from(el, { y: 36, autoAlpha: 0, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%", once: true } });
      });
      // each floor of the services building switches its lamp on as you reach it
      gsap.utils.toArray(".floor").forEach((el) => {
        ScrollTrigger.create({ trigger: el, start: "top 70%", onEnter: () => el.classList.add("on"), onLeaveBack: () => el.classList.remove("on") });
        el.classList.remove("on");
      });
      gsap.from(".steps-line", { scaleX: 0, transformOrigin: document.dir === "rtl" ? "right" : "left", ease: "none", scrollTrigger: { trigger: ".steps", start: "top 85%", end: "bottom 55%", scrub: true } });
      return () => document.querySelectorAll(".floor").forEach((el) => el.classList.add("on"));
    });
  });
  return null;
}
