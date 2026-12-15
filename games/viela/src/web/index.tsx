// The part of Vielä yhdet that the app always loads: its name, its front page and its look. The lobby and the table are in ./room.
import type { ReactElement } from "react";
import { gameWeb, InternalLink } from "@takahuone/kit/web";
import type { RoomView } from "../protocol";
import { modeOf } from "../rules/index";
import { FI } from "./strings.fi";
import "@fontsource/alfa-slab-one/400.css";
import "@fontsource/caveat/500.css";
import "@fontsource/caveat/700.css";
import "./style.css";

function Logo(): ReactElement {
	return <InternalLink className="logo" href="/" aria-label={FI.brand.label}><span className="logo__mark" aria-hidden="true">🍺</span>{FI.brand.first} <span className="logo__light">{FI.brand.second}</span></InternalLink>;
}

/** The rules, and inside a room the mode its night plays. */
function RulesHelp({ room }: { room?: RoomView }): ReactElement {
	const mode = room && (room.match ? modeOf(room.match) : room.lobby.mode);
	return <div className="rules"><h2>{FI.rules.title}</h2><ol className="rules__steps">{FI.rules.steps.map(step => <li key={step}>{step}</li>)}</ol>
		{mode && <p className="rules__mode"><strong>{FI.modes.tonight(FI.modes.names[mode])}</strong> {FI.modes.rules[mode]}</p>}
		<p className="fineprint">{FI.rules.videoCall}</p></div>;
}

export const viela = gameWeb({
	id: "viela",
	rootClass: "viela",
	documentTitle: FI.brand.documentTitle,
	Logo,
	RulesHelp,
	// One visit in a hundred finds the Bat-Signal over the pub.
	front: { ...FI.front, className: Math.random() < 0.01 ? "landing--bat-signal" : "" },
	loadRoom: async () => (await import("./room")).room
});
