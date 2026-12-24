"use client";
import { useEffect } from "react";
import { isCine, whenChosen } from "@/lib/view";
import { FAIL_EVENT } from "@/lib/world";

/** The sound of the film (lib/sound). The simple page is silent, and does not even load the code. */
export default function Sound() {
  useEffect(() => {
    let gone = false;
    let stop: (() => void) | null = null;
    const forget = whenChosen(() => {
      if (!isCine()) return;
      import("@/lib/sound/player").then(
        ({ playFilm }) => {
          if (!gone && isCine()) stop = playFilm();
        },
        () => {} // the film works without it
      );
    });
    const quiet = () => {
      stop?.();
      stop = null;
    };
    window.addEventListener(FAIL_EVENT, quiet);
    return () => {
      gone = true;
      forget();
      quiet();
      window.removeEventListener(FAIL_EVENT, quiet);
    };
  }, []);
  return null;
}
