"use client";
import { useState } from "react";
import { site, whatsappLink } from "@/config/site";

const needs = ["A first website", "A better website", "A web application", "Something else"];

// FormSubmit forwards the message straight to the inbox in config/site.js.
// The first message ever sent makes FormSubmit email an activation link to that inbox.
const ENDPOINT = `https://formsubmit.co/ajax/${site.email}`;

export default function ContactForm() {
  const [data, setData] = useState({ name: "", contact: "", need: needs[0], message: "" });
  const [state, setState] = useState("idle"); // idle | sending | sent | failed
  const [error, setError] = useState("");
  const set = (k) => (e) => {
    setData({ ...data, [k]: e.target.value });
    setError("");
    if (state !== "sending") setState("idle");
  };
  const glow = [data.name.trim(), data.contact.trim(), data.message.trim().length > 20].filter(Boolean).length;
  const text = `Hello Albaraa,\n\n${data.message.trim()}\n\nWhat I need: ${data.need}\nMy name: ${data.name.trim()}\nHow to reach me: ${data.contact.trim()}`;

  const firstMissing = () => (!data.name.trim() ? "name" : !data.contact.trim() ? "reach" : !data.message.trim() ? "message" : "");

  const submit = async (e) => {
    e.preventDefault();
    if (state === "sending") return;
    const missing = firstMissing();
    if (missing) {
      setError("Please fill in your name, a way to reach you, and a short message.");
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
          _subject: `New project enquiry from ${data.name.trim()}`,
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
      setError("Copying is blocked in this browser. Select your text and copy it manually.");
    }
  };

  return (
    <div className="contact-grid">
      <form onSubmit={submit} noValidate>
        <label htmlFor="name">Your name</label>
        <input id="name" name="name" autoComplete="name" required value={data.name} onChange={set("name")} />
        <label htmlFor="reach">Email or phone, so I can reply</label>
        <input id="reach" name="contact" autoComplete="email" required value={data.contact} onChange={set("contact")} />
        <fieldset>
          <legend>What do you need?</legend>
          {needs.map((n) => (
            <label key={n} className="chip">
              <input type="radio" name="need" value={n} checked={data.need === n} onChange={set("need")} />
              <span>{n}</span>
            </label>
          ))}
        </fieldset>
        <label htmlFor="message">About your business or idea</label>
        <textarea id="message" name="message" rows={5} required value={data.message} onChange={set("message")} />
        <p role="alert" className="error">{error}</p>
        <div className="actions">
          <button type="submit" className="btn" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send message"}</button>
          <a className="btn btn-ghost" href={whatsappLink(text)} target="_blank" rel="noreferrer">Send on WhatsApp</a>
        </div>
        <div role="status" className="status">
          {state === "sent" && <p>Thank you. Your message is on its way to me, and I’ll reply soon.</p>}
          {state === "failed" && (
            <p className="failed">
              That didn’t go through. Please <a href={`mailto:${site.email}?subject=${encodeURIComponent("Project enquiry")}&body=${encodeURIComponent(text)}`}>send it by email</a>, use WhatsApp above,{" "}
              <button type="button" className="linklike" onClick={copy}>or copy your message</button>.
            </p>
          )}
        </div>
        <noscript>
          <p>Prefer email? Write to <a href={`mailto:${site.email}`}>{site.email}</a>.</p>
        </noscript>
      </form>
      <div className="lamp" data-glow={glow} aria-hidden="true">
        <div className="lamp-window"><i /><i /><i /><i /></div>
        <p>{glow === 0 ? "Your window is dark." : glow < 3 ? "Warming up…" : "Lights on."}</p>
      </div>
    </div>
  );
}
