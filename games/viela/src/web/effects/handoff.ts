import { asset } from "../assets";
import { FI } from "../strings.fi";

const TURN_ICON = asset("art/favicon-turn.svg");
let restore: (() => void) | null = null;

/** Marks the tab title and favicon while it is the viewer's turn and the tab is in the background. */
export function flagTurnInBackground(): void {
	if (restore || document.visibilityState !== "hidden") { return; }
	const icon = document.querySelector<HTMLLinkElement>("link[rel='icon']");
	const title = document.title;
	const href = icon?.getAttribute("href") ?? null;
	document.title = FI.table.turnTitle;
	icon?.setAttribute("href", TURN_ICON);
	function back(): void {
		if (document.visibilityState === "hidden") { return; }
		document.removeEventListener("visibilitychange", back);
		document.title = title;
		if (icon && href) { icon.setAttribute("href", href); }
		restore = null;
	}
	restore = back;
	document.addEventListener("visibilitychange", back);
}
