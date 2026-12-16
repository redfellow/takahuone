import { StrictMode, useEffect, useState, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { nameSchema, type RoomInfo } from "@takahuone/kit/protocol";
import { canResume, InternalLink, navigate, rememberName, RoomPage, roomName, usePathname } from "@takahuone/kit/web";
import { GAMES, GAMES_BY_ID } from "./games";
import { Landing } from "./Landing";
import { FI } from "./strings.fi";
import "@fontsource/alfa-slab-one/400.css";
import "./style.css";

type Lookup = { info: RoomInfo } | { error: string };

function Invite({ roomId, enterImmediately }: { roomId: string; enterImmediately: boolean }): ReactElement {
	const [name, setName] = useState(() => roomName(roomId));
	const [joined, setJoined] = useState(() => enterImmediately || canResume(roomId));
	const [lookup, setLookup] = useState<Lookup | null>(null);
	const [error, setError] = useState("");
	useEffect(function () {
		const controller = new AbortController();
		async function load(): Promise<void> {
			try {
				const response = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`, { signal: controller.signal });
				const result = response.ok ? { info: await response.json() as RoomInfo } : { error: response.status === 404 ? FI.error.roomMissing : FI.error.connection };
				if (!controller.signal.aborted) { setLookup(result); }
			}
			catch { if (!controller.signal.aborted) { setLookup({ error: FI.error.connection }); } }
		}
		void load();
		return function () { controller.abort(); };
	}, [roomId]);
	const info = lookup && "info" in lookup ? lookup.info : undefined;
	const web = info && GAMES_BY_ID.get(info.gameId);
	useEffect(function () {
		const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
		if (icon && web) { icon.href = web.favicon; }
	}, [web]);
	function join(): void {
		const parsed = nameSchema.safeParse(name);
		if (!parsed.success) { setError(parsed.error.issues[0]!.message); return; }
		setError("");
		setName(parsed.data);
		rememberName(roomId, parsed.data);
		setJoined(true);
	}
	if (!web) {
		const message = !lookup ? FI.landing.searchingRoom : "error" in lookup ? lookup.error : FI.error.gameUnavailable;
		return <main className="front-status"><h1>{message}</h1><InternalLink className="front__button" href="/">{FI.landing.back}</InternalLink></main>;
	}
	if (joined) { return <RoomPage games={GAMES} roomId={roomId} name={name} info={info} returnToJoin={() => setJoined(false)} />; }
	return <div className={web.rootClass}><web.JoinPage name={name} setName={setName} join={join} error={error} appearance={info?.appearance} /></div>;
}

function App(): ReactElement {
	const roomId = usePathname().match(/^\/r\/([^/]+)/)?.[1] ?? "";
	const [created, setCreated] = useState("");
	useEffect(function () {
		document.title = FI.brand.name;
		const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
		if (icon) { icon.href = "/favicon.svg"; }
	}, [roomId]);
	useEffect(function () { if (roomId && roomId === created) { setCreated(""); } }, [roomId, created]);
	function openCreatedRoom(id: string, name: string): void {
		rememberName(id, name);
		setCreated(id);
		navigate(`/r/${id}`);
	}
	return roomId ? <Invite key={roomId} roomId={roomId} enterImmediately={roomId === created} /> : <Landing onCreated={openCreatedRoom} />;
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
