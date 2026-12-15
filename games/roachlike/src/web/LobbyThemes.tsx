import { useEffect, useMemo, useState, type ReactElement } from "react";
import { CREATURES, type Creature } from "../rules/index";
import { CreatureArt } from "./CreatureArt";
import { FI } from "./strings.fi";
import { AVAILABLE_THEMES, type ThemeDefinition } from "./themes";

export function ThemeSelector({ selected, host, locked, busy, changing, select }: { selected: ThemeDefinition; host: boolean; locked: boolean; busy: boolean; changing: boolean; select: (id: ThemeDefinition["id"]) => void }): ReactElement {
	return <section className="theme-picker" aria-label={FI.lobby.theme}><h3>{FI.lobby.theme}</h3><div className="theme-picker__choices">{AVAILABLE_THEMES.map(function (theme) {
		const active = theme.id === selected.id;
		return <button type="button" className={`theme-option ${theme.className}${active ? " theme-option--selected" : ""}`} key={theme.id} disabled={!host || locked || busy} aria-disabled={changing || undefined} aria-pressed={active} onClick={function () { if (!active && !changing) { select(theme.id); } }}><span className="theme-option__fan"><CreatureArt creature="torakka" themeId={theme.id} small /><CreatureArt creature="hamahakki" themeId={theme.id} small /></span><strong>{theme.name}</strong><small>{theme.description}</small>{active && <b>{FI.lobby.themeSelected}</b>}</button>;
	})}</div>{!host && <p className="fineprint">{FI.lobby.hostChoosesTheme}</p>}{locked && <p className="fineprint">{FI.lobby.themeLocked}</p>}</section>;
}

function randomCardFan(cards: readonly Creature[]): Creature[] {
	const shuffled = [...cards];
	for (let index = shuffled.length - 1; index > 0; index--) {
		const target = Math.floor(Math.random() * (index + 1));
		[shuffled[index], shuffled[target]] = [shuffled[target]!, shuffled[index]!];
	}
	return shuffled.slice(0, 4);
}
export function LobbyCardPreview({ theme }: { theme: ThemeDefinition }): ReactElement | null {
	const cards = useMemo(() => Object.keys(theme.images).length ? CREATURES.filter(creature => Boolean(theme.images[creature])) : CREATURES, [theme]);
	const [fan, setFan] = useState(function () { return { cards: randomCardFan(cards), revision: 0 }; });
	useEffect(function () {
		if (cards.length <= 4) { return; }
		let timer: number | undefined;
		function stop(): void { if (timer !== undefined) { window.clearInterval(timer); timer = undefined; } }
		function start(): void {
			stop();
			if (!document.hidden) { timer = window.setInterval(() => setFan(current => ({ cards: randomCardFan(cards), revision: current.revision + 1 })), 6000); }
		}
		function visibilityChanged(): void { start(); }
		start();
		document.addEventListener("visibilitychange", visibilityChanged);
		return function () { stop(); document.removeEventListener("visibilitychange", visibilityChanged); };
	}, [cards]);
	if (!fan.cards.length) { return null; }
	return <div className="mini-card-fan" key={`${theme.id}:${fan.revision}`} aria-hidden="true">{fan.cards.map(function (creature) {
		return <div className="mini-card" data-creature={creature} key={creature}><span className="mini-card__art"><CreatureArt creature={creature} themeId={theme.id} /></span><p>{theme.labels[creature]}</p></div>;
	})}</div>;
}
