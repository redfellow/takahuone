import { useEffect, useState, type ReactElement } from "react";
import { preload } from "react-dom";
import { gameWeb, HeaderBrand, Modal, SoundVolume, useNumberPreference } from "@takahuone/kit/web";
import { ROACHLIKE_SEATS, type RoomView } from "../protocol";
import { CREATURES } from "../rules/index";
import { asset } from "./assets";
import { CreatureArt } from "./CreatureArt";
import { previewVolume } from "./sound";
import { FI } from "./strings.fi";
import { themeFor, themeFromAppearance, useThemeDocument, type ThemeDefinition } from "./themes";
import "./style.css";

function Brand({ theme }: { theme: ThemeDefinition }): ReactElement {
	return <span className="logo" role="img" aria-label={theme.brand.label}><span className="logo__bug" aria-hidden="true">✳</span> {theme.brand.first}<span className="logo__light">{theme.brand.second}</span></span>;
}

function Logo({ room, appearance }: { room?: RoomView; appearance?: unknown }): ReactElement {
	return <Brand theme={room ? themeFor(room.lobby.theme) : themeFromAppearance(appearance)} />;
}

function Rules({ theme }: { theme: ThemeDefinition }): ReactElement {
	const steps = [theme.rulesFirst, FI.rules.steps[1], FI.rules.steps[2], theme.rulesLoss, FI.rules.steps[4]];
	return <div className="rules"><h2>{FI.rules.title}</h2><ol>{steps.map(step => <li key={step}>{step}</li>)}</ol><p>{theme.rulesVisibility}</p><p>{FI.rules.videoCall}</p></div>;
}

function RulesHelp({ room }: { room?: RoomView }): ReactElement {
	return <Rules theme={themeFor(room?.lobby.theme)} />;
}

function InviteArtFrame({ theme, cardIndex, outgoing = false }: { theme: ThemeDefinition; cardIndex: number; outgoing?: boolean }): ReactElement {
	const featured = CREATURES[cardIndex]!;
	const featuresMurre = theme.id === "herrasmiespokeri" && featured === "sammakko";
	const back = featured === "hamahakki" ? "sammakko" : "hamahakki";
	const serial = `${String(cardIndex + 1).padStart(2, "0")} / ${String(CREATURES.length).padStart(2, "0")}`;
	return <div className={outgoing ? "landing__art-frame landing__art-frame--outgoing" : "landing__art-frame"}>
		<div className="hero-card hero-card--back"><span>{theme.cardBack}</span><CreatureArt creature={back} themeId={theme.id} /></div>
		<div className="hero-card"><span className="eyebrow">{FI.landing.frontCard}</span><CreatureArt creature={featured} themeId={theme.id} /><strong>{theme.labels[featured]}</strong><span className="hero-card__serial">{theme.cardSerial(serial, featured)}</span></div>
		<span className={featuresMurre ? "stamp stamp--murre" : "stamp"}>{FI.landing.stampFirst}<br />{featuresMurre ? FI.themes.herrasmiespokeri.murreStamp : FI.landing.stampSecond}</span>
	</div>;
}

function JoinPage({ name, setName, join, error, appearance }: { name: string; setName: (name: string) => void; join: () => void; error: string; appearance: unknown }): ReactElement {
	const theme = themeFromAppearance(appearance);
	const [{ current, previous }, setCard] = useState(function (): { current: number; previous: number | null } {
		return { current: theme.id === "herrasmiespokeri" ? Math.floor(Math.random() * CREATURES.length) : 0, previous: null };
	});
	const [rules, setRules] = useState(false);
	const [volume, setVolume] = useNumberPreference("roachlike:volume", 1);
	useThemeDocument(theme);
	useEffect(function () {
		if (theme.id !== "herrasmiespokeri") {
			return;
		}
		const timer = window.setInterval(() => setCard(card => ({ current: (card.current + 1) % CREATURES.length, previous: card.current })), 6000);
		return () => window.clearInterval(timer);
	}, [theme.id]);
	useEffect(function () {
		if (theme.id === "herrasmiespokeri") {
			const image = theme.images[CREATURES[(current + 1) % CREATURES.length]!];
			if (image) { preload(image, { as: "image" }); }
		}
	}, [current, theme]);
	return <div className={`landing ${theme.className}`}>
		<header className="topbar room-topbar"><HeaderBrand><Brand theme={theme} /></HeaderBrand><nav className="topbar__tools"><SoundVolume volume={volume} setVolume={setVolume} previewVolume={previewVolume} compact /><button className="button button--quiet" onClick={() => setRules(true)}>{FI.landing.rulesButton}</button></nav></header>
		<main className="landing__main"><div className="landing__copy"><p className="eyebrow">{FI.landing.eyebrow}</p><h1>{FI.landing.headingFirst}<br /><em>{FI.landing.headingEmphasis}</em><br />{FI.landing.headingLast}</h1><p className="lede">{theme.landingLede}</p>
			<form className="join-form" onSubmit={function (event) { event.preventDefault(); join(); }}><label htmlFor="name">{FI.landing.joinLabel}</label><div className="join-form__row"><input id="name" autoComplete="nickname" autoFocus required value={name} onChange={event => setName(event.target.value)} placeholder={FI.landing.namePlaceholder} /><button className="button button--primary" disabled={!name.trim()}>{FI.landing.join}</button></div><p className="fineprint">{FI.landing.accountNote}</p></form>
			{error && <p role="alert" className="error">{error}</p>}
		</div><div className="landing__art" aria-hidden="true">
			<InviteArtFrame key={current} theme={theme} cardIndex={current} />
			{previous !== null && <InviteArtFrame key={previous} theme={theme} cardIndex={previous} outgoing />}
		</div></main>
		<footer className="landing__footer"><span>{FI.landing.footerLeft}</span><span>{FI.landing.footerRight}</span><span>{FI.credit.basedOn} <a href="https://en.wikipedia.org/wiki/Cockroach_Poker" target="_blank" rel="noopener noreferrer">{FI.credit.originalGame}</a>{FI.credit.designer}</span><span>{FI.credit.sound}</span></footer>
		{rules && <Modal close={() => setRules(false)}><Rules theme={theme} /></Modal>}
	</div>;
}

const orkkipokkaIcon = asset("favicon.svg");

export const roachlike = gameWeb({
	id: "roachlike",
	rootClass: "roachlike",
	documentTitle: themeFor(undefined).brand.documentTitle,
	favicon: orkkipokkaIcon,
	Logo,
	JoinPage,
	RulesHelp,
	card: { ...FI.picker, seats: ROACHLIKE_SEATS, image: orkkipokkaIcon, look: { ground: "#20281a", line: "#5f6d40", ink: "#f3efd9", accent: "#c9dc74", font: '"Barlow Condensed", Impact, sans-serif', weight: 800, uppercase: true, scale: 1.2 } },
	// The match UI is only loaded when a person opens a Roachlike room.
	loadRoom: async () => (await import("./room")).room
});
