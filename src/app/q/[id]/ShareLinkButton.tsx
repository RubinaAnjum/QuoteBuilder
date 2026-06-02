"use client";

import { useState } from "react";

export function ShareLinkButton() {
  const [copied, setCopied] = useState(false);

  function copy() {
    const url = window.location.href;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <button
      onClick={copy}
      className="lift inline-flex items-center gap-2 rounded-full border border-white/60 bg-white/70 px-4 py-1.5 text-sm font-medium text-zinc-800 shadow-sm backdrop-blur transition hover:bg-white/90"
    >
      {copied ? (
        <>
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 text-emerald-600">
            <path
              fillRule="evenodd"
              d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
              clipRule="evenodd"
            />
          </svg>
          Link copied
        </>
      ) : (
        <>
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
            <path d="M8.5 1A1.5 1.5 0 0 0 7 2.5v1A1.5 1.5 0 0 0 8.5 5h3A1.5 1.5 0 0 0 13 3.5v-1A1.5 1.5 0 0 0 11.5 1h-3Z" />
            <path
              fillRule="evenodd"
              d="M4 5a2 2 0 0 1 2-2 3 3 0 0 0 3 3h2a3 3 0 0 0 3-3 2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5Zm5.5 5.75a.75.75 0 0 0-1.5 0v3.5a.75.75 0 0 0 1.5 0v-3.5Zm2.75-.75a.75.75 0 0 0-.75.75v3.5a.75.75 0 0 0 1.5 0v-3.5a.75.75 0 0 0-.75-.75Z"
              clipRule="evenodd"
            />
          </svg>
          Copy share link
        </>
      )}
    </button>
  );
}
