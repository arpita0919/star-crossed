"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { getSeat, getServerSeat, setSeat, subscribeSeat } from "@/lib/seat";
import { getSocket } from "@/lib/socket";
import type {
  Ack,
  ConstellationSubmission,
  GuessResult,
  PlayerRole,
  Room,
  RoomAck,
  SetupProgress,
} from "@/types/game";

type Pending = "create" | "join" | "start" | "submit" | "again" | null;

function subscribeConnection(onChange: () => void) {
  const socket = getSocket();
  socket.on("connect", onChange);
  socket.on("disconnect", onChange);
  return () => {
    socket.off("connect", onChange);
    socket.off("disconnect", onChange);
  };
}

export function useGame() {
  const socketId = useSyncExternalStore(
    subscribeConnection,
    () => getSocket().id ?? null,
    () => null,
  );
  const seat = useSyncExternalStore(subscribeSeat, getSeat, getServerSeat);

  const [room, setRoom] = useState<Room | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<string | null>(null);

  // Live room updates, and resuming our seat after a refresh or a dropped connection.
  useEffect(() => {
    const socket = getSocket();
    // Only follow the room we're seated in, so a room we just left can't pull us back.
    const onUpdate = (next: Room) => setRoom((prev) => (prev && prev.code === next.code ? next : prev));
    const resume = () => {
      const saved = getSeat();
      if (!saved) return;
      socket.emit("resume", saved, (res) => {
        if (res.ok) setRoom(res.data.room);
        else {
          setSeat(null);
          setRoom(null);
        }
      });
    };
    socket.on("room:update", onUpdate);
    socket.on("connect", resume);
    if (socket.connected) resume();
    return () => {
      socket.off("room:update", onUpdate);
      socket.off("connect", resume);
    };
  }, []);

  const role: PlayerRole | null = !room || !socketId
    ? null
    : room.keeper?.id === socketId
      ? "keeper"
      : room.gazer?.id === socketId
        ? "gazer"
        : null;

  const onSeat = useCallback((res: Ack<RoomAck>) => {
    setPending(null);
    if (res.ok) {
      setSeat({ code: res.data.room.code, token: res.data.token });
      setRoom(res.data.room);
      setError(null);
    } else {
      setError(res.error);
    }
  }, []);

  const onRoom = useCallback((res: Ack<Room>) => {
    setPending(null);
    if (res.ok) {
      setRoom(res.data);
      setError(null);
    } else {
      setError(res.error);
    }
  }, []);

  const createRoom = useCallback(
    (name: string, sameDevice: boolean, partnerName: string) => {
      setPending("create");
      setError(null);
      getSocket().emit("create-room", { name, sameDevice, partnerName }, onSeat);
    },
    [onSeat],
  );

  const joinRoom = useCallback(
    (code: string, name: string) => {
      setPending("join");
      setError(null);
      getSocket().emit("join-room", { code, name }, onSeat);
    },
    [onSeat],
  );

  const code = room?.code ?? "";

  const startSetup = useCallback(() => {
    setPending("start");
    setError(null);
    getSocket().emit("start-setup", { code }, onRoom);
  }, [code, onRoom]);

  const sendProgress = useCallback(
    (progress: SetupProgress) => {
      if (code) getSocket().emit("setup-progress", { code, ...progress });
    },
    [code],
  );

  const submitConstellation = useCallback(
    (submission: Omit<ConstellationSubmission, "code">) => {
      setPending("submit");
      setError(null);
      getSocket().emit("submit-constellation", { code, ...submission }, onRoom);
    },
    [code, onRoom],
  );

  const guess = useCallback(
    (questionIndex: number, choice: number) =>
      new Promise<GuessResult | null>((resolve) => {
        getSocket().emit("guess", { code, questionIndex, choice }, (res) => {
          if (res.ok) resolve(res.data);
          else {
            setError(res.error);
            resolve(null);
          }
        });
      }),
    [code],
  );

  const pingStar = useCallback(
    (starId: number) => {
      if (code) getSocket().emit("ping-star", { code, starId });
    },
    [code],
  );

  const playAgain = useCallback(() => {
    setPending("again");
    setError(null);
    getSocket().emit("play-again", { code }, onRoom);
  }, [code, onRoom]);

  const leaveRoom = useCallback(() => {
    if (code) getSocket().emit("leave-room", { code });
    setSeat(null);
    setRoom(null);
    setError(null);
    setPending(null);
  }, [code]);

  const clearError = useCallback(() => setError(null), []);

  return {
    online: socketId !== null,
    resuming: Boolean(seat) && !room,
    room,
    role,
    pending,
    error,
    createRoom,
    joinRoom,
    startSetup,
    sendProgress,
    submitConstellation,
    guess,
    pingStar,
    playAgain,
    leaveRoom,
    clearError,
  };
}

export type GameApi = ReturnType<typeof useGame>;
