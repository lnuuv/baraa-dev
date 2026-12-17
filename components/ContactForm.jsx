"use client";
import { useState } from "react";
import { site, emailIsPlaceholder } from "@/config/site";

const needs = ["A first website", "A better website", "A web application", "Something else"];

export default function ContactForm() {
  const [data, setData] = useState({ name: "", need: needs[0], message: "" });
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const set = (k) => (e) => { setData({ ...data, [k]: e.target.value }); setError(""); setStatus(""); };
  const glow = [data.name.trim(), data.message.trim().length > 10, data.message.trim().length > 60].filter(Boolean).length;

  const subject = `${data.need} — ${data.name.trim()}`;
  const body = `Hello Albaraa,\n\n${data.message.trim()}\n\nWhat I need: ${data.need}\nMy name: ${data.name.trim()}`;

  const validate = () => {
    if (data.name.trim() && data.message.trim()) return true;
    setError("Add your name and a short message first.");
    document.getElementById(data.name.trim() ? "message" : "name").focus();
    return false;
  };

  const send = (e) => {
    e.preventDefault();
    if (emailIsPlaceholder || !validate()) return;
    window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setStatus("Your email app should now be open with the message ready. If nothing happened, use “Copy message”.");
  };

  const copy = async () => {
    if (!validate()) return;
    try {
      await navigator.clipboard.writeText(body);
      setStatus("Message copied.");
    } catch {
      setError("Copying is blocked in this browser. Select your text and copy it manually.");
    }
  };

  const whatsapp = () => {
    if (validate()) window.open(`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(body)}`, "_blank", "noopener");
  };

  return (
    <div className="contact-grid">
      <form onSubmit={send} noValidate>
        {emailIsPlaceholder && (
          <p className="notice">
            <strong>Contact address not set yet.</strong> Sending is off until a real email is added in <code>config/site.js</code>. You can still write and copy your message.
          </p>
        )}
        <label htmlFor="name">Your name</label>
        <input id="name" name="name" autoComplete="name" required value={data.name} onChange={set("name")} />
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
          <button type="submit" className="btn" disabled={emailIsPlaceholder}>Send by email</button>
          <button type="button" className="btn btn-ghost" onClick={copy}>Copy message</button>
          {site.whatsapp && <button type="button" className="btn btn-ghost" onClick={whatsapp}>Send on WhatsApp</button>}
        </div>
        <p role="status" className="status">{status}</p>
        <noscript>
          <p>{emailIsPlaceholder ? "A contact address will be added soon." : <a href={`mailto:${site.email}`}>Email {site.email}</a>}</p>
        </noscript>
      </form>
      <div className="lamp" data-glow={glow} aria-hidden="true">
        <div className="lamp-window"><i /><i /><i /><i /></div>
        <p>{glow === 0 ? "Your window is dark." : glow < 3 ? "Warming up…" : "Lights on."}</p>
      </div>
    </div>
  );
}
