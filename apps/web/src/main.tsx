import { StrictMode, useEffect, useState, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import type { OpenRoomView } from "@viela/protocol";
import { Session } from "./Session";
import { FI } from "./strings.fi";
import { canResume, forgetRoom, InternalLink, Logo, Modal, navigate, rememberName, roomName, RulesHelp, stored, usePathname } from "./ui";
import "@fontsource/alfa-slab-one/400.css";
import "@fontsource/caveat/500.css";
import "@fontsource/caveat/700.css";
import "./style.css";

const showBatSignalLanding = Math.random() < 0.01;

function App(): ReactElement {
	const pathname = usePathname();
	const roomId = pathname.match(/^\/r\/([^/]+)/)?.[1] ?? "";
	const [name, setName] = useState(roomName(roomId));
	const [joinedRoomId, setJoinedRoomId] = useState(canResume(roomId) ? roomId : "");
	const joined = Boolean(roomId && joinedRoomId === roomId);
	const [error, setError] = useState("");
	const [rules, setRules] = useState(false);
	const [creating, setCreating] = useState(false);
	const [openRooms, setOpenRooms] = useState<OpenRoomView[]>([]);
	const [resumeRoomId, setResumeRoomId] = useState("");
	useEffect(function () { document.title = FI.brand.documentTitle; }, [pathname]);
	useEffect(function () {
		setJoinedRoomId(canResume(roomId) ? roomId : "");
		setName(roomName(roomId));
		setError("");
	}, [roomId]);
	useEffect(function () {
		if (roomId) { return; }
		let active = true;
		async function refresh(): Promise<void> {
			try {
				const response = await fetch("/api/rooms/open");
				if (response.ok && active) { setOpenRooms(await response.json() as OpenRoomView[]); }
			}
			catch { return; }
		}
		void refresh(); const timer = setInterval(() => void refresh(), 5000);
		return function () { active = false; clearInterval(timer); };
	}, [roomId]);
	useEffect(function () {
		setResumeRoomId("");
		if (roomId) { return; }
		const previousRoomId = stored("viela:room");
		if (!previousRoomId) { return; }
		const controller = new AbortController();
		void fetch(`/api/rooms/${previousRoomId}`, { signal: controller.signal }).then(function (response) {
			if (response.ok) { setResumeRoomId(previousRoomId); return; }
			if (response.status === 404) { forgetRoom(previousRoomId); }
		}).catch(function () { return; });
		return function () { controller.abort(); };
	}, [roomId]);
	async function createRoom(): Promise<void> {
		setCreating(true); setError("");
		try {
			const response = await fetch("/api/rooms", { method: "POST" });
			const result = await response.json() as { id?: string; error?: string };
			if (!response.ok || !result.id) { throw new Error(result.error ?? FI.error.createRoom); }
			navigate(`/r/${result.id}`);
		}
		catch (err) { setError(err instanceof Error ? err.message : FI.error.connection); }
		finally { setCreating(false); }
	}
	if (joined) { return <Session roomId={roomId} name={name.trim()} returnToJoin={() => setJoinedRoomId("")} />; }
	return <div className={`landing${showBatSignalLanding ? " landing--bat-signal" : ""}`}>
		<header className="topbar"><Logo /><nav className="topbar__tools"><small className="topbar__version">v{__APP_VERSION__}</small><button className="button button--quiet" onClick={() => setRules(true)}>{FI.common.rules}</button></nav></header>
		<main className="landing__main">
			<div className="landing__copy">
				<p className="eyebrow">{FI.landing.eyebrow}</p>
				<h1 className="landing__heading">{FI.landing.heading}</h1>
				<p className="lede">{FI.landing.lede}</p>
				{roomId ? <form className="join-form" onSubmit={function (event) { event.preventDefault(); rememberName(roomId, name.trim()); setJoinedRoomId(roomId); }}>
					<label htmlFor="name">{FI.landing.joinLabel}</label>
					<div className="join-form__row"><input id="name" autoComplete="nickname" autoFocus maxLength={24} required value={name} onChange={e => setName(e.target.value)} placeholder={FI.landing.namePlaceholder} /><button className="button button--primary" disabled={!name.trim()}>{FI.landing.join}</button></div>
					<p className="fineprint">{FI.landing.accountNote}</p>
				</form> : <>
					<div className="landing__actions"><button className="button button--primary button--large" onClick={createRoom} disabled={creating}>{creating ? FI.landing.creatingRoom : FI.landing.createRoom}</button>{resumeRoomId && <InternalLink className="button button--quiet" href={`/r/${resumeRoomId}`}>{FI.landing.resumeRoom}</InternalLink>}</div>
					<p className="fineprint">{FI.landing.privacyNote}</p>
					{openRooms.length > 0 && <section className="open-rooms"><h2>{FI.landing.openRooms}</h2><div className="open-rooms__list">{openRooms.map(room => <InternalLink href={`/r/${room.id}`} className="open-room" key={room.id}><strong>{FI.landing.hostRoom(room.hostName)}</strong><span>{FI.landing.roomPlayers(room.seatedCount)} · {room.playing ? FI.landing.roomPlaying : FI.landing.roomLobby}</span></InternalLink>)}</div></section>}
				</>}
				{error && <p role="alert" className="error">{error}</p>}
			</div>
			<div className="landing__art art-slot art-slot--hero" aria-hidden="true" />
		</main>
		<footer className="landing__footer"><span>{FI.landing.credit}</span></footer>
		{rules && <Modal close={() => setRules(false)}><RulesHelp /></Modal>}
	</div>;
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
