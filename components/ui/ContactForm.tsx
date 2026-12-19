"use client";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { site, whatsappLink } from "@/config/site";
import type { Copy } from "@/content/copy";
import { world } from "@/lib/world";

// FormSubmit forwards the message straight to the inbox in config/site.ts.
// The first message ever sent makes FormSubmit email an activation link to that inbox.
const ENDPOINT = `https://formsubmit.co/ajax/${site.email}`;

type Field = "name" | "contact" | "need" | "message";
type State = "idle" | "sending" | "sent" | "failed";

export default function ContactForm({ t, send }: { t: Copy["contact"]["form"]; send: string }) {
  const needs = t.needs;
  const [data, setData] = useState<Record<Field, string>>({ name: "", contact: "", need: needs[0], message: "" });
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState("");
  const set = (k: Field) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setData({ ...data, [k]: e.target.value });
    setError("");
    if (state !== "sending") setState("idle");
  };
  // three steps of light: a name, a way to reply, and a few real lines
  const glow = [data.name.trim(), data.contact.trim(), data.message.trim().length > 20].filter(Boolean).length;
  const text = `${t.textHello}\n\n${data.message.trim()}\n\n${t.textNeed}: ${data.need}\n${t.textName}: ${data.name.trim()}\n${t.textReach}: ${data.contact.trim()}`;

  // the lamp in the 3D world follows the form
  useEffect(() => {
    world.glow = state === "sent" ? 1 : glow / 3;
    world.invalidate();
  }, [glow, state]);

  const firstMissing = () => (!data.name.trim() ? "name" : !data.contact.trim() ? "reach" : !data.message.trim() ? "message" : "");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (state === "sending") return;
    const missing = firstMissing();
    if (missing) {
      setError(t.missing);
      document.getElementById(missing)?.focus();
      return;
    }
    setState("sending");
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: data.name.trim(),
          contact: data.contact.trim(),
          ...(data.contact.includes("@") ? { email: data.contact.trim() } : {}),
          need: data.need,
          message: data.message.trim(),
          _subject: `${t.subject} ${data.name.trim()}`,
          _template: "table",
          _captcha: "false",
          _honey: "",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || String(json.success) === "false") throw new Error("not delivered");
      setState("sent");
      setData({ name: "", contact: "", need: needs[0], message: "" });
    } catch {
      setState("failed");
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setError("");
    } catch {
      setError(t.copyBlocked);
    }
  };

  const lit = state === "sent" ? 3 : glow;

  return (
    <div className="contact-grid">
      <form onSubmit={submit} noValidate className="form" data-reveal>
        <div className="field">
          <label htmlFor="name">{t.name}</label>
          <input id="name" name="name" dir="auto" autoComplete="name" required value={data.name} onChange={set("name")} />
        </div>
        <div className="field">
          <label htmlFor="reach">{t.reach}</label>
          <input id="reach" name="contact" dir="auto" autoComplete="email" required value={data.contact} onChange={set("contact")} />
        </div>
        <fieldset className="field">
          <legend>{t.need}</legend>
          <div className="chips">
            {needs.map((n) => (
              <label key={n} className="chip">
                <input type="radio" name="need" value={n} checked={data.need === n} onChange={set("need")} />
                <span>{n}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field">
          <label htmlFor="message">{t.message}</label>
          <textarea id="message" name="message" dir="auto" rows={5} required value={data.message} onChange={set("message")} />
        </div>
        <p role="alert" className="error">
          {error}
        </p>
        <div className="actions">
          <button type="submit" className="btn btn-primary" disabled={state === "sending"} data-magnetic data-cursor={send}>
            <span className="btn-label" data-text={state === "sending" ? t.sending : t.send}>
              {state === "sending" ? t.sending : t.send}
            </span>
          </button>
          <a className="btn btn-ghost" href={whatsappLink(text)} target="_blank" rel="noreferrer" data-magnetic>
            <span className="btn-label" data-text={t.whatsapp}>
              {t.whatsapp}
            </span>
          </a>
        </div>
        <div role="status" className="status">
          {state === "sent" && <p>{t.sent}</p>}
          {state === "failed" && (
            <p className="failed">
              {t.failedA}{" "}
              <a href={`mailto:${site.email}?subject=${encodeURIComponent(t.mailSubject)}&body=${encodeURIComponent(text)}`}>{t.failedEmail}</a>
              {t.failedB}{" "}
              <button type="button" className="linklike" onClick={copy}>
                {t.failedCopy}
              </button>
              .
            </p>
          )}
        </div>
        <noscript>
          <p>
            {t.noscript} <a href={`mailto:${site.email}`}>{site.email}</a>.
          </p>
        </noscript>
      </form>
      <div className="lamp" data-glow={lit} aria-hidden="true">
        <div className="lamp-window">
          <i />
          <i />
          <i />
          <i />
        </div>
        <p className="lamp-status mono">
          <span className="lamp-dots">
            {[0, 1, 2].map((i) => (
              <b key={i} className={i < lit ? "on" : ""} />
            ))}
          </span>
          {t.lamp[lit === 0 ? 0 : lit < 3 ? 1 : 2]}
        </p>
      </div>
    </div>
  );
}
