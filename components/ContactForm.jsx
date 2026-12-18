"use client";
import { useState } from "react";
import { site, whatsappLink } from "@/config/site";

// FormSubmit forwards the message straight to the inbox in config/site.js.
// The first message ever sent makes FormSubmit email an activation link to that inbox.
const ENDPOINT = `https://formsubmit.co/ajax/${site.email}`;

export default function ContactForm({ t }) {
  const needs = t.needs;
  const [data, setData] = useState({ name: "", contact: "", need: needs[0], message: "" });
  const [state, setState] = useState("idle"); // idle | sending | sent | failed
  const [error, setError] = useState("");
  const set = (k) => (e) => {
    setData({ ...data, [k]: e.target.value });
    setError("");
    if (state !== "sending") setState("idle");
  };
  const glow = [data.name.trim(), data.contact.trim(), data.message.trim().length > 20].filter(Boolean).length;
  const text = `${t.textHello}\n\n${data.message.trim()}\n\n${t.textNeed}: ${data.need}\n${t.textName}: ${data.name.trim()}\n${t.textReach}: ${data.contact.trim()}`;

  const firstMissing = () => (!data.name.trim() ? "name" : !data.contact.trim() ? "reach" : !data.message.trim() ? "message" : "");

  const submit = async (e) => {
    e.preventDefault();
    if (state === "sending") return;
    const missing = firstMissing();
    if (missing) {
      setError(t.missing);
      document.getElementById(missing).focus();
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

  return (
    <div className="contact-grid">
      <form onSubmit={submit} noValidate>
        <label htmlFor="name">{t.name}</label>
        <input id="name" name="name" dir="auto" autoComplete="name" required value={data.name} onChange={set("name")} />
        <label htmlFor="reach">{t.reach}</label>
        <input id="reach" name="contact" dir="auto" autoComplete="email" required value={data.contact} onChange={set("contact")} />
        <fieldset>
          <legend>{t.need}</legend>
          {needs.map((n) => (
            <label key={n} className="chip">
              <input type="radio" name="need" value={n} checked={data.need === n} onChange={set("need")} />
              <span>{n}</span>
            </label>
          ))}
        </fieldset>
        <label htmlFor="message">{t.message}</label>
        <textarea id="message" name="message" dir="auto" rows={5} required value={data.message} onChange={set("message")} />
        <p role="alert" className="error">{error}</p>
        <div className="actions">
          <button type="submit" className="btn" disabled={state === "sending"}>{state === "sending" ? t.sending : t.send}</button>
          <a className="btn btn-ghost" href={whatsappLink(text)} target="_blank" rel="noreferrer">{t.whatsapp}</a>
        </div>
        <div role="status" className="status">
          {state === "sent" && <p>{t.sent}</p>}
          {state === "failed" && (
            <p className="failed">
              {t.failedA}{" "}
              <a href={`mailto:${site.email}?subject=${encodeURIComponent(t.mailSubject)}&body=${encodeURIComponent(text)}`}>{t.failedEmail}</a>
              {t.failedB}{" "}
              <button type="button" className="linklike" onClick={copy}>{t.failedCopy}</button>.
            </p>
          )}
        </div>
        <noscript>
          <p>{t.noscript} <a href={`mailto:${site.email}`}>{site.email}</a>.</p>
        </noscript>
      </form>
      <div className="lamp" data-glow={glow} aria-hidden="true">
        <div className="lamp-window"><i /><i /><i /><i /></div>
        <p>{t.lamp[glow === 0 ? 0 : glow < 3 ? 1 : 2]}</p>
      </div>
    </div>
  );
}
