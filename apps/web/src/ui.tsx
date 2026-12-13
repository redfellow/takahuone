import { useEffect, useRef, useState, type AnchorHTMLAttributes, type ReactElement, type ReactNode } from "react";
import type { GameMode } from "@viela/game";
import { GENTLEMEN, PLAYER_COLOURS, type PlayerLook } from "@viela/protocol";
import { FI } from "./strings.fi";

export function stored(key: string, fallback = ""): string { return localStorage.getItem(key) ?? fallback; }
/** The name this browser used in `roomId`, or else the last name it used anywhere, to prefill a new room. */
export function roomName(roomId: string): string { return (roomId && stored(`viela:name:${roomId}`)) || stored("viela:name"); }
export function rememberName(roomId: string, name: string): void {
	localStorage.setItem(`viela:name:${roomId}`, name);
	localStorage.setItem("viela:name", name);
}
export function canResume(roomId: string): boolean { return Boolean(roomId && roomName(roomId) && stored(`viela:token:${roomId}`)); }
export function forgetRoom(roomId: string): void {
	localStorage.removeItem("viela:room");
	localStorage.removeItem(`viela:token:${roomId}`);
	localStorage.removeItem(`viela:name:${roomId}`);
}
export function navigate(path: string, replace = false): void {
	if (path === `${location.pathname}${location.search}${location.hash}`) { return; }
	history[replace ? "replaceState" : "pushState"](null, "", path);
	window.dispatchEvent(new PopStateEvent("popstate"));
}
export function usePathname(): string {
	const [pathname, setPathname] = useState(location.pathname);
	useEffect(function () {
		function routeChanged(): void { setPathname(location.pathname); }
		window.addEventListener("popstate", routeChanged);
		return function () { window.removeEventListener("popstate", routeChanged); };
	}, []);
	return pathname;
}
export function InternalLink({ href, onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }): ReactElement {
	return <a {...props} href={href} onClick={function (event) {
		onClick?.(event);
		if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || props.target === "_blank") { return; }
		event.preventDefault();
		navigate(href);
	}} />;
}
export function usePreference(key: string, fallback: boolean): [boolean, (value: boolean) => void] {
	const [value, setValue] = useState(stored(key, String(fallback)) === "true");
	function update(next: boolean): void { setValue(next); localStorage.setItem(key, String(next)); }
	return [value, update];
}

/** A number kept in this browser, such as the sound volume from 0 to 1. */
export function useNumberPreference(key: string, fallback: number): [number, (value: number) => void] {
	const saved = Number.parseFloat(stored(key, String(fallback)));
	const [value, setValue] = useState(Number.isFinite(saved) ? saved : fallback);
	function update(next: number): void { setValue(next); localStorage.setItem(key, String(next)); }
	return [value, update];
}

/** The player's own sound settings, shown wherever the reduced-motion setting is. */
export function SoundSettings({ sound, setSound, volume, setVolume }: { sound: boolean; setSound: (value: boolean) => void; volume: number; setVolume: (value: number) => void }): ReactElement {
	return <div className="sound-settings">
		<label className="check"><input type="checkbox" checked={sound} onChange={e => setSound(e.target.checked)} /> {FI.common.sound}</label>
		<label className="sound-settings__volume">{FI.common.volume}
			<input type="range" min={0} max={1} step={0.05} value={volume} disabled={!sound} onChange={e => setVolume(Number(e.target.value))} />
		</label>
	</div>;
}

export function Logo(): ReactElement {
	return <InternalLink className="logo" href="/" aria-label={FI.brand.label}><span className="logo__mark" aria-hidden="true">🍺</span>{FI.brand.first} <span className="logo__light">{FI.brand.second}</span></InternalLink>;
}

/** A beer coaster in the player's colour carrying their character portrait. */
/** `pile` places a board coaster among the others on its round: its index and how many share the round. */
export function Coaster({ look, label, size = "normal", pile, decorative = false, seat, className }: { look: PlayerLook; label?: string; size?: "small" | "normal" | "large"; pile?: readonly [number, number]; decorative?: boolean; seat?: string; className?: string }): ReactElement {
	const gentleman = GENTLEMEN[look.gentleman] ?? GENTLEMEN[0];
	const style = { "--player-colour": PLAYER_COLOURS[look.colour] ?? PLAYER_COLOURS[0], ...(pile ? { "--pile-x": `${(pile[0] - (pile[1] - 1) / 2) * 12}%`, "--pile-y": `${-pile[0] * 8}%` } : {}) } as React.CSSProperties;
	const described = decorative || !label ? { "aria-hidden": true } : { role: "img", "aria-label": label, title: label };
	return <span className={`coaster coaster--${size}${className ? ` ${className}` : ""}`} style={style} data-seat={seat} {...described}>
		<span className="coaster__gentleman coaster__window" data-gentleman={gentleman}><img className="coaster__painting" src={`/coasters/heads/${gentleman}.jpg`} alt="" /></span>
	</span>;
}

export function Modal({ close, children }: { close: () => void; children: ReactNode }): ReactElement {
	const dialog = useRef<HTMLElement | null>(null);
	const closeRef = useRef(close);
	closeRef.current = close;
	useEffect(function () {
		const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		dialog.current?.querySelector<HTMLElement>("button, a, input, select, [tabindex]:not([tabindex='-1'])")?.focus();
		function onKey(event: KeyboardEvent): void {
			if (event.key === "Escape") { closeRef.current(); return; }
			if (event.key !== "Tab" || !dialog.current) { return; }
			const controls = [...dialog.current.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex='-1'])")];
			if (!controls.length) { event.preventDefault(); return; }
			const first = controls[0]!; const last = controls.at(-1)!;
			if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
			else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
		}
		window.addEventListener("keydown", onKey);
		return function () { window.removeEventListener("keydown", onKey); previousFocus?.focus(); };
	}, []);
	return <div className="modal-backdrop" onClick={close}><section ref={dialog} className="modal" role="dialog" aria-modal="true" aria-label={FI.common.dialogLabel} onClick={e => e.stopPropagation()}><button className="button button--quiet modal__close" onClick={close} aria-label={FI.common.close}>✕</button>{children}</section></div>;
}

type PendingConfirmation = { question: string; accept: () => void };
export function useConfirmation(): [(question: string, accept: () => void) => void, ReactElement | null] {
	const [pending, setPending] = useState<PendingConfirmation | null>(null);
	function ask(question: string, accept: () => void): void { setPending({ question, accept }); }
	function cancel(): void { setPending(null); }
	function confirmPending(): void {
		const accept = pending?.accept;
		setPending(null);
		accept?.();
	}
	const dialog = pending && <Modal close={cancel}><div className="confirmation"><p className="confirmation__question">{pending.question}</p><div className="confirmation__actions"><button type="button" className="button button--danger" onClick={confirmPending}>{FI.common.confirmYes}</button><button type="button" className="button button--quiet" onClick={cancel}>{FI.common.confirmCancel}</button></div></div></Modal>;
	return [ask, dialog];
}

/** The rules, and inside a room the mode its night plays. */
export function RulesHelp({ mode }: { mode?: GameMode }): ReactElement {
	return <div className="rules"><h2>{FI.rules.title}</h2><ol className="rules__steps">{FI.rules.steps.map(step => <li key={step}>{step}</li>)}</ol>
		{mode && <p className="rules__mode"><strong>{FI.modes.tonight(FI.modes.names[mode])}</strong> {FI.modes.rules[mode]}</p>}
		<p className="fineprint">{FI.rules.videoCall}</p></div>;
}
