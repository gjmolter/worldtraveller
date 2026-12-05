import { useEffect, useId, useRef, useState } from "react";
import { FiX } from "react-icons/fi";

export default function ShareDialog({ image, url, error, onClose, onRetry }) {
  const headingId = useId();
  const panel = useRef(null);
  const link = useRef(null);
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current.querySelector("button").focus();
    const onKeyDown = event => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
      if (event.key !== "Tab") return;
      const controls = [...panel.current.querySelectorAll('button:not([disabled]),a[href],input:not([disabled])')];
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [onClose]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus("Copied");
    } catch {
      link.current.focus();
      link.current.select();
      setCopyStatus(document.execCommand("copy") ? "Copied" : "Select the link and copy it");
    }
  }

  return (
    <div className="shareDialogOverlay" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="shareDialog" role="dialog" aria-modal="true" aria-labelledby={headingId} ref={panel}>
        <header className="shareDialogHeading">
          <h2 id={headingId}>Share your travel map</h2>
          <button type="button" className="shareClose" aria-label="Close share preview" onClick={onClose}><FiX aria-hidden="true" /></button>
        </header>
        <div className="shareImagePreview" aria-busy={!image && !error}>
          {image ? <img src={image} alt="Your travel map" /> : <p role="status">{error || "Preparing your map…"}</p>}
          {error && <button type="button" onClick={onRetry}>Try image again</button>}
        </div>
        <div className="shareLinkControls">
          <input ref={link} aria-label="Shareable map link" readOnly value={url} onFocus={event => event.target.select()} />
          <button type="button" onClick={copyLink}>{copyStatus === "Copied" ? "Copied" : "Copy link"}</button>
        </div>
        <footer className="shareActions">
          <span role="status">{copyStatus || "Anyone with this link can view this map."}</span>
          {image ? <a className="shareDownload" href={image} download="cpbr-atlas-map.png">Download image</a> : <button className="shareDownload" type="button" disabled>Download image</button>}
        </footer>
      </section>
      <style jsx>{`
        .shareDialogOverlay { position:fixed; inset:0; z-index:100; display:flex; align-items:center; justify-content:center; padding:16px; background:rgba(35,34,31,.64); backdrop-filter:blur(6px); }
        .shareDialog { width:min(880px,100%); max-height:calc(100dvh - 32px); overflow-y:auto; padding:20px; border:1px solid rgba(54,53,51,.24); border-radius:18px; background:#f8f4e8; color:#363533; box-shadow:0 28px 80px rgba(25,24,22,.34); }
        .shareDialogHeading { position:static; width:auto; height:auto; display:flex; align-items:center; justify-content:space-between; gap:16px; margin:0 0 16px; padding:0; background:transparent; }
        h2 { margin:0; font-size:20px; line-height:1.3; }
        .shareClose { display:grid; place-items:center; flex:none; width:44px; height:44px; padding:0; border:1px solid #d4d0c4; border-radius:50%; background:transparent; color:#363533; font-size:24px; cursor:pointer; }
        .shareImagePreview { display:flex; align-items:center; justify-content:center; flex-direction:column; min-height:160px; background:#eee9dc; border-radius:10px; overflow:hidden; }
        .shareImagePreview img { display:block; width:100%; height:auto; max-height:56dvh; object-fit:contain; }
        .shareImagePreview p { margin:24px; text-align:center; }
        .shareLinkControls { display:flex; gap:8px; margin-top:16px; width:100%; }
        .shareLinkControls input { min-width:0; width:0; flex:1; padding:10px 12px; border:1px solid #ccc8bb; border-radius:8px; background:#fffdf7; color:#363533; font:inherit; font-size:12px; }
        .shareLinkControls button,.shareImagePreview button { flex:none; min-height:44px; padding:10px 14px; border:1px solid #3d7958; border-radius:8px; background:#2d2d2d; color:#b0dec0; font:inherit; font-size:13px; font-weight:700; cursor:pointer; }
        .shareActions { display:flex; justify-content:space-between; align-items:center; gap:16px; margin-top:16px; }
        .shareActions span { color:#68665e; font-size:12px; }
        .shareDownload { display:inline-block; flex:none; min-height:44px; padding:12px 16px; border:0; border-radius:999px; background:#367c52; color:white; font:inherit; font-size:14px; font-weight:700; text-decoration:none; cursor:pointer; }
        .shareDownload:disabled { opacity:.5; cursor:wait; }
        button:focus-visible,a:focus-visible,input:focus-visible { outline:3px solid #4f9a6f; outline-offset:3px; }
        @media(max-width:540px) { .shareDialog { padding:14px; } h2 { font-size:17px; } .shareActions { align-items:stretch; flex-direction:column; gap:10px; } .shareDownload { text-align:center; } .shareActions span { text-align:center; } }
      `}</style>
    </div>
  );
}
