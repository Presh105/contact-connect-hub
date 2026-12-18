import { useEffect, useRef, type ReactNode } from "react";

export const isVideoUrl = (u: string) => /\.(mp4|webm|mov|m4v|ogv)(\?.*)?$/i.test(u || "");

/**
 * Video that starts muted when it scrolls into view and pauses when it leaves.
 * The viewer can turn the sound on with the player controls.
 */
export function AutoVideo({ src, className = "", controls = true }: { src: string; className?: string; controls?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.5 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [src]);
  return (
    <video
      ref={ref}
      src={src}
      muted
      loop
      playsInline
      controls={controls}
      preload="metadata"
      className={className}
    />
  );
}

/**
 * Tiny markup so the admin can style text without HTML.
 *
 * Line starts:  # big title   ## sub title   ! red alert box   + green box
 *               ? gold box   ~ blue box   - tick list   > quote   --- divider
 *               ![alt](photo-or-video-link)   (.mp4 / .webm plays on scroll, muted)
 * Inline:       **bold**   {orange:coloured text}   {glow:glowing}   {blink:blinking}
 *               [link text](https://...)
 * Colours:      red orange yellow green blue pink purple white
 */
const COLORS: Record<string, string> = {
  red: "#ff5a5f",
  orange: "#ffa726",
  yellow: "#ffe14d",
  green: "#3ddc84",
  blue: "#4fc3f7",
  pink: "#ff6ec7",
  purple: "#b388ff",
  white: "#ffffff",
};

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\{(\w+):(.+?)\}|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${keyBase}-${i++}`;
    if (m[1]) out.push(<strong key={k}>{inline(m[1], k)}</strong>);
    else if (m[2]) {
      const name = m[2].toLowerCase();
      const cls = name === "glow" ? "sc-glow" : name === "blink" ? "sc-blink" : "";
      const color = COLORS[name];
      out.push(
        <span key={k} className={cls} style={color ? { color, fontWeight: 600 } : undefined}>
          {inline(m[3], k)}
        </span>,
      );
    } else
      out.push(
        <a key={k} href={m[5]} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: COLORS.blue }}>
          {m[4]}
        </a>,
      );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const BOX: Record<string, string> = {
  "!": "border-red-400/60 bg-red-500/10 text-red-100",
  "+": "border-emerald-400/60 bg-emerald-500/10 text-emerald-100",
  "?": "border-amber-300/70 bg-amber-400/10 text-amber-100",
  "~": "border-sky-400/60 bg-sky-500/10 text-sky-100",
};

export function RichText({ text, className = "" }: { text: string; className?: string }) {
  const lines = (text || "").replace(/\r/g, "").split("\n");
  const nodes: ReactNode[] = [];
  let list: string[] = [];
  const flush = (k: number) => {
    if (!list.length) return;
    nodes.push(
      <ul key={`ul${k}`} className="my-3 space-y-2">
        {list.map((t, j) => (
          <li key={j} className="flex gap-2">
            <span style={{ color: COLORS.green }}>✔</span>
            <span>{inline(t, `l${k}-${j}`)}</span>
          </li>
        ))}
      </ul>,
    );
    list = [];
  };

  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (line.startsWith("- ")) return void list.push(line.slice(2));
    flush(idx);
    if (!line) return;
    const key = `r${idx}`;
    const img = line.match(/^!\[([^\]]*)\]\((\S+?)\)$/);
    if (img)
      return void nodes.push(
        isVideoUrl(img[2]) ? (
          <AutoVideo key={key} src={img[2]} className="my-4 w-full rounded-xl border border-white/10 bg-black" />
        ) : (
          <img key={key} src={img[2]} alt={img[1]} loading="lazy" className="my-4 w-full rounded-xl border border-white/10" />
        ),
      );
    if (line === "---") return void nodes.push(<hr key={key} className="my-6 border-white/15" />);
    if (line.startsWith("## "))
      return void nodes.push(<h3 key={key} className="mt-6 mb-2 text-xl font-bold">{inline(line.slice(3), key)}</h3>);
    if (line.startsWith("# "))
      return void nodes.push(<h2 key={key} className="mt-6 mb-3 text-2xl font-extrabold leading-tight md:text-3xl">{inline(line.slice(2), key)}</h2>);
    if (line.startsWith("> "))
      return void nodes.push(
        <blockquote key={key} className="my-4 border-l-4 border-orange-400 pl-4 italic opacity-90">{inline(line.slice(2), key)}</blockquote>,
      );
    const b = line[0];
    if (BOX[b] && line[1] === " ")
      return void nodes.push(
        <div key={key} className={`my-4 rounded-xl border-2 p-4 font-medium ${BOX[b]}`}>{inline(line.slice(2), key)}</div>,
      );
    nodes.push(<p key={key} className="my-3 leading-7">{inline(line, key)}</p>);
  });
  flush(lines.length);
  return <div className={className}>{nodes}</div>;
}

/** Shared animation CSS for the product pages. */
export function SalesStyles() {
  return (
    <style>{`
      @keyframes sc-pulse { 0%,100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(255,167,38,.55);} 50% { transform: scale(1.035); box-shadow: 0 0 28px 8px rgba(255,167,38,.35);} }
      @keyframes sc-fade { 0%,100% { opacity: 1;} 50% { opacity: .35;} }
      @keyframes sc-glow { 0%,100% { text-shadow: 0 0 4px currentColor;} 50% { text-shadow: 0 0 16px currentColor, 0 0 30px currentColor;} }
      @keyframes sc-shine { 0% { background-position: -200% 0;} 100% { background-position: 200% 0;} }
      @keyframes sc-rise { from { opacity: 0; transform: translateY(24px);} to { opacity: 1; transform: none;} }
      @keyframes sc-pop { from { opacity: 0; transform: scale(.94);} to { opacity: 1; transform: none;} }
      .sc-buy { animation: sc-pulse 2.6s ease-in-out infinite; background-image: linear-gradient(110deg,#ff9800 20%,#ffd54f 40%,#ff9800 60%); background-size: 200% 100%; }
      .sc-buy:hover { animation: sc-pulse 2.6s ease-in-out infinite, sc-shine 1.6s linear infinite; }
      .sc-blink { animation: sc-fade 1.8s ease-in-out infinite; }
      .sc-glow { animation: sc-glow 2.2s ease-in-out infinite; }
      .sc-rise { animation: sc-rise .7s ease both; }
      .sc-pop { animation: sc-pop .25s ease both; }
      .sc-urgent { animation: sc-fade 1s ease-in-out infinite; }
      @media (prefers-reduced-motion: reduce) { .sc-buy,.sc-blink,.sc-glow,.sc-rise,.sc-urgent { animation: none !important; } }
    `}</style>
  );
}
