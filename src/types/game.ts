/** Shared game contracts between the Socket.io server and the Next.js client. */

export type GamePhase = "lobby" | "setup" | "playing" | "reveal";

export type Difficulty = "easy" | "medium" | "hard";

/** Star count (and question count) for each difficulty. */
export const DIFFICULTY_DOTS: Record<Difficulty, number> = {
  easy: 5,
  medium: 8,
  hard: 12,
};

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

export type PlayerRole = "keeper" | "gazer";

export const ROLE_LABEL: Record<PlayerRole, string> = {
  keeper: "Star Keeper",
  gazer: "Stargazer",
};

/** Canvas the Star Keeper plots on. Coordinates are in this space. */
export const SKY_SIZE = 400;

export const SCORE_FIRST_TRY = 100;
export const SCORE_RETRY = 50;
export const SCORE_STREAK_STEP = 25;

export interface Player {
  /** Socket id currently holding this seat. */
  id: string;
  name: string;
  role: PlayerRole;
  connected: boolean;
}

/** A star plotted on the 400x400 sky. `id` is its order in the hidden path. */
export interface DotPoint {
  id: number;
  x: number;
  y: number;
}

export interface CustomQuestion {
  id: string;
  prompt: string;
  /** Exactly four options, A to D. */
  options: string[];
  /** 0-3. Sent as -1 to the Stargazer until the reveal. */
  correctIndex: number;
}

export interface SetupProgress {
  difficulty: Difficulty;
  plotted: number;
  written: number;
  titled: boolean;
}

export interface QuestionResult {
  attempts: number;
  points: number;
  firstTry: boolean;
  /** Wrong choices already tried, so both screens can show them. */
  misses: number[];
}

export interface GuessEvent {
  /** Increments on every guess so clients can react exactly once. */
  seq: number;
  questionIndex: number;
  choice: number;
  correct: boolean;
  points: number;
}

/** A finished round, kept for the rest of the room's life. */
export interface RoundRecord {
  round: number;
  title: string;
  keeper: string;
  gazer: string;
  score: number;
  firstTry: number;
  stars: number;
}

export interface Room {
  code: string;
  phase: GamePhase;
  /** One device plays both seats. */
  sameDevice: boolean;
  round: number;
  difficulty: Difficulty;
  keeper: Player | null;
  gazer: Player | null;
  dots: DotPoint[];
  questions: CustomQuestion[];
  /** The Secret Picture name. Empty for the Stargazer until the reveal. */
  shapeTitle: string;
  /** Lines drawn so far. Line k joins star k to star k+1, and the last one closes N to 1. */
  connected: number;
  score: number;
  streak: number;
  results: QuestionResult[];
  lastGuess: GuessEvent | null;
  progress: SetupProgress;
  /** Every finished round in this room, oldest first. Optional for rooms saved before it existed. */
  history?: RoundRecord[];
  createdAt: number;
}

/* ---------- Socket payloads ---------- */

export type Ack<T> = { ok: true; data: T } | { ok: false; error: string };

export interface RoomAck {
  room: Room;
  token: string;
}

export interface GuessResult {
  correct: boolean;
  points: number;
}

export interface StarPing {
  starId: number;
  from: PlayerRole;
}

export interface ConstellationSubmission {
  code: string;
  difficulty: Difficulty;
  title: string;
  dots: DotPoint[];
  questions: CustomQuestion[];
}

export interface ServerToClientEvents {
  "room:update": (room: Room) => void;
  "star:ping": (ping: StarPing) => void;
}

export interface ClientToServerEvents {
  "create-room": (
    payload: { name: string; partnerName?: string; sameDevice: boolean },
    ack: (res: Ack<RoomAck>) => void,
  ) => void;
  "join-room": (payload: { code: string; name: string }, ack: (res: Ack<RoomAck>) => void) => void;
  resume: (payload: { code: string; token: string }, ack: (res: Ack<RoomAck>) => void) => void;
  "leave-room": (payload: { code: string }) => void;
  "start-setup": (payload: { code: string }, ack: (res: Ack<Room>) => void) => void;
  "setup-progress": (payload: { code: string } & SetupProgress) => void;
  "submit-constellation": (payload: ConstellationSubmission, ack: (res: Ack<Room>) => void) => void;
  guess: (
    payload: { code: string; questionIndex: number; choice: number },
    ack: (res: Ack<GuessResult>) => void,
  ) => void;
  "ping-star": (payload: { code: string; starId: number }) => void;
  "play-again": (payload: { code: string }, ack: (res: Ack<Room>) => void) => void;
}
