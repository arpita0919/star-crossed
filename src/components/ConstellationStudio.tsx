"use client";

import { Dices, Eraser, Loader2, Send, Sparkles, Undo2, Wand2 } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { GameApi } from "@/hooks/use-game";
import { placeShape, SHAPES } from "@/lib/shapes";
import { playPluck } from "@/lib/sound";
import {
  DIFFICULTY_DOTS,
  DIFFICULTY_LABEL,
  type Difficulty,
  type DotPoint,
  type Room,
} from "@/types/game";
import { SkyCanvas } from "./SkyCanvas";

/** `bankId` remembers which bank question filled this slot, so random picks never repeat. */
type Draft = { prompt: string; options: string[]; correctIndex: number | null; bankId?: number };

/**
 * Starter questions for couples and close friends. Players can edit every word,
 * and the pre-selected answer is only a placeholder until they mark the true one.
 */
const QUESTION_BANK: { prompt: string; options: [string, string, string, string] }[] = [
  { prompt: "What's my ideal Sunday morning?", options: ["Sleeping in late", "A long brunch out", "An early walk or run", "Coffee and a book in bed"] },
  { prompt: "My go-to midnight snack?", options: ["Cereal from the box", "Leftover pizza", "Something sweet", "Toast with anything on it"] },
  { prompt: "Where would I pick for our dream trip?", options: ["A beach with nothing to do", "A big city to explore", "Mountains and a cabin", "A road trip, no plan"] },
  { prompt: "My comfort movie vibe?", options: ["A cozy rom-com", "An animated classic", "Something with explosions", "One I can quote by heart"] },
  { prompt: "My hidden pet peeve?", options: ["Loud chewing", "People who are late", "Messy kitchens", "Slow walkers"] },
  { prompt: "My usual coffee or tea order?", options: ["Black coffee, no fuss", "Something sweet with foam", "Plain tea with milk", "I don't drink either"] },
  { prompt: "Which superpower would I pick?", options: ["Teleporting anywhere", "Reading minds", "Flying", "Stopping time"] },
  { prompt: "My favorite season?", options: ["Spring", "Summer", "Autumn", "Winter"] },
  { prompt: "What do I do first on a day off?", options: ["Sleep in", "Clean everything", "Make plans to go out", "Catch up on a show"] },
  { prompt: "What's my karaoke move?", options: ["A big power ballad", "An upbeat throwback", "A duet, always", "Watching, never singing"] },
  { prompt: "My ideal pizza?", options: ["Classic margherita", "Pepperoni all the way", "Loaded with veggies", "Pineapple, no apologies"] },
  { prompt: "How do I handle a rainy day?", options: ["Blanket and a movie", "Walk in it anyway", "Bake something", "Nap until it stops"] },
  { prompt: "Which pet would I choose?", options: ["A dog", "A cat", "Something unusual", "A plant, honestly"] },
  { prompt: "What makes me laugh hardest?", options: ["Silly animal videos", "Inside jokes", "Someone tripping (gently)", "Dry, deadpan humor"] },
  { prompt: "My perfect date night?", options: ["Dinner somewhere new", "Cooking together at home", "A concert or show", "A late walk, nowhere to be"] },
  { prompt: "What would I grab in a fire (after people)?", options: ["My phone", "Old photos", "A favorite piece of clothing", "My laptop"] },
  { prompt: "What's my secret talent?", options: ["Remembering birthdays", "Parallel parking", "Doing accents", "Finding the best snacks"] },
  { prompt: "How do I like to celebrate my birthday?", options: ["A big party", "A quiet dinner", "A surprise trip", "Pretend it isn't happening"] },
  { prompt: "My go-to comfort food?", options: ["Mac and cheese", "Noodle soup", "Fresh-baked bread", "A taste of home"] },
  { prompt: "Which would I rather skip forever?", options: ["Doing laundry", "Washing dishes", "Grocery shopping", "Making the bed"] },
  { prompt: "Early bird or night owl?", options: ["Up with the sun", "Best after midnight", "Depends on the day", "Tired at all hours"] },
  { prompt: "What do I always pack for a trip?", options: ["Way too many snacks", "A book I won't finish", "Extra chargers", "An outfit for every mood"] },
  { prompt: "My dream way to spend a lottery win?", options: ["Travel the world", "A house with a garden", "Treat everyone I love", "Save it and stay calm"] },
  { prompt: "Which song mood is most me?", options: ["Feel-good singalong", "Slow and moody", "Loud and fast", "Whatever's on the radio"] },
];

/** A fresh draft from the bank, with a placeholder true answer the player can change. */
const draftFromBank = (bankId: number): Draft => ({
  prompt: QUESTION_BANK[bankId].prompt,
  options: [...QUESTION_BANK[bankId].options],
  correctIndex: Math.floor(Math.random() * 4),
  bankId,
});

