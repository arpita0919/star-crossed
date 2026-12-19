"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Loader2 } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { GameApi } from "@/hooks/use-game";
import { StarMark } from "./star-mark";

const EASE = [0.22, 1, 0.36, 1] as const;

export function FrontPage({ game }: { game: GameApi }) {
  const [name, setName] = useState("");
  const [partner, setPartner] = useState("");
  const [code, setCode] = useState("");
  const [sameDevice, setSameDevice] = useState(false);
  const ids = { name: useId(), partner: useId(), code: useId(), toggle: useId(), error: useId() };
  const nameRef = useRef<HTMLInputElement>(null);

  // An invite link (/?join=ABCD) fills in the code, so the partner only adds their name.
  useEffect(() => {
    const url = new URL(window.location.href);
    const invited = (url.searchParams.get("join") ?? "").toUpperCase().replace(/[^A-Z]/g, "");
    if (invited.length !== 4) return;
    url.searchParams.delete("join");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    queueMicrotask(() => {
      setCode(invited);
      nameRef.current?.focus();
    });
  }, []);

  const busy = game.pending !== null;
  const offline = !game.online;

  const create = (e: FormEvent) => {
    e.preventDefault();
    if (busy || offline) return;
    game.createRoom(name, sameDevice, partner);
  };

  const join = (e: FormEvent) => {
    e.preventDefault();
    if (busy || offline || code.length !== 4) return;
    game.joinRoom(code, name);
  };

  return (
    <div className="mx-auto flex w-full max-w-[440px] flex-col items-center">
      <div className="relative isolate flex flex-col items-center">
        {/* Soft starlight bloom behind the title, as if the letters were lit from behind. */}
        <div
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[300px] w-[640px] max-w-[100vw] -translate-x-1/2 -translate-y-1/2"
          style={{
            background:
              "radial-gradient(ellipse 50% 50% at 50% 55%, rgb(249 246 238 / 0.16) 0%, rgb(185 203 224 / 0.08) 45%, rgb(185 203 224 / 0) 75%)",
          }}
        />
        <StarMark size={26} className="text-horizon drop-shadow-[0_0_8px_rgb(244_201_107/0.6)]" />
        <h1 className="mt-5 text-center font-display text-[64px] leading-[1] tracking-[-0.02em] sm:text-[84px]">
          <span className="text-starlight [text-shadow:0_0_24px_rgb(249_246_238/0.35),0_0_2px_rgb(249_246_238/0.4)]">
            Star
          </span>{" "}
          <span className="bg-[linear-gradient(180deg,#B9CBE0_30%,#E9D7AE_100%)] bg-clip-text text-transparent">
            Crossed
          </span>
        </h1>
      </div>
      <p className="mt-5 max-w-[34ch] text-center text-[16px] leading-relaxed text-[#C3CADB] [text-shadow:0_1px_14px_rgb(6_13_26/0.95),0_0_4px_rgb(6_13_26/0.8)]">
        Draw a secret constellation. Your partner connects every star by knowing you.
      </p>

      <div className="card mt-10 w-full p-8">
        <form onSubmit={create} noValidate>
          <label htmlFor={ids.name} className="text-[14px] text-ink">
            Your name
          </label>
          <input
            id={ids.name}
            ref={nameRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            autoComplete="nickname"
            placeholder="What your partner calls you"
            className="field mt-2"
          />

          <AnimatePresence initial={false}>
            {sameDevice ? (
              <motion.div
                key="partner"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0, transition: { duration: 0.16 } }}
                transition={{ duration: 0.3, ease: EASE }}
                className="overflow-hidden"
              >
                <label htmlFor={ids.partner} className="mt-4 block text-[14px] text-ink">
                  Your partner&rsquo;s name
                </label>
                <input
                  id={ids.partner}
                  value={partner}
                  onChange={(e) => setPartner(e.target.value)}
                  maxLength={24}
                  placeholder="Who's guessing"
                  className="field mt-2"
                />
              </motion.div>
            ) : null}
          </AnimatePresence>

          <button type="submit" disabled={busy || offline} className="btn-gold press mt-6 w-full">
            {game.pending === "create" ? <Loader2 size={18} strokeWidth={1.5} className="animate-spin" /> : null}
            Create a Room
          </button>

          <div className="mt-4 flex items-center justify-between gap-4">
            <label htmlFor={ids.toggle} className="text-[13px] text-muted">
              Same-Device Mode
              <span className="block text-[12px] opacity-80">Take turns on one laptop</span>
            </label>
            <button
              id={ids.toggle}
              type="button"
              role="switch"
              aria-checked={sameDevice}
              onClick={() => setSameDevice((v) => !v)}
              className={`press relative h-6 w-10 shrink-0 rounded-full border ${
                sameDevice ? "border-gold bg-gold" : "border-hair-strong bg-well"
              }`}
            >
              <span
                aria-hidden
                className={`absolute top-1/2 left-[3px] size-4 -translate-y-1/2 rounded-full transition-[translate,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  sameDevice ? "translate-x-4 bg-night" : "bg-muted"
                }`}
              />
            </button>
          </div>
        </form>

        <div className="my-7 flex items-center gap-3" aria-hidden>
          <span className="h-px flex-1 bg-hair" />
          <span className="font-display text-[17px] text-muted italic">or</span>
          <span className="h-px flex-1 bg-hair" />
        </div>

        <form onSubmit={join} className="flex gap-2" noValidate>
          <label htmlFor={ids.code} className="sr-only">
            Join with 4-Letter Code
          </label>
          <input
            id={ids.code}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4));
              if (game.error) game.clearError();
            }}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            placeholder="4-letter code"
            aria-invalid={Boolean(game.error)}
            aria-describedby={game.error ? ids.error : undefined}
            className="field min-w-0 flex-1 font-mono tracking-[0.2em] tabular-nums placeholder:font-sans placeholder:tracking-normal aria-[invalid=true]:border-coral"
          />
          <button
            type="submit"
            disabled={busy || offline || code.length !== 4}
            className="btn-quiet press h-12 shrink-0"
          >
            {game.pending === "join" ? (
              <Loader2 size={16} strokeWidth={1.5} className="animate-spin" />
            ) : (
              <ArrowRight size={16} strokeWidth={1.5} />
            )}
            Join
          </button>
        </form>

        <p id={ids.error} role="alert" className="mt-3 min-h-5 text-[13px] text-coral">
          {game.error ?? (offline ? "Reaching the sky..." : "")}
        </p>
      </div>
    </div>
  );
}
