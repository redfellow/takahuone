/** Small synthesized sounds for the trail. Nothing is loaded, and nothing sounds before the player has touched the page. */
export type SoundName = "dice" | "step" | "gold" | "drop" | "home" | "turn" | "howl" | "distantHowl" | "wind" | "win" | "tick";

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
		noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
		const samples = noise.getChannelData(0);
		for (let index = 0; index < samples.length; index++) { samples[index] = Math.random() * 2 - 1; }
	}
	if (context.state === "suspended") { void context.resume(); }
	return { audio: context, out: master };
}
function envelope(audio: AudioContext, out: AudioNode, at: number, length: number, peak: number, attack = 0.008): GainNode {
	const gain = audio.createGain();
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime(peak, at + attack);
	gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
	gain.connect(out);
	return gain;
}
function tone(audio: AudioContext, out: AudioNode, at: number, length: number, peak: number, from: number, to = from, type: OscillatorType = "triangle", attack?: number): void {
	const oscillator = audio.createOscillator();
	oscillator.type = type;
	oscillator.frequency.setValueAtTime(from, at);
	oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
	oscillator.connect(envelope(audio, out, at, length, peak, attack));
	oscillator.start(at); oscillator.stop(at + length + 0.02);
}
function hiss(audio: AudioContext, out: AudioNode, at: number, length: number, peak: number, frequency: number): void {
	const source = audio.createBufferSource();
	source.buffer = noise;
	const filter = audio.createBiquadFilter();
	filter.type = "bandpass"; filter.frequency.value = frequency; filter.Q.value = 0.9;
	source.connect(filter).connect(envelope(audio, out, at, length, peak));
	source.start(at, Math.random() * 0.5, length + 0.02);
}
function howl(audio: AudioContext, out: AudioNode, at: number, pitch: number): void {
	const oscillator = audio.createOscillator();
	oscillator.type = "sine";
	oscillator.frequency.setValueAtTime(pitch * 0.6, at);
	oscillator.frequency.exponentialRampToValueAtTime(pitch, at + 0.35);
	oscillator.frequency.setValueAtTime(pitch, at + 0.9);
	oscillator.frequency.exponentialRampToValueAtTime(pitch * 0.55, at + 1.7);
	oscillator.connect(envelope(audio, out, at, 1.8, 0.22, 0.25));
	oscillator.start(at); oscillator.stop(at + 1.85);
}

const VOICES: Readonly<Record<SoundName, (audio: AudioContext, out: AudioNode, at: number) => void>> = {
	dice: function (audio, out, at) { for (let hit = 0; hit < 6; hit++) { hiss(audio, out, at + hit * 0.09 + Math.random() * 0.03, 0.05, 0.5 - hit * 0.05, 1900 + Math.random() * 900); } },
	step: function (audio, out, at) { hiss(audio, out, at, 0.12, 0.35, 900 + Math.random() * 300); hiss(audio, out, at + 0.05, 0.09, 0.2, 2600); },
	gold: function (audio, out, at) { tone(audio, out, at, 0.5, 0.22, 1320); tone(audio, out, at + 0.07, 0.6, 0.2, 1980); },
	drop: function (audio, out, at) { tone(audio, out, at, 0.22, 0.4, 190, 70, "sine"); hiss(audio, out, at, 0.15, 0.25, 700); },
	home: function (audio, out, at) { tone(audio, out, at, 0.16, 0.5, 150, 80, "sine"); hiss(audio, out, at, 0.08, 0.4, 500); tone(audio, out, at + 0.2, 0.35, 0.16, 660); },
	turn: function (audio, out, at) { tone(audio, out, at, 0.35, 0.22, 740); tone(audio, out, at + 0.13, 0.5, 0.22, 988); },
	howl: function (audio, out, at) { howl(audio, out, at, 620); howl(audio, out, at + 0.45, 760); },
	distantHowl: function (audio, out, at) { const far = audio.createGain(); far.gain.value = 0.35; far.connect(out); howl(audio, far, at, 560); },
	wind: function (audio, out, at) {
		const source = audio.createBufferSource();
		source.buffer = noise; source.loop = true;
		const filter = audio.createBiquadFilter();
		filter.type = "bandpass"; filter.Q.value = 3;
		filter.frequency.setValueAtTime(260, at);
		filter.frequency.linearRampToValueAtTime(620, at + 1.2);
		filter.frequency.linearRampToValueAtTime(240, at + 2.6);
		source.connect(filter).connect(envelope(audio, out, at, 2.7, 0.35, 0.9));
		source.start(at); source.stop(at + 2.8);
	},
	win: function (audio, out, at) { [523, 659, 784, 1047].forEach((pitch, index) => tone(audio, out, at + index * 0.14, 0.7, 0.22, pitch)); },
	tick: function (audio, out, at) { tone(audio, out, at, 0.08, 0.25, 900); }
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
	previewVolume(next: number): void { sound("gold", next); },
	countdown(): void { play("tick"); },
	start(): void { play("howl"); }
};
