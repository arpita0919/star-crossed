"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const EASE = [0.22, 1, 0.36, 1] as const;

/** The 4-letter code with a one-click copy that confirms itself. */
export function RoomCode({ code, size = "lg" }: { code: string; size?: "lg" | "sm" }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Clipboard API is unavailable on insecure origins; fall back to a selection copy.
      const el = document.createElement("textarea");
      el.value = code;
      el.setAttribute("readonly", "");
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      el.remove();
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  };

  const big = size === "lg";

  return (
    <div className="flex items-center gap-3">
      <span
        className={`font-mono font-medium text-ink tabular-nums ${
          big ? "text-[44px] tracking-[0.28em]" : "text-[22px] tracking-[0.22em]"
        }`}
        aria-label={`Room code ${code.split("").join(" ")}`}
      >
        {code}
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Code copied" : "Copy room code"}
        className={`press flex h-9 items-center gap-1.5 overflow-hidden rounded-full border px-3.5 text-[13px] ${
          copied ? "border-gold/50 text-gold" : "border-hair-strong text-muted hover:text-ink"
        }`}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={copied ? "y" : "n"}
            className="flex items-center gap-1.5"
            initial={{ opacity: 0, filter: "blur(2px)", transform: "scale(0.9)" }}
            animate={{ opacity: 1, filter: "blur(0px)", transform: "scale(1)" }}
            exit={{ opacity: 0, filter: "blur(2px)", transform: "scale(0.9)" }}
            transition={{ duration: 0.15, ease: EASE }}
          >
            {copied ? <Check size={14} strokeWidth={1.5} /> : <Copy size={14} strokeWidth={1.5} />}
            {copied ? "Copied" : "Copy"}
          </motion.span>
        </AnimatePresence>
      </button>
    </div>
  );
}
