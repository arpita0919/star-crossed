// Star Crossed game rules, shared by the Node + Socket.io server (server.mjs) and the
// browser-only fallback (src/lib/local-transport.ts). Plain JavaScript so server.mjs can
// import it without a build step. It has no I/O: each handler reads and writes rooms through
// the `store` you pass in, and returns what the transport should do next.

/** @typedef {import('../types/game').Room} Room */
/** @typedef {import('../types/game').PlayerRole} PlayerRole */
/** @typedef {{ keeper: string | null, gazer: string | null }} Tokens */

/**
 * @typedef {object} Store
 * @property {(code: string) => Room | undefined} get
 * @property {(code: string) => boolean} has
 * @property {(room: Room) => void} save          Persist a room after it changed.
 * @property {(code: string) => void} remove
 * @property {(code: string) => Tokens | undefined} getTokens
 * @property {(code: string, tokens: Tokens) => void} saveTokens
 */

/**
 * What the transport should do after a handler runs, in this order:
 * join or leave the room channel, answer the caller, push room updates, deliver a ping,
 * and schedule cleanup of an empty room.
 * @typedef {object} Outcome
 * @property {{ ok: true, data: unknown } | { ok: false, error: string }} [ack]
 * @property {Room} [broadcast]
 * @property {{ to: string, payload: { starId: number, from: PlayerRole } }} [ping]
 * @property {string} [joined]
 * @property {string} [left]
 * @property {string} [cleanup]
 */

export const DOTS = { easy: 5, medium: 8, hard: 12 };
const SKY = 400;
const SCORE_FIRST_TRY = 100;
const SCORE_RETRY = 50;
const SCORE_STREAK_STEP = 25;

// No I or O, so codes never read as 1 or 0.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const NAME_MAX = 24;
const TITLE_MAX = 40;
const PROMPT_MAX = 140;
const OPTION_MAX = 60;

const clean = (raw, max) => (typeof raw === "string" ? raw.trim().replace(/\s+/g, " ").slice(0, max) : "");
const cleanCode = (raw) => (typeof raw === "string" ? raw.trim().toUpperCase() : "");
const isDifficulty = (d) => d === "easy" || d === "medium" || d === "hard";
/** @returns {Outcome} */
const fail = (error) => ({ ack: { ok: false, error } });

/** What each seat is allowed to see. The Stargazer never receives answers or the title before the reveal. */
export function viewFor(room, role) {
  if (role === "keeper" || room.phase === "reveal") return room;
  return {
    ...room,
    shapeTitle: "",
    questions: room.questions.map((q) => ({ ...q, correctIndex: -1 })),
  };
}

/** Which seat a client holds. Same-Device rooms put both seats on one client; it acts as the keeper. */
export function roleOf(room, clientId) {
  if (room.keeper?.id === clientId) return "keeper";
  if (room.gazer?.id === clientId) return "gazer";
  return null;
}

function canGuess(room, clientId) {
  return room.sameDevice ? room.keeper?.id === clientId : room.gazer?.id === clientId;
}

function freshRound(room) {
  room.phase = "setup";
  room.dots = [];
  room.questions = [];
  room.shapeTitle = "";
  room.connected = 0;
  room.score = 0;
  room.streak = 0;
  room.results = [];
  room.lastGuess = null;
  room.progress = { difficulty: room.difficulty, plotted: 0, written: 0, titled: false };
}

/** Log a finished round so the reveal can show every picture played in this room. */
function recordRound(room) {
  const history = Array.isArray(room.history) ? room.history : [];
  if (history.some((h) => h.round === room.round)) return;
  history.push({
    round: room.round,
    title: room.shapeTitle,
    keeper: room.keeper?.name ?? "Star Keeper",
    gazer: room.gazer?.name ?? "Stargazer",
    score: room.score,
    firstTry: room.results.filter((r) => r.firstTry).length,
    stars: room.dots.length,
  });
  room.history = history;
}

/**
 * @param {Store} store
 * @param {{ newToken: () => string }} deps
 */
