// Every sound is synthesized here, so the game has no audio files.
export type SoundName = "bell" | "order" | "gull" | "scold" | "turn" | "tick" | "win" | "start";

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
function envelope(audio: AudioContext, out: AudioNode, at: number, length: number, peak: number): GainNode {
	const gain = audio.createGain();
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime(peak, at + 0.008);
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
function hiss(audio: AudioContext, out: AudioNode, at: number, length: number, peak: number, frequency: number): void {
	const source = audio.createBufferSource();
	source.buffer = noise;
	const filter = audio.createBiquadFilter();
	filter.type = "bandpass"; filter.frequency.value = frequency; filter.Q.value = 0.9;
	source.connect(filter).connect(envelope(audio, out, at, length, peak));
	source.start(at, Math.random() * 0.5, length + 0.02);
}

/** A voice that slides from one pitch to another. */
function cry(audio: AudioContext, out: AudioNode, at: number, length: number, peak: number, from: number, to: number): void {
	const oscillator = audio.createOscillator();
	oscillator.type = "sawtooth";
	oscillator.frequency.setValueAtTime(from, at);
	oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
	const filter = audio.createBiquadFilter();
	filter.type = "bandpass"; filter.frequency.value = from * 1.4; filter.Q.value = 1.6;
	oscillator.connect(filter).connect(envelope(audio, out, at, length, peak));
	oscillator.start(at); oscillator.stop(at + length + 0.02);
}
const VOICES: Readonly<Record<SoundName, (audio: AudioContext, out: AudioNode, at: number) => void>> = {
	bell: function (audio, out, at) { for (const delay of [0, 0.16]) { tone(audio, out, at + delay, 0.9, 0.4, 2093); tone(audio, out, at + delay, 0.5, 0.2, 5274); } },
	order: function (audio, out, at) { hiss(audio, out, at, 0.09, 0.6, 3200); tone(audio, out, at + 0.04, 0.12, 0.25, 523); },
	gull: function (audio, out, at) { for (const [delay, pitch] of [[0, 1250], [0.22, 1400], [0.42, 1180]] as const) { cry(audio, out, at + delay, 0.2, 0.5, pitch, pitch * 0.62); } },
	scold: function (audio, out, at) { for (const [delay, pitch] of [[0, 190], [0.17, 230], [0.31, 170], [0.5, 250]] as const) { cry(audio, out, at + delay, 0.15, 0.7, pitch, pitch * 0.75); } },
	turn: function (audio, out, at) { tone(audio, out, at, 0.35, 0.42, 740); tone(audio, out, at + 0.13, 0.5, 0.42, 988); },
	tick: function (audio, out, at) { tone(audio, out, at, 0.08, 0.5, 900); },
	win: function (audio, out, at) { [523, 659, 784, 1047].forEach((pitch, index) => tone(audio, out, at + index * 0.13, 0.5, 0.4, pitch)); },
	start: function (audio, out, at) { hiss(audio, out, at, 0.9, 0.5, 4200); tone(audio, out, at + 0.2, 0.6, 0.35, 1568); }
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
	previewVolume(next: number): void { sound("bell", next); },
	countdown(): void { play("tick"); },
	start(): void { play("start"); }
};