const shuffled = (n: number) => {
  const ids = Array.from({ length: n }, (_, i) => i);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
};

/** A random bank question that none of the other active questions is already using. */
function pickUnusedBankId(active: Draft[], index: number): number | null {
  const taken = new Set<number>();
  active.forEach((d, i) => {
    if (d.bankId !== undefined) taken.add(d.bankId);
    if (i === index) return;
    const prompt = d.prompt.trim().toLowerCase();
    QUESTION_BANK.forEach((q, b) => {
      if (q.prompt.toLowerCase() === prompt) taken.add(b);
    });
  });
  const free = QUESTION_BANK.map((_, b) => b).filter((b) => !taken.has(b));
  return free.length ? free[Math.floor(Math.random() * free.length)] : null;
}

const pillClass =
  "press flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[#F4C96B]/45 bg-[#F4C96B]/12 px-3 text-[12px] text-[#F6DFA6] backdrop-blur-md hover:border-[#F4C96B]/70 hover:bg-[#F4C96B]/20";

const LETTERS = ["A", "B", "C", "D"];
const MIN_GAP = 14;
/** Delay between stars when a generated shape pops in. */
const GENERATE_STAGGER_MS = 90;
const emptyDraft = (): Draft => ({ prompt: "", options: ["", "", "", ""], correctIndex: null });
const isComplete = (d: Draft) =>
  d.prompt.trim() !== "" && d.options.every((o) => o.trim() !== "") && d.correctIndex !== null;

