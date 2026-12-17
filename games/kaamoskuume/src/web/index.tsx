// Kaamoskuume's game card and invite. The lobby and the table load from ./room.
import { useEffect, useState, type ReactElement } from "react";
import { gameWeb, HeaderBrand, Modal, SoundVolume, useNumberPreference, type JoinPageProps } from "@takahuone/kit/web";
import { MAX_SEATS, MIN_SEATS } from "../rules/index";
import { asset } from "./assets";
import { Nugget } from "./Nugget";
import { roomSound } from "./sound";
import { FI } from "./strings.fi";
import "@fontsource/alfa-slab-one/400.css";
import "./style.css";

function Logo(): ReactElement {
	return <span className="logo" role="img" aria-label={FI.brand.label}><img className="logo__mark" src={asset("art/favicon.png")} alt="" /><span>{FI.brand.first}<span className="logo__light">{FI.brand.second}</span></span></span>;
}

function RulesHelp(): ReactElement {
	return <div className="rules"><h2>{FI.rules.title}</h2><ol className="rules__steps">{FI.rules.steps.map(step => <li key={step}>{step}</li>)}</ol>
		<h3>{FI.rules.levels}</h3>
		<ul className="rules__levels">{FI.rules.levelValues.map((values, index) => <li key={values}><Nugget levels={[index + 1]} /><strong>{values}</strong><small>{FI.levels[index]}</small></li>)}</ul>
		<p className="fineprint">{FI.rules.starter}</p></div>;
}

function JoinPage({ name, setName, join, error }: JoinPageProps): ReactElement {
	const [rules, setRules] = useState(false);
	const [volume, setVolume] = useNumberPreference("kaamoskuume:volume", 0.6);
	useEffect(function () { document.title = FI.brand.documentTitle; }, []);
	return <div className="landing">
		<header className="topbar room-topbar"><HeaderBrand><Logo /></HeaderBrand><nav className="topbar__tools"><SoundVolume volume={volume} setVolume={setVolume} previewVolume={roomSound.previewVolume} compact /><button className="button button--quiet" onClick={() => setRules(true)}>{FI.join.rules}</button></nav></header>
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
		</main>
		<footer className="landing__footer"><span>{FI.join.credit}</span></footer>
		{rules && <Modal close={() => setRules(false)}><RulesHelp /></Modal>}
	</div>;
}

export const kaamoskuume = gameWeb({
	id: "kaamoskuume",
	rootClass: "kaamoskuume",
	documentTitle: FI.brand.documentTitle,
	favicon: asset("art/favicon.png"),
	Logo,
	RulesHelp,
	JoinPage,
	card: { ...FI.picker, seats: { min: MIN_SEATS, max: MAX_SEATS }, image: asset("art/favicon.png"), look: { ground: "#051225", line: "#33508c", ink: "#eef4ff", accent: "#ffc45c", font: '"Alfa Slab One", Georgia, serif', weight: 400 } },
	loadRoom: async () => (await import("./room")).room
});
