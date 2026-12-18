// Vielä yhdet's game card and invite. The lobby and the table load from ./room.
import { useEffect, useState, type ReactElement } from "react";
import { gameWeb, HeaderBrand, Modal, SoundVolume, useNumberPreference, type JoinPageProps } from "@takahuone/kit/web";
import type { RoomView } from "../protocol";
import { MAX_SEATS, MIN_SEATS, modeOf } from "../rules/index";
import { asset } from "./assets";
import { previewVolume } from "./effects/audio";
import { FI } from "./strings.fi";
import "@fontsource/alfa-slab-one/400.css";
import "@fontsource/caveat/500.css";
import "@fontsource/caveat/700.css";
import "./style.css";

function Logo(): ReactElement {
	return <span className="logo" role="img" aria-label={FI.brand.label}><span className="logo__mark" aria-hidden="true">🍺</span>{FI.brand.first} <span className="logo__light">{FI.brand.second}</span></span>;
}

/** The rules, and inside a room the mode its night plays. */
function RulesHelp({ room }: { room?: RoomView }): ReactElement {
	const mode = room && (room.match ? modeOf(room.match) : room.lobby.mode);
	return <div className="rules"><h2>{FI.rules.title}</h2><ol className="rules__steps">{FI.rules.steps.map(step => <li key={step}>{step}</li>)}</ol>
		{mode && <p className="rules__mode"><strong>{FI.modes.tonight(FI.modes.names[mode])}</strong> {FI.modes.rules[mode]}</p>}
		<p className="fineprint">{FI.rules.videoCall}</p></div>;
}

// One visit in a hundred finds the Bat-Signal over the pub.
const inviteClass = Math.random() < 0.01 ? "landing landing--bat-signal" : "landing";

function JoinPage({ name, setName, join, error }: JoinPageProps): ReactElement {
	const [rules, setRules] = useState(false);
	const [volume, setVolume] = useNumberPreference("viela:volume", 0.6);
	useEffect(function () { document.title = FI.brand.documentTitle; }, []);
	return <div className={inviteClass}>
		<header className="topbar room-topbar"><HeaderBrand><Logo /></HeaderBrand><nav className="topbar__tools"><SoundVolume volume={volume} setVolume={setVolume} previewVolume={previewVolume} compact /><button className="button button--quiet" onClick={() => setRules(true)}>{FI.join.rules}</button></nav></header>
		<main className="landing__main">
			<div className="landing__copy">
				<p className="eyebrow">{FI.join.eyebrow}</p><h1 className="landing__heading">{FI.join.heading}</h1><p className="lede">{FI.join.lede}</p>
				<form className="join-form" onSubmit={function (event) { event.preventDefault(); join(); }}>
					<label htmlFor="name">{FI.join.label}</label>
					<div className="join-form__row"><input id="name" autoComplete="nickname" autoFocus required value={name} onChange={event => setName(event.target.value)} placeholder={FI.join.placeholder} /><button className="button button--primary" disabled={!name.trim()}>{FI.join.button}</button></div>
					<p className="fineprint">{FI.join.accountNote}</p>
				</form>
				{error && <p role="alert" className="error">{error}</p>}
			</div>
			<div className="landing__art art-slot art-slot--hero" aria-hidden="true" />
		</main>
		<footer className="landing__footer"><span>{FI.join.credit}</span></footer>
		{rules && <Modal close={() => setRules(false)}><RulesHelp /></Modal>}
	</div>;
}

export const viela = gameWeb({
	id: "viela",
	rootClass: "viela",
	documentTitle: FI.brand.documentTitle,
	favicon: asset("art/favicon.svg"),
	Logo,
	RulesHelp,
	JoinPage,
	card: { ...FI.picker, seats: { min: MIN_SEATS, max: MAX_SEATS }, image: asset("art/pint.svg"), look: { ground: "#2f1a12", line: "#7d5233", ink: "#fff0d0", accent: "#efb44e", font: '"Alfa Slab One", Georgia, serif', weight: 400, uppercase: true, wordmark: asset("art/wordmark.svg") } },
	loadRoom: async () => (await import("./room")).room
});