export function ConstellationStudio({ game, room }: { game: GameApi; room: Room }) {
  const [difficulty, setDifficulty] = useState<Difficulty>(room.difficulty);
  const [dots, setDots] = useState<DotPoint[]>([]);
  const [title, setTitle] = useState("");
  const [snap, setSnap] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>(() => Array.from({ length: 12 }, emptyDraft));
  // Generate Shape: where each difficulty is in its cycle, and whether the title is the player's own.
  const [shapeCursor, setShapeCursor] = useState<Record<Difficulty, number>>({ easy: 0, medium: 0, hard: 0 });
  const [titleTouched, setTitleTouched] = useState(false);
  const [generating, setGenerating] = useState(false);
  const genTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const titleId = useId();
  const snapId = useId();

  const total = DIFFICULTY_DOTS[difficulty];
  const active = drafts.slice(0, total);
  const written = active.filter(isComplete).length;
  const partner = room.sameDevice ? room.gazer?.name ?? "your partner" : room.gazer?.name ?? "your partner";

  const { sendProgress } = game;
  useEffect(() => {
    const t = setTimeout(
      () => sendProgress({ difficulty, plotted: dots.length, written, titled: title.trim() !== "" }),
      150,
    );
    return () => clearTimeout(t);
  }, [sendProgress, difficulty, dots.length, written, title]);

  const cancelGenerate = () => {
    genTimers.current.forEach(clearTimeout);
    genTimers.current = [];
    setGenerating(false);
  };
  useEffect(() => {
    const timers = genTimers;
    return () => timers.current.forEach(clearTimeout);
  }, []);

  const shapes = SHAPES[difficulty];
  const nextShape = shapes[shapeCursor[difficulty] % shapes.length];

  /** Plots the next curated silhouette for this difficulty, star by star. */
  const generate = () => {
    cancelGenerate();
    const placed = placeShape(nextShape);
    setShapeCursor((c) => ({ ...c, [difficulty]: c[difficulty] + 1 }));
    if (!titleTouched) setTitle(nextShape.name);
    setDots([]);
    setGenerating(true);
    placed.forEach((_, i) => {
      genTimers.current.push(
        setTimeout(() => {
          setDots(placed.slice(0, i + 1));
          playPluck(i);
          if (i === placed.length - 1) {
            genTimers.current = [];
            setGenerating(false);
          }
        }, GENERATE_STAGGER_MS * (i + 1)),
      );
    });
  };

  const plot = (x: number, y: number) => {
    cancelGenerate();
    if (dots.length >= total) return;
    if (dots.some((d) => Math.hypot(d.x - x, d.y - y) < MIN_GAP)) return;
    playPluck(dots.length);
    setDots([...dots, { id: dots.length, x, y }]);
  };

  const chooseDifficulty = (d: Difficulty) => {
    cancelGenerate();
    setDifficulty(d);
    setDots((prev) => prev.slice(0, DIFFICULTY_DOTS[d]));
  };

  const updateDraft = (i: number, patch: Partial<Draft>) =>
    setDrafts((prev) => prev.map((d, j) => (j === i ? { ...d, ...patch } : d)));

  /** Fills every active question with unique bank questions. */
  const fillAll = () => {
    const picks = shuffled(QUESTION_BANK.length).slice(0, total);
    setDrafts((prev) => prev.map((d, i) => (i < total ? draftFromBank(picks[i]) : d)));
    playPluck(4);
  };

  /** Swaps one question for a bank question no other active question is using. */
  const randomize = (index: number) => {
    const bankId = pickUnusedBankId(drafts.slice(0, total), index);
    if (bankId === null) return;
    updateDraft(index, draftFromBank(bankId));
    playPluck(index);
  };

  const missing = useMemo(() => {
    if (dots.length < total) {
      const left = total - dots.length;
      return `Plot ${left} more star${left === 1 ? "" : "s"}.`;
    }
    if (!title.trim()) return "Give your Secret Picture a name.";
    const i = active.findIndex((d) => !isComplete(d));
    if (i >= 0) {
      const d = active[i];
      if (!d.prompt.trim() || d.options.some((o) => !o.trim())) return `Finish question ${i + 1}.`;
      return `Tap a letter to mark the true answer for question ${i + 1}.`;
    }
    return null;
  }, [dots.length, total, title, active]);

  const submit = () => {
    if (missing || game.pending === "submit") return;
    game.submitConstellation({
      difficulty,
      title: title.trim(),
      dots,
      questions: active.map((d, i) => ({
        id: `q${i + 1}`,
        prompt: d.prompt.trim(),
        options: d.options.map((o) => o.trim()),
        correctIndex: d.correctIndex ?? 0,
      })),
    });
  };

  return (
    <div className="mx-auto grid w-full max-w-[1080px] items-start gap-6 lg:grid-cols-[440px_1fr]">
      {/* Left: the sky */}
      <section className="card p-8 lg:sticky lg:top-24" aria-labelledby="studio-title">
        <h2 id="studio-title" className="font-display text-[34px] leading-tight text-ink">
          Constellation Studio
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          Choose how many stars, then click the sky to plot them in order.
        </p>

        <div role="radiogroup" aria-label="Difficulty" className="mt-6 grid grid-cols-3 gap-1 rounded-full border border-white/15 bg-[#081222]/75 p-1">
          {(Object.keys(DIFFICULTY_DOTS) as Difficulty[]).map((d) => {
            const on = d === difficulty;
            return (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => chooseDifficulty(d)}
                className={`press h-10 rounded-full text-[13px] ${
                  on ? "bg-gold font-medium text-night" : "text-muted hover:text-ink"
                }`}
              >
                {DIFFICULTY_LABEL[d]} <span className="opacity-70">&middot;</span>{" "}
                <span className="font-mono tabular-nums">{DIFFICULTY_DOTS[d]}</span>
              </button>
            );
          })}
        </div>

        <div className="relative mt-5">
          <SkyCanvas
            dots={dots}
            mode="studio"
            total={total}
            showGrid={snap}
            snap={snap}
            onPlot={plot}
            label={`Night sky canvas. ${dots.length} of ${total} stars plotted. Click to add a star.`}
          />
          {dots.length === 0 && !generating ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-5 flex flex-col items-center gap-1.5">
              <span className="text-[13px] text-muted">Click anywhere to plot your first star</span>
              <button
                type="button"
                onClick={generate}
                className="press pointer-events-auto flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] text-[#F6DFA6] underline decoration-[#F4C96B]/40 underline-offset-4 hover:decoration-[#F4C96B]"
              >
                <Sparkles size={13} strokeWidth={1.5} />
                or generate a shape
              </button>
            </div>
          ) : null}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-[14px] text-muted" aria-live="polite">
            <span className="font-mono text-ink tabular-nums">{dots.length}</span> of{" "}
            <span className="font-mono tabular-nums">{total}</span> stars
          </p>
          <button
            type="button"
            onClick={generate}
            title={`Next: ${nextShape.name}`}
            className="press flex h-9 items-center gap-1.5 rounded-full border border-[#F4C96B]/45 bg-[#F4C96B]/12 px-3.5 text-[13px] text-[#F6DFA6] backdrop-blur-md hover:border-[#F4C96B]/70 hover:bg-[#F4C96B]/20"
          >
            <Sparkles size={14} strokeWidth={1.5} />
            Generate Shape
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <label htmlFor={snapId} className="mr-1 flex cursor-pointer items-center gap-2 text-[13px] text-muted">
              <input
                id={snapId}
                type="checkbox"
                checked={snap}
                onChange={(e) => setSnap(e.target.checked)}
                className="size-4 accent-[#E8BE6F]"
              />
              Snap to Grid
            </label>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                cancelGenerate();
                setDots((d) => d.slice(0, -1));
              }}
              disabled={dots.length === 0}
              className="btn-quiet press h-9 px-3 text-[13px]"
            >
              <Undo2 size={14} strokeWidth={1.5} />
              Undo
            </button>
            <button
              type="button"
              onClick={() => {
                cancelGenerate();
                setDots([]);
              }}
              disabled={dots.length === 0}
              className="btn-quiet press h-9 px-3 text-[13px]"
            >
              <Eraser size={14} strokeWidth={1.5} />
              Clear
            </button>
          </div>
        </div>
      </section>

      {/* Right: the picture's name and the questions */}
      <section className="card p-8" aria-label="Secret Picture and questions">
        <label htmlFor={titleId} className="font-display text-[26px] text-ink">
          Secret Picture
        </label>
        <p className="mt-1 text-[14px] text-muted">
          What does your constellation show? {partner} sees this only at the end.
        </p>
        <input
          id={titleId}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            // Once the player names it, Generate Shape stops overwriting the name.
            setTitleTouched(e.target.value.trim() !== "");
          }}
          maxLength={40}
          placeholder="Paper Boat, Our Coffee Spot..."
          className="field mt-4 h-14 font-display text-[22px]"
        />

        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h3 className="font-display text-[26px] text-ink">Your questions</h3>
          <div className="flex items-center gap-3">
            <p className="text-[13px] text-muted">
              <span className="font-mono text-ink tabular-nums">{written}</span> of{" "}
              <span className="font-mono tabular-nums">{total}</span> ready
            </p>
            <button type="button" onClick={fillAll} className={pillClass} title="Fill every question from the starter bank">
              <Wand2 size={13} strokeWidth={1.5} />
              Fill All
            </button>
          </div>
        </div>
        <p className="mt-1 text-[14px] text-muted">
          One for each line. Write four answers, then tap a letter to mark the true one.
        </p>

        <ol className="mt-6 divide-y divide-hair border-t border-hair">
          {active.map((d, i) => (
            <QuestionEditor
              key={i}
              index={i}
              total={total}
              draft={d}
              onChange={(p) => updateDraft(i, p)}
              onRandomize={() => randomize(i)}
            />
          ))}
        </ol>

        <div className="mt-8 border-t border-hair pt-8">
          <button
            type="button"
            onClick={submit}
            disabled={Boolean(missing) || game.pending === "submit"}
            className="btn-gold press w-full"
          >
            {game.pending === "submit" ? (
              <Loader2 size={18} strokeWidth={1.5} className="animate-spin" />
            ) : (
              <Send size={16} strokeWidth={1.5} />
            )}
            {room.sameDevice ? "Hide it and hand over" : `Send the sky to ${partner}`}
          </button>
          <p className="mt-3 text-center text-[13px]" role="status">
            {game.error ? (
              <span className="text-coral">{game.error}</span>
            ) : missing ? (
              <span className="text-muted">{missing}</span>
            ) : (
              <span className="text-gold">Everything&rsquo;s ready.</span>
            )}
          </p>
        </div>
      </section>
    </div>
  );
}

