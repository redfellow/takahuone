import { useEffect, useRef, useState, useSyncExternalStore, type AnchorHTMLAttributes, type ReactElement, type ReactNode } from "react";
import { FI } from "./strings.fi";
import "@fontsource/bitter/800.css";
import "./room-controls.css";

/**
 * How much the screen shows an element enlarged by CSS `zoom`, as big screens do with a game's table. Positions measured on the screen
 * are divided by it before they are used inside the element. Browsers without the property measure in the element's own pixels.
 */
export function zoomOf(element: Element): number { return element.currentCSSZoom ?? 1; }

export function stored(key: string, fallback = ""): string { return localStorage.getItem(key) ?? fallback; }
/** The name this browser used in `roomId`, or else the last name it used anywhere, to prefill a new room. */
export function roomName(roomId: string): string { return (roomId && stored(`takahuone:name:${roomId}`)) || stored("takahuone:name"); }
export function rememberName(roomId: string, name: string): void {
	localStorage.setItem(`takahuone:name:${roomId}`, name);
	localStorage.setItem("takahuone:name", name);
}
export function canResume(roomId: string): boolean { return Boolean(roomId && roomName(roomId) && stored(`takahuone:token:${roomId}`)); }
export function forgetRoom(roomId: string): void {
	localStorage.removeItem("takahuone:room");
	localStorage.removeItem(`takahuone:token:${roomId}`);
	localStorage.removeItem(`takahuone:name:${roomId}`);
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
/** Whether the window matches the media query now. */
export function useMedia(query: string): boolean {
	return useSyncExternalStore(function (changed) {
		const media = matchMedia(query);
		media.addEventListener("change", changed);
		return function () { media.removeEventListener("change", changed); };
	}, () => matchMedia(query).matches);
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

export interface SoundSettingsProps { sound: boolean; setSound: (value: boolean) => void; volume: number; setVolume: (value: number) => void; previewVolume?: (value: number) => void }
export function SoundVolume({ volume, setVolume, previewVolume, compact = false, showLabel = true, disabled = false }: Pick<SoundSettingsProps, "volume" | "setVolume" | "previewVolume"> & { compact?: boolean; showLabel?: boolean; disabled?: boolean }): ReactElement {
	const slider = useRef<HTMLInputElement>(null);
	useEffect(function () {
		const input = slider.current;
		if (!input || !previewVolume || disabled) { return; }
		const preview = function (): void {
			const next = input.valueAsNumber / 100;
			if (next > 0) { previewVolume(next); }
		};
		// Native change waits for a drag to finish. React's onChange keeps the value live during the drag.
		input.addEventListener("change", preview);
		return () => input.removeEventListener("change", preview);
	}, [disabled, previewVolume]);
	const level = Math.round(Math.max(0, Math.min(1, volume)) * 100);
	const label = compact ? FI.common.sound : FI.common.volume;
	return <label className={`sound-volume${compact ? " sound-volume--compact" : ""}`}>
		{showLabel && <span>{label}</span>}
		<input ref={slider} type="range" min={0} max={100} step={5} value={level} disabled={disabled} aria-label={label} onChange={event => setVolume(Number(event.target.value) / 100)} />
		<output aria-hidden="true">{level}%</output>
	</label>;
}

/** The player's own sound settings, shown wherever the reduced-motion setting is. */
export function SoundSettings({ sound, setSound, volume, setVolume, previewVolume }: SoundSettingsProps): ReactElement {
	return <div className="sound-settings">
		<label className="check"><input type="checkbox" checked={sound} onChange={e => setSound(e.target.checked)} /> {FI.common.sound}</label>
		<SoundVolume volume={volume} setVolume={setVolume} previewVolume={previewVolume} disabled={!sound} />
	</div>;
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
