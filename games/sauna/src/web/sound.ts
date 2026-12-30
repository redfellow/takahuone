/** Every sound is synthesized here, so the game needs no recordings. */
type Voice = (audio: AudioContext, out: AudioNode, at: number) => void;
export type SoundName = "start" | "card" | "draw" | "caught" | "honest" | "trophy" | "lastCard" | "turn" | "win" | "tick";

let context: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let enabled = true;
let volume = 0.6;

/** The sound output, or null while the browser still waits for a first touch. */
function output(): { audio: AudioContext; out: GainNode } | null {
	if (typeof AudioContext === "undefined" || navigator.userActivation?.hasBeenActive === false) { return null; }
	if (!context || !master) {
		context = new AudioContext();
		master = context.createGain();
		master.connect(context.destination);
		noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
		const samples = noise.getChannelData(0);
		for (let index = 0; index < samples.length; index++) { samples[index] = Math.random() * 2 - 1; }
	}
	if (context.state === "suspended") { void context.resume(); }
	return { audio: context, out: master };
}
function envelope(audio: AudioContext, out: AudioNode, at: number, length: number, peak: number): GainNode {
	const gain = audio.createGain();
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime(peak, at + 0.01);
	gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
	gain.connect(out);
	return gain;
}
function tone(audio: AudioContext, out: AudioNode, at: number, length: number, peak: number, pitch: number): void {
	const oscillator = audio.createOscillator();
	oscillator.type = "triangle";
	oscillator.frequency.setValueAtTime(pitch, at);
	oscillator.connect(envelope(audio, out, at, length, peak));
	oscillator.start(at); oscillator.stop(at + length + 0.02);
}
/** Water on hot stones, when it is long; a card on the table, when it is short. */
function hiss(audio: AudioContext, out: AudioNode, at: number, length: number, peak: number, frequency: number): void {
	const source = audio.createBufferSource();
	source.buffer = noise;
	const filter = audio.createBiquadFilter();
	filter.type = "bandpass"; filter.frequency.value = frequency; filter.Q.value = 0.7;
	source.connect(filter).connect(envelope(audio, out, at, length, peak));
	source.start(at, Math.random() * 0.4, length + 0.02);
}
function melody(pitches: readonly number[], step: number): Voice {
	return function (audio, out, at) { pitches.forEach((pitch, index) => tone(audio, out, at + index * step, 0.4, 0.35, pitch)); };
}
/** When the card that was challenged has turned over. The animation of `.reveal` follows it too. */
export const VERDICT_MS = 1050;
const VERDICT = VERDICT_MS / 1000;
/** Quickening drips while the card turns. */
function suspense(audio: AudioContext, out: AudioNode, at: number): void { [0, 0.32, 0.58, 0.77, 0.91].forEach((delay, index) => tone(audio, out, at + delay, 0.09, 0.4, 300 + index * 45)); }
const VOICES: Readonly<Record<SoundName, Voice>> = {
	start: function (audio, out, at) { hiss(audio, out, at, 1.5, 0.6, 4200); },
	card: function (audio, out, at) { hiss(audio, out, at, 0.08, 0.8, 1300); hiss(audio, out, at + 0.07, 0.7, 0.32, 5200); },
	draw: function (audio, out, at) { hiss(audio, out, at, 0.12, 0.5, 2100); },
	caught: function (audio, out, at) { suspense(audio, out, at); hiss(audio, out, at + VERDICT, 1.3, 0.85, 3600); melody([392, 311, 233, 156], 0.15)(audio, out, at + VERDICT); },
	honest: function (audio, out, at) { suspense(audio, out, at); melody([392, 523, 659], 0.12)(audio, out, at + VERDICT); },
	trophy: melody([523, 659, 784, 1047], 0.11),
	lastCard: melody([659, 659], 0.16),
	turn: function (audio, out, at) { tone(audio, out, at, 0.35, 0.42, 660); tone(audio, out, at + 0.13, 0.5, 0.42, 880); },
	win: melody([523, 659, 784, 659, 1047], 0.16),
	tick: function (audio, out, at) { tone(audio, out, at, 0.08, 0.5, 900); }
};
function sound(name: SoundName, level: number): void {
	const ready = level > 0 ? output() : null;
	if (!ready) { return; }
	ready.out.gain.value = level;
	VOICES[name](ready.audio, ready.out, ready.audio.currentTime + 0.01);
}
export function play(name: SoundName): void { if (enabled) { sound(name, volume); } }

export const roomSound = {
	setEnabled(next: boolean): void { enabled = next; if (master) { master.gain.value = next ? volume : 0; } },
	setVolume(next: number): void { volume = next; if (master) { master.gain.value = enabled ? next : 0; } },
	previewVolume(next: number): void { sound("card", next); },
	countdown(): void { play("tick"); },
	start(): void { play("start"); }
};