function QuestionEditor({
  index,
  total,
  draft,
  onChange,
  onRandomize,
}: {
  index: number;
  total: number;
  draft: Draft;
  onChange: (patch: Partial<Draft>) => void;
  onRandomize: () => void;
}) {
  const promptId = useId();
  const from = index + 1;
  const to = index + 1 === total ? 1 : index + 2;

  return (
    <li className="py-6">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={promptId} className="text-[14px] font-medium text-ink">
          Question {index + 1}
        </label>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onRandomize}
            className={pillClass}
            aria-label={`Randomize question ${index + 1}`}
          >
            <Dices size={13} strokeWidth={1.5} />
            Randomize
          </button>
          <span className="font-mono text-[12px] text-muted tabular-nums">
            {from} &rarr; {to}
          </span>
        </div>
      </div>
      <input
        id={promptId}
        value={draft.prompt}
        onChange={(e) => onChange({ prompt: e.target.value, bankId: undefined })}
        maxLength={140}
        placeholder={index === 0 ? "Where did we first meet?" : "Ask something only they would know"}
        className="field mt-2"
      />
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {draft.options.map((opt, j) => {
          const on = draft.correctIndex === j;
          return (
            <div key={j} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChange({ correctIndex: j })}
                aria-pressed={on}
                aria-label={`Mark ${LETTERS[j]} as the true answer`}
                className={`press flex size-9 shrink-0 items-center justify-center rounded-full border font-mono text-[13px] ${
                  on ? "border-gold bg-gold text-night" : "border-hair-strong text-muted hover:text-ink"
                }`}
              >
                {LETTERS[j]}
              </button>
              <input
                value={opt}
                onChange={(e) => {
                  const options = [...draft.options];
                  options[j] = e.target.value;
                  onChange({ options });
                }}
                maxLength={60}
                aria-label={`Question ${index + 1}, answer ${LETTERS[j]}`}
                placeholder={`Answer ${LETTERS[j]}`}
                className={`field h-11 text-[14px] ${on ? "border-gold/50" : ""}`}
              />
            </div>
          );
        })}
      </div>
    </li>
  );
}
