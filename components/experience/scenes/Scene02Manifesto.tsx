import type { Copy } from "@/content/copy";

/** Act 2 · The statement switches on word by word while the camera glides into the city. */
export default function Scene02Manifesto({ t }: { t: Copy }) {
  const m = t.manifesto;
  return (
    <section id="manifesto" className="scene manifesto" aria-labelledby="manifesto-title" data-scene="manifesto">
      <div className="manifesto-inner">
        <h2 id="manifesto-title" className="eyebrow" data-eyebrow>
          (01) {m.eyebrow}
        </h2>
        <p className="manifesto-text" data-manifesto>
          {m.before} <mark>{m.highlight}</mark> {m.after}
        </p>
      </div>
    </section>
  );
}
