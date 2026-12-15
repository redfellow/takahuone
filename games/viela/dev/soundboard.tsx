/** Dev-only soundboard: plays every game sound, generates new synthesized variants and keeps the chosen one in sound-config.json. Not part of the production build. */
import { StrictMode, useState, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { normalizationGain, peakLevel, SOUND_CONFIG, soundFiles, type SoundChoice, type SoundName } from "../src/web/effects/audio";
import { nudgeParams, randomParams, SYNTHS, type Params } from "../src/web/effects/synth";
import { asset } from "../src/web/assets";
import { throwTimings } from "../src/web/effects/dice";

const NAMES = Object.keys(SYNTHS) as SoundName[];
let context: AudioContext | null = null;
let output: GainNode | null = null;
function audio(): { context: AudioContext; output: GainNode } {
	if (!context || !output) {
		context = new AudioContext();
		output = context.createGain();
		output.gain.value = 0.6;
		output.connect(context.destination);
	}
	return { context, output };
}
function playSynth(name: SoundName, params: Params, delay = 0, gain = 1): void {
	const { context, output } = audio();
	const level = context.createGain();
	level.gain.value = gain;
	level.connect(output);
	SYNTHS[name].voice(context, level, context.currentTime + 0.02 + delay, params, Math.random);
}
async function playFile(take: string): Promise<void> {
	const { context, output } = audio();
	const data = await (await fetch(asset(`audio/${take}.mp3`))).arrayBuffer();
	const source = context.createBufferSource();
	source.buffer = await context.decodeAudioData(data);
	// Played at the game's normalized level, so takes compare fairly with each other.
	const level = context.createGain();
	level.gain.value = normalizationGain(peakLevel(source.buffer));
	source.connect(level).connect(output);
	source.start();
}
/** A whole throw as the game plays it: the shake, then each die landing. */
function playThrow(config: Record<SoundName, SoundChoice>, dice: number): void {
	const { impacts } = throwTimings({ dice: Array.from({ length: dice }, () => 1), risky: false });
	playSynth("rattle", config.rattle.params);
	impacts.forEach(at => playSynth("land", config.land.params, at / 1000, 0.8));
}

/** The lobby countdown as the game plays it: five knocks, then the start. */
function playCountdown(config: Record<SoundName, SoundChoice>): void {
	[0, 1, 2, 3, 4].forEach(second => playSynth("tick", config.tick.params, second));
	playSynth("start", config.start.params, 5);
}

function Row({ name, choice, keep }: { name: SoundName; choice: SoundChoice; keep: (choice: SoundChoice) => void }): ReactElement {
	const specs = SYNTHS[name].params;
	const [candidates, setCandidates] = useState<Params[]>([]);
	const [selected, setSelected] = useState(-1);
	const current = selected >= 0 ? candidates[selected]! : choice.params;
	const files = soundFiles(name);
	function add(params: Params): void {
		const next = [params, ...candidates].slice(0, 8);
		setCandidates(next);
		setSelected(0);
		playSynth(name, params);
	}
	return <section className={`board__row${choice.source === "synth" ? "" : " board__row--file"}`}>
		<h2>{name} <small>in game: {choice.source === "synth" ? "synthesized" : "recording"}</small></h2>
		<div className="board__buttons">
			<button onClick={() => playSynth(name, choice.params)}>▶ kept synth</button>
			{files.map(take => <button key={take} onClick={() => void playFile(take)}>▶ {take}</button>)}
			<button onClick={() => add(randomParams(specs, Math.random))}>🎲 new variant</button>
			<button onClick={() => add(nudgeParams(specs, current, 0.15, Math.random))}>≈ close variant</button>
		</div>
		{candidates.length > 0 && <div className="board__buttons">
			{candidates.map((params, index) => <button key={index} className={index === selected ? "board__chosen" : ""} onClick={function () { setSelected(index); playSynth(name, params); }}>▶ #{candidates.length - index}</button>)}
			<button className="board__keep" disabled={selected < 0} onClick={() => keep({ source: "synth", params: current })}>✓ keep #{candidates.length - selected}</button>
		</div>}
		<div className="board__buttons">
			{choice.source === "file" && <button className="board__keep" onClick={() => keep({ source: "synth", params: choice.params })}>use kept synth in game</button>}
			{choice.source === "synth" && files.length > 0 && <button className="board__keep" onClick={() => keep({ source: "file", params: choice.params })}>use recordings in game</button>}
		</div>
		<code>{JSON.stringify(current)}</code>
	</section>;
}

function Board(): ReactElement {
	const [config, setConfig] = useState<Record<SoundName, SoundChoice>>({ ...SOUND_CONFIG });
	const [status, setStatus] = useState("");
	async function keep(name: SoundName, choice: SoundChoice): Promise<void> {
		const next = { ...config, [name]: choice };
		setConfig(next);
		const response = await fetch("/__soundboard/config", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(next) });
		setStatus(response.ok ? `Kept ${name} in sound-config.json` : `Saving failed: ${response.status}`);
	}
	return <main className="board">
		<h1>Vielä yhdet soundboard</h1>
		<p>▶ plays, 🎲 draws a new variant, ≈ a close one to the selected. ✓ keep writes it to <code>games/viela/src/web/effects/sound-config.json</code> and the game uses it. {status && <strong>{status}</strong>}</p>
		<div className="board__buttons">
			{[1, 2, 3, 4].map(dice => <button key={dice} onClick={() => playThrow(config, dice)}>▶ whole throw, {dice} dice</button>)}
			<button onClick={() => playCountdown(config)}>▶ countdown 5 s + start</button>
		</div>
		{NAMES.map(name => <Row key={name} name={name} choice={config[name]} keep={choice => void keep(name, choice)} />)}
	</main>;
}

const style = document.createElement("style");
style.textContent = `
body { font-family: system-ui, sans-serif; background: #1c140d; color: #f3e6cf; margin: 0; }
.board { max-width: 900px; margin: 0 auto; padding: 1rem; }
.board__row { border: 1px solid #5a4330; border-radius: 8px; padding: 0.6rem 0.8rem; margin: 0.6rem 0; }
.board__row--file h2 small { color: #e0a050; }
.board h2 { margin: 0 0 0.4rem; font-size: 1.1rem; } .board h2 small { font-weight: normal; opacity: 0.8; }
.board__buttons { display: flex; flex-wrap: wrap; gap: 0.35rem; margin: 0.35rem 0; }
.board button { background: #3a2a1c; color: inherit; border: 1px solid #7a5a3c; border-radius: 6px; padding: 0.35rem 0.6rem; cursor: pointer; font: inherit; }
.board button:hover { background: #4d3825; } .board button:disabled { opacity: 0.4; }
.board .board__chosen { outline: 2px solid #f0c060; } .board .board__keep { background: #2f4a25; border-color: #5f8a45; }
.board code { font-size: 0.75rem; opacity: 0.7; word-break: break-all; }
`;
document.head.append(style);
createRoot(document.getElementById("root")!).render(<StrictMode><Board /></StrictMode>);