export function createEngine(store, { newToken }) {
  function generateCode() {
    for (let attempt = 0; attempt < 1000; attempt++) {
      let code = "";
      for (let i = 0; i < 4; i++) {
        code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      }
      if (!store.has(code)) return code;
    }
    throw new Error("Room code space exhausted");
  }

  return {
    /** @returns {Outcome} */
    createRoom(clientId, payload) {
      const sameDevice = Boolean(payload?.sameDevice);
      const code = generateCode();
      /** @type {Room} */
      const room = {
        code,
        phase: sameDevice ? "setup" : "lobby",
        sameDevice,
        round: 1,
        difficulty: "easy",
        keeper: { id: clientId, name: clean(payload?.name, NAME_MAX) || "Star Keeper", role: "keeper", connected: true },
        gazer: sameDevice
          ? { id: clientId, name: clean(payload?.partnerName, NAME_MAX) || "Stargazer", role: "gazer", connected: true }
          : null,
        dots: [],
        questions: [],
        shapeTitle: "",
        connected: 0,
        score: 0,
        streak: 0,
        results: [],
        lastGuess: null,
        progress: { difficulty: "easy", plotted: 0, written: 0, titled: false },
        history: [],
        createdAt: Date.now(),
      };
      const token = newToken();
      store.save(room);
      store.saveTokens(code, { keeper: token, gazer: null });
      return { joined: code, ack: { ok: true, data: { room: viewFor(room, "keeper"), token } } };
    },

    /** @returns {Outcome} */
    joinRoom(clientId, payload) {
      const code = cleanCode(payload?.code);
      if (!/^[A-Z]{4}$/.test(code)) return fail("Room codes are 4 letters.");
      const room = store.get(code);
      if (!room) return fail(`There's no room called ${code}. Check the code with your partner.`);
      if (room.keeper?.id === clientId) return fail("You're already in this room.");
      if (room.sameDevice) return fail("That room is set up for one device.");
      const seat = store.getTokens(code) ?? { keeper: null, gazer: null };
      // A seat whose player left on purpose (token cleared) can be taken again.
      if (room.gazer && seat.gazer) return fail("That room already has two players.");
      room.gazer = { id: clientId, name: clean(payload?.name, NAME_MAX) || "Stargazer", role: "gazer", connected: true };
      const token = newToken();
      store.save(room);
      store.saveTokens(code, { ...seat, gazer: token });
      return { joined: code, ack: { ok: true, data: { room: viewFor(room, "gazer"), token } }, broadcast: room };
    },

    /** @returns {Outcome} */
    resume(clientId, payload) {
      const code = cleanCode(payload?.code);
      const room = store.get(code);
      const seat = store.getTokens(code);
      if (!room || !seat || typeof payload?.token !== "string") return fail("That room has closed.");
      /** @type {PlayerRole | null} */
      const role = seat.keeper === payload.token ? "keeper" : seat.gazer === payload.token ? "gazer" : null;
      if (!role) return fail("That seat is no longer yours.");
      room[role].id = clientId;
      room[role].connected = true;
      if (room.sameDevice && room.gazer) {
        room.gazer.id = clientId;
        room.gazer.connected = true;
      }
      store.save(room);
      return { joined: code, ack: { ok: true, data: { room: viewFor(room, role), token: payload.token } }, broadcast: room };
    },

    /** @returns {Outcome} */
    leaveRoom(clientId, payload) {
      const code = cleanCode(payload?.code);
      const room = store.get(code);
      if (!room) return {};
      const role = roleOf(room, clientId);
      if (!role) return {};
      if (room.sameDevice) {
        store.remove(code);
        return { left: code };
      }
      const seat = store.getTokens(code) ?? { keeper: null, gazer: null };
      room[role].connected = false;
      store.save(room);
      store.saveTokens(code, { ...seat, [role]: null });
      return { left: code, broadcast: room, cleanup: code };
    },

    /** @returns {Outcome} */
    startSetup(clientId, payload) {
      const room = store.get(cleanCode(payload?.code));
      if (!room) return fail("This room has closed.");
      if (room.keeper?.id !== clientId) return fail("Only the Star Keeper can open the studio.");
      if (room.phase !== "lobby") return fail("The studio is already open.");
      if (!room.gazer?.connected) return fail("Wait for your partner to join first.");
      freshRound(room);
      store.save(room);
      return { ack: { ok: true, data: viewFor(room, "keeper") }, broadcast: room };
    },

    /** @returns {Outcome} */
    setupProgress(clientId, payload) {
      const room = store.get(cleanCode(payload?.code));
      if (!room || room.phase !== "setup" || room.keeper?.id !== clientId) return {};
      const difficulty = isDifficulty(payload.difficulty) ? payload.difficulty : room.difficulty;
      const total = DOTS[difficulty];
      const clamp = (n) => Math.max(0, Math.min(total, Math.floor(Number(n) || 0)));
      room.difficulty = difficulty;
      room.progress = {
        difficulty,
        plotted: clamp(payload.plotted),
        written: clamp(payload.written),
        titled: Boolean(payload.titled),
      };
      store.save(room);
      return { broadcast: room };
    },

    /** @returns {Outcome} */
    submitConstellation(clientId, payload) {
      const room = store.get(cleanCode(payload?.code));
      if (!room) return fail("This room has closed.");
      if (room.keeper?.id !== clientId) return fail("Only the Star Keeper can send a constellation.");
      if (room.phase !== "setup") return fail("This round has already started.");
      if (!isDifficulty(payload?.difficulty)) return fail("Pick a difficulty.");
      const total = DOTS[payload.difficulty];

      const title = clean(payload.title, TITLE_MAX);
      if (!title) return fail("Give your Secret Picture a name.");

      const rawDots = Array.isArray(payload.dots) ? payload.dots : [];
      if (rawDots.length !== total) return fail(`Plot exactly ${total} stars.`);
      const dots = rawDots.map((d, id) => ({
        id,
        x: Math.round(Math.max(0, Math.min(SKY, Number(d?.x) || 0))),
        y: Math.round(Math.max(0, Math.min(SKY, Number(d?.y) || 0))),
      }));

      const rawQs = Array.isArray(payload.questions) ? payload.questions : [];
      if (rawQs.length !== total) return fail(`Write ${total} questions, one for each line.`);
      const questions = [];
      for (let i = 0; i < rawQs.length; i++) {
        const q = rawQs[i];
        const prompt = clean(q?.prompt, PROMPT_MAX);
        const options = Array.isArray(q?.options) ? q.options.slice(0, 4).map((o) => clean(o, OPTION_MAX)) : [];
        const correctIndex = Number(q?.correctIndex);
        if (!prompt) return fail(`Question ${i + 1} needs a question.`);
        if (options.length !== 4 || options.some((o) => !o)) return fail(`Question ${i + 1} needs all four answers.`);
        if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
          return fail(`Mark the true answer for question ${i + 1}.`);
        }
        questions.push({ id: `q${i + 1}`, prompt, options, correctIndex });
      }

      room.difficulty = payload.difficulty;
      room.shapeTitle = title;
      room.dots = dots;
      room.questions = questions;
      room.connected = 0;
      room.score = 0;
      room.streak = 0;
      room.results = questions.map(() => ({ attempts: 0, points: 0, firstTry: false, misses: [] }));
      room.lastGuess = null;
      room.phase = "playing";
      store.save(room);
      return { ack: { ok: true, data: viewFor(room, "keeper") }, broadcast: room };
    },

    /** @returns {Outcome} */
    guess(clientId, payload) {
      const room = store.get(cleanCode(payload?.code));
      if (!room) return fail("This room has closed.");
      if (room.phase !== "playing") return fail("There's nothing to guess right now.");
      if (!canGuess(room, clientId)) return fail("Only the Stargazer can answer.");
      const index = Number(payload?.questionIndex);
      const choice = Number(payload?.choice);
      if (index !== room.connected) return fail("That question has already been answered.");
      if (!Number.isInteger(choice) || choice < 0 || choice > 3) return fail("Pick one of the four answers.");

      const question = room.questions[index];
      const result = room.results[index];
      const correct = choice === question.correctIndex;
      let points = 0;

      if (correct) {
        const firstTry = result.attempts === 0;
        if (firstTry) {
          room.streak += 1;
          points = SCORE_FIRST_TRY + SCORE_STREAK_STEP * (room.streak - 1);
        } else {
          room.streak = 0;
          points = SCORE_RETRY;
        }
        result.attempts += 1;
        result.points = points;
        result.firstTry = firstTry;
        room.score += points;
        room.connected += 1;
        if (room.connected >= room.questions.length) {
          room.phase = "reveal";
          recordRound(room);
        }
      } else {
        if (result.misses.includes(choice)) return fail("You've already tried that one.");
        result.attempts += 1;
        result.misses.push(choice);
        room.streak = 0;
      }

      room.lastGuess = { seq: (room.lastGuess?.seq ?? 0) + 1, questionIndex: index, choice, correct, points };
      store.save(room);
      return { ack: { ok: true, data: { correct, points } }, broadcast: room };
    },

    /** @returns {Outcome} */
    pingStar(clientId, payload) {
      const room = store.get(cleanCode(payload?.code));
      if (!room) return {};
      const from = roleOf(room, clientId);
      const starId = Number(payload?.starId);
      if (!from || !Number.isInteger(starId) || starId < 0 || starId >= room.dots.length) return {};
      const partner = from === "keeper" ? room.gazer : room.keeper;
      if (!partner || partner.id === clientId) return {};
      return { ping: { to: partner.id, payload: { starId, from } } };
    },

    /** @returns {Outcome} */
    playAgain(clientId, payload) {
      const code = cleanCode(payload?.code);
      const room = store.get(code);
      if (!room) return fail("This room has closed.");
      if (!roleOf(room, clientId)) return fail("You're not in this room.");
      if (room.phase !== "reveal") return fail("Finish this picture first.");
      if (!room.keeper || !room.gazer) return fail("Your partner has left the room.");

      if (room.sameDevice) {
        const keeperName = room.keeper.name;
        room.keeper.name = room.gazer.name;
        room.gazer.name = keeperName;
      } else {
        const seat = store.getTokens(code) ?? { keeper: null, gazer: null };
        const oldKeeper = room.keeper;
        room.keeper = { ...room.gazer, role: "keeper" };
        room.gazer = { ...oldKeeper, role: "gazer" };
        store.saveTokens(code, { keeper: seat.gazer, gazer: seat.keeper });
      }
      room.round += 1;
      freshRound(room);
      store.save(room);
      return { ack: { ok: true, data: viewFor(room, roleOf(room, clientId)) }, broadcast: room };
    },

    /** A client went away: mark its seats disconnected. @returns {Outcome} */
    disconnect(clientId, code) {
      const room = store.get(code);
      if (!room) return {};
      let changed = false;
      if (room.keeper?.id === clientId) {
        room.keeper.connected = false;
        changed = true;
      }
      if (room.gazer?.id === clientId) {
        room.gazer.connected = false;
        changed = true;
      }
      if (!changed) return {};
      store.save(room);
      const empty = !room.keeper?.connected && !room.gazer?.connected;
      return { broadcast: room, cleanup: empty ? code : undefined };
    },
  };
}
