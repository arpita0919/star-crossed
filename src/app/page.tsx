import { Volume2 } from "lucide-react";
import { Game } from "@/components/Game";

export default function Home() {
  return (
    <div className="relative">
      <Game />
      {/*
        Sound reminder for the landing page only. Every screen renders through <Game />,
        and only the front page has an <h1> (the "Star Crossed" title), so the line shows
        when one is present. It sits inside main's bottom padding, so it never overlaps
        the card or adds scroll.
      */}
      <p className="pointer-events-none absolute inset-x-0 bottom-4 hidden items-center justify-center gap-1.5 font-display text-sm tracking-wide text-[#F9F6EE]/65 italic [body:has(main_h1)_&]:flex">
        <Volume2 size={13} strokeWidth={1.5} aria-hidden className="not-italic" />
        Make sure your sound is on
      </p>
    </div>
  );
}
