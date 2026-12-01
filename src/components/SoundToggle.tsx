"use client";

import { Volume2, VolumeX, Wind } from "lucide-react";
import { useSyncExternalStore } from "react";
import {
  getServerSoundPrefs,
  getSoundPrefs,
  setAmbienceEnabled,
  setEffectsEnabled,
  subscribeSound,
  unlockAudio,
} from "@/lib/sound";

/** Discreet pill in the corner: sound effects and night ambience. */
export function SoundToggle() {
  const prefs = useSyncExternalStore(subscribeSound, getSoundPrefs, getServerSoundPrefs);

  return (
    <div className="flex items-center gap-1 rounded-full border border-white/15 bg-[#081222]/75 p-1 backdrop-blur-md">
      <button
        type="button"
        onClick={() => {
          unlockAudio();
          setEffectsEnabled(!prefs.effects);
        }}
        aria-pressed={prefs.effects}
        aria-label={prefs.effects ? "Mute sound effects" : "Turn sound effects on"}
        title={prefs.effects ? "Sound on" : "Sound off"}
        className="press flex size-9 items-center justify-center rounded-full text-muted hover:text-ink aria-pressed:text-ink"
      >
        {prefs.effects ? <Volume2 size={17} strokeWidth={1.5} /> : <VolumeX size={17} strokeWidth={1.5} />}
      </button>
      <button
        type="button"
        onClick={() => {
          unlockAudio();
          setAmbienceEnabled(!prefs.ambience);
        }}
        aria-pressed={prefs.ambience}
        aria-label={prefs.ambience ? "Turn night ambience off" : "Turn night ambience on"}
        title={prefs.ambience ? "Night ambience on" : "Night ambience off"}
        className={`press flex size-9 items-center justify-center rounded-full ${
          prefs.ambience ? "text-ink" : "text-muted opacity-60"
        } hover:text-ink`}
      >
        <Wind size={17} strokeWidth={1.5} />
      </button>
    </div>
  );
}
