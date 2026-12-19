"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Link2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const EASE = [0.22, 1, 0.36, 1] as const;

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Clipboard API is unavailable on insecure origins; fall back to a selection copy.
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    document.execCommand("copy");
    el.remove();
  }
}

/** A link that opens the front page with this room's code already filled in. */
export function inviteLink(code: string) {
  return `${window.location.origin}/?join=${code}`;
}

/** The 4-letter code with one-click copies (code, and optionally an invite link) that confirm themselves. */
export function RoomCode({ code, size = "lg", withLink = false }: { code: string; size?: "lg" | "sm"; withLink?: boolean }) {
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = async (what: "code" | "link") => {
    await copyText(what === "code" ? code : inviteLink(code));
    setCopied(what);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), 1800);
  };

  const big = size === "lg";

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span
        className={`font-mono font-medium text-ink tabular-nums ${
          big ? "text-[44px] tracking-[0.28em]" : "text-[22px] tracking-[0.22em]"
        }`}
        aria-label={`Room code ${code.split("").join(" ")}`}
      >
        {code}
      </span>
      <CopyButton
        done={copied === "code"}
        onClick={() => copy("code")}
        label="Copy"
        doneLabel="Copied"
        aria={copied === "code" ? "Code copied" : "Copy room code"}
        icon={<Copy size={14} strokeWidth={1.5} />}
      />
      {withLink ? (
        <CopyButton
          done={copied === "link"}
          onClick={() => copy("link")}
          label="Copy link"
          doneLabel="Link copied"
          aria={copied === "link" ? "Invite link copied" : "Copy invite link"}
          icon={<Link2 size={14} strokeWidth={1.5} />}
        />
      ) : null}
    </div>
  );
}

function CopyButton({
  done,
  onClick,
  label,
  doneLabel,
  aria,
  icon,
}: {
  done: boolean;
  onClick: () => void;
  label: string;
  doneLabel: string;
  aria: string;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={aria}
      className={`press flex h-9 items-center gap-1.5 overflow-hidden rounded-full border px-3.5 text-[13px] ${
        done ? "border-gold/50 text-gold" : "border-hair-strong text-muted hover:text-ink"
      }`}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={done ? "y" : "n"}
          className="flex items-center gap-1.5"
          initial={{ opacity: 0, filter: "blur(2px)", transform: "scale(0.9)" }}
          animate={{ opacity: 1, filter: "blur(0px)", transform: "scale(1)" }}
          exit={{ opacity: 0, filter: "blur(2px)", transform: "scale(0.9)" }}
          transition={{ duration: 0.15, ease: EASE }}
        >
          {done ? <Check size={14} strokeWidth={1.5} /> : icon}
          {done ? doneLabel : label}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
