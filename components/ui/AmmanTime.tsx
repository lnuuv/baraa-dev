"use client";
import { useEffect, useRef } from "react";
import { site } from "@/config/site";

/** Live local time in Amman. The server renders a placeholder; the browser fills it in. */
export default function AmmanTime({ seconds = false }: { seconds?: boolean }) {
  const ref = useRef<HTMLTimeElement>(null);
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: site.city.timeZone,
      hour: "2-digit",
      minute: "2-digit",
      ...(seconds ? { second: "2-digit" } : {}),
      hourCycle: "h23",
    });
    const tick = () => {
      if (ref.current) ref.current.textContent = fmt.format(new Date());
    };
    tick();
    const id = window.setInterval(tick, seconds ? 1000 : 15000);
    return () => window.clearInterval(id);
  }, [seconds]);
  return (
    <time ref={ref} dir="ltr" suppressHydrationWarning>
      {seconds ? "--:--:--" : "--:--"}
    </time>
  );
}
