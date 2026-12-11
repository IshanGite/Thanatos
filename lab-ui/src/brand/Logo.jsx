// The one THANATOS mark, used by the site, the console, the loading screen and the browser tab.
// It is a Θ (theta), the letter the Greeks wrote for thanatos: here the ring is the system and the bar is the check,
// holding one red figure.
import React from "react";
import "./logo.css";

export function Mark({ size = 28, className = "" }) {
  return (
    <svg className={`mk ${className}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle className="mk-ticks" cx="32" cy="32" r="29.5" fill="none" strokeWidth="3" strokeDasharray="1.2 6.52" />
      <circle className="mk-ring" cx="32" cy="32" r="21" fill="none" strokeWidth="4.5" strokeDasharray="60 6" strokeDashoffset="-3" />
      <path className="mk-bar" d="M14 32 H50" strokeWidth="4.5" fill="none" />
      <rect className="mk-core" x="27" y="27" width="10" height="10" transform="rotate(45 32 32)" />
    </svg>
  );
}

export default function Logo({ size = 28 }) {
  return (<span className="logo"><Mark size={size} /><b>THANATOS</b></span>);
}
