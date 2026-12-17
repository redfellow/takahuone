import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type { Reply, RoomAction, RoomView } from "../protocol";
import { FI } from "./strings.fi";
import { forgetRoom, navigate, stored } from "./ui";

export interface RoomSession {
	state: RoomView | null;
	error: string;
	setError: (value: string) => void;
	connected: boolean;
	replaced: boolean;
	closed: boolean;
	pending: RoomAction["kind"] | null;
	/** Local clock offset to server time, in milliseconds. */
	serverOffset: number;
	command: (action: RoomAction) => Promise<void>;
}

/** A random command ID. `crypto.randomUUID` would be missing over plain HTTP anywhere but on localhost, such as at a home server's address. */
function commandId(): string {
	return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
}

/** Joins a room over Socket.IO, remembers the token per room and sends revisioned commands. */
export function useRoomSession(roomId: string, name: string): RoomSession {
	const socketRef = useRef<Socket | null>(null);
	const [state, setState] = useState<RoomView | null>(null);
	const [error, setError] = useState("");
	const [connected, setConnected] = useState(false);
	const [replaced, setReplaced] = useState(false);
	const [closed, setClosed] = useState(false);
	const [pending, setPending] = useState<RoomAction["kind"] | null>(null);
	const [serverOffset, setServerOffset] = useState(0);
	useEffect(function () {
		const socket = io(); socketRef.current = socket;
		socket.on("connect", function () {
			socket.emit("join", { roomId, name, token: stored(`takahuone:token:${roomId}`) || undefined }, function (reply: Reply) {
				if (reply.ok) {
					if (reply.token) { localStorage.setItem(`takahuone:token:${roomId}`, reply.token); }
					localStorage.setItem("takahuone:room", roomId); setConnected(true); setError("");
				}
				else { setError(reply.error); }
			});
		});
		socket.on("state", function (next: RoomView) { setState(next); setServerOffset(next.serverTime - Date.now()); });
		socket.on("replaced", function () { setReplaced(true); socket.disconnect(); });
		socket.on("lobby-closed", function () {
			setClosed(true); socket.disconnect();
			forgetRoom(roomId);
			navigate("/", true);
		});
		socket.on("disconnect", function () { setConnected(false); });
		socket.on("connect_error", function () { setError(FI.error.serverUnavailable); });
		return function () { socket.disconnect(); };
	}, [roomId, name]);
	async function command(action: RoomAction): Promise<void> {
		if (!state || !connected || pending) { return; }
		setPending(action.kind); setError("");
		try {
			// A lobby choice names its game, so one made just before the host changes the game is refused rather than applied to the new one.
			const sent = action.kind === "choice" ? { ...action, game: state.gameId } : action;
			const reply = await socketRef.current!.timeout(5000).emitWithAck("command", { id: commandId(), revision: state.revision, action: sent }) as Reply;
			if (!reply.ok) { setError(reply.error); }
		}
		catch { setError(FI.error.commandTimeout); }
		finally { setPending(null); }
	}
	return { state, error, setError, connected, replaced, closed, pending, serverOffset, command };
}
