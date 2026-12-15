/** Table sounds synthesized on the Web Audio API from a few numbers each, so the soundboard can generate new variants and keep the chosen one. */

/** A synthesized sound's parameter: its range, from which new variants are drawn. */
export interface ParamSpec { readonly min: number; readonly max: number; readonly integer?: boolean }
export type Params = Record<string, number>;
/** Draws one sound into `out`, starting at `at` seconds on the context clock. `random` varies each playing, like real dice. */
export type Voice = (context: BaseAudioContext, out: AudioNode, at: number, params: Params, random: () => number) => void;
interface SynthSpec { readonly params: Readonly<Record<string, ParamSpec>>; readonly voice: Voice }

/** Draws a new set of parameters within each parameter's range. */
export function randomParams(specs: Readonly<Record<string, ParamSpec>>, random: () => number): Params {
	const params: Params = {};
	for (const [name, spec] of Object.entries(specs)) {
		const value = spec.min + random() * (spec.max - spec.min);
		params[name] = spec.integer ? Math.round(value) : Math.round(value * 1000) / 1000;
	}
	return params;
}
/** Nudges each parameter by up to `amount` of its range: a variant close to the current one. */
export function nudgeParams(specs: Readonly<Record<string, ParamSpec>>, current: Params, amount: number, random: () => number): Params {
	const params: Params = {};
	for (const [name, spec] of Object.entries(specs)) {
		const base = current[name] ?? (spec.min + spec.max) / 2;
		const value = Math.max(spec.min, Math.min(spec.max, base + (random() * 2 - 1) * amount * (spec.max - spec.min)));
		params[name] = spec.integer ? Math.round(value) : Math.round(value * 1000) / 1000;
	}
	return params;
}

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(context: BaseAudioContext): AudioBuffer {
	let buffer = noiseBuffers.get(context);
	if (!buffer) {
		buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
		const data = buffer.getChannelData(0);
		for (let i = 0; i < data.length; i++) { data[i] = Math.random() * 2 - 1; }
		noiseBuffers.set(context, buffer);
	}
	return buffer;
}
/** A gain node with an attack and an exponential decay: the shape of every hit here. */
function envelope(context: BaseAudioContext, out: AudioNode, at: number, level: number, attack: number, decay: number): GainNode {
	const gain = context.createGain();
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), at + Math.max(0.0005, attack));
	gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
	gain.connect(out);
	return gain;
}
/** A burst of filtered noise. */
function noiseHit(context: BaseAudioContext, out: AudioNode, at: number, options: { level: number; attack: number; decay: number; freq: number; q: number; type?: BiquadFilterType }): void {
	const source = context.createBufferSource();
	source.buffer = noise(context);
	const filter = context.createBiquadFilter();
	filter.type = options.type ?? "bandpass";
	filter.frequency.value = options.freq;
	filter.Q.value = options.q;
	source.connect(filter).connect(envelope(context, out, at, options.level, options.attack, options.decay));
	source.start(at, Math.random() * 1.5);
	source.stop(at + options.attack + options.decay + 0.05);
}
/** A decaying tone, optionally gliding to `to`. */
function tone(context: BaseAudioContext, out: AudioNode, at: number, options: { freq: number; to?: number; level: number; attack: number; decay: number; type?: OscillatorType }): OscillatorNode {
	const oscillator = context.createOscillator();
	oscillator.type = options.type ?? "sine";
	oscillator.frequency.setValueAtTime(options.freq, at);
	if (options.to) { oscillator.frequency.exponentialRampToValueAtTime(options.to, at + options.attack + options.decay); }
	oscillator.connect(envelope(context, out, at, options.level, options.attack, options.decay));
	oscillator.start(at);
	oscillator.stop(at + options.attack + options.decay + 0.05);
	return oscillator;
}
function vary(random: () => number, value: number, spread: number): number { return value * (1 + (random() * 2 - 1) * spread); }

/** One die striking wood: a hard click, the die's short hollow knock and the table's dull body. */
function dieHit(context: BaseAudioContext, out: AudioNode, at: number, params: Params, level: number, random: () => number): void {
	noiseHit(context, out, at, { level: level * 0.9, attack: 0.0008, decay: vary(random, params.click!, 0.3), freq: vary(random, params.clickFreq!, 0.25), q: 1.2 });
	tone(context, out, at, { freq: vary(random, params.knock!, 0.12), level: level * 0.45, attack: 0.001, decay: vary(random, 0.035, 0.3) });
	tone(context, out, at, { freq: vary(random, params.body!, 0.1), level: level * params.bodyLevel!, attack: 0.002, decay: 0.07 });
}
/** Dice against dice and the cup wall: tiny bright ticks with the cup's hollow tone. */
function cupTick(context: BaseAudioContext, out: AudioNode, at: number, params: Params, level: number, random: () => number): void {
	noiseHit(context, out, at, { level, attack: 0.0005, decay: vary(random, 0.012, 0.4), freq: vary(random, params.tickFreq!, 0.3), q: 2.5 });
	if (random() < 0.4) { tone(context, out, at, { freq: vary(random, params.cup!, 0.08), level: level * 0.35, attack: 0.001, decay: 0.05 }); }
}

const LAND_PARAMS = {
	click: { min: 0.004, max: 0.03 },
	clickFreq: { min: 1200, max: 5000 },
	knock: { min: 500, max: 1600 },
	body: { min: 90, max: 260 },
	bodyLevel: { min: 0.1, max: 0.7 },
	bounces: { min: 1, max: 5, integer: true },
	bounceGap: { min: 0.03, max: 0.12 },
	tumble: { min: 0, max: 1 },
} as const;
/** A die thrown onto the table: the first hit, quicker and quieter bounces, then a short tumble. */
const land: Voice = function (context, out, at, params, random) {
	let time = at;
	let level = 1;
	let gap = vary(random, params.bounceGap!, 0.3);
	dieHit(context, out, time, params, level, random);
	for (let bounce = 0; bounce < params.bounces!; bounce++) {
		time += gap;
		level *= 0.55;
		gap *= 0.62;
		dieHit(context, out, time, params, level, random);
	}
	const tumbles = Math.round(params.tumble! * 6);
	for (let roll = 0; roll < tumbles; roll++) {
		time += vary(random, 0.028, 0.4);
		noiseHit(context, out, time, { level: level * 0.5 * (1 - roll / (tumbles + 1)), attack: 0.001, decay: 0.012, freq: vary(random, params.clickFreq! * 0.7, 0.3), q: 1.5 });
	}
};

const RATTLE_PARAMS = {
	shakes: { min: 1, max: 3, integer: true },
	length: { min: 0.22, max: 0.4 },
	density: { min: 4, max: 16, integer: true },
	tickFreq: { min: 1800, max: 6000 },
	cup: { min: 250, max: 900 },
	level: { min: 0.3, max: 0.9 },
	release: { min: 0, max: 1 },
} as const;
/** Dice shaken in the hand or a cup before the throw; the table hits come from `land` as each die lands. Ends at the first impact, about 0.4 s in. */
const rattle: Voice = function (context, out, at, params, random) {
	const length = params.length! / params.shakes!;
	for (let shake = 0; shake < params.shakes!; shake++) {
		const time = at + shake * length;
		for (let hit = 0; hit < params.density!; hit++) {
			// The dice hit hardest where the shake turns, at its start.
			const place = Math.pow(random(), 1.6);
			cupTick(context, out, time + place * length, params, params.level! * (1 - place * 0.6) * vary(random, 1, 0.3), random);
		}
	}
	// The dice leave the hand: a short slide of dice against each other.
	const release = Math.round(params.release! * 6);
	for (let hit = 0; hit < release; hit++) {
		cupTick(context, out, at + params.length! + hit * vary(random, 0.012, 0.4), params, params.level! * 0.5 * (1 - hit / (release + 1)), random);
	}
};

const CLINK_PARAMS = {
	pitch: { min: 1400, max: 3600 },
	ring: { min: 0.15, max: 1.2 },
	brightness: { min: 0.1, max: 0.8 },
	second: { min: 0, max: 0.06 },
	spread: { min: 1, max: 1.15 },
} as const;
/** Two glasses meeting: inharmonic glass partials, struck twice close together. */
const clink: Voice = function (context, out, at, params, random) {
	const strike = function (time: number, pitch: number, level: number): void {
		noiseHit(context, out, time, { level: level * 0.4, attack: 0.0005, decay: 0.006, freq: pitch * 2, q: 1 });
		[1, 2.32, 4.25, 6.63].forEach(function (ratio, index) {
			tone(context, out, time, { freq: pitch * ratio, level: level * (index ? params.brightness! / index : 0.5), attack: 0.001, decay: params.ring! / (1 + index * 0.8) });
		});
	};
	const pitch = vary(random, params.pitch!, 0.04);
	strike(at, pitch, 0.7);
	if (params.second! > 0.005) { strike(at + params.second!, pitch * params.spread!, 0.45); }
};

const POUR_PARAMS = {
	length: { min: 0.7, max: 2.2 },
	startFreq: { min: 300, max: 900 },
	endFreq: { min: 900, max: 2600 },
	q: { min: 1, max: 8 },
	bubbles: { min: 4, max: 30, integer: true },
	level: { min: 0.3, max: 0.9 },
} as const;
/** Beer from the tap: a stream whose ring rises as the glass fills, with bubbles popping. */
const pour: Voice = function (context, out, at, params, random) {
	const length = params.length!;
	const source = context.createBufferSource();
	source.buffer = noise(context);
	const filter = context.createBiquadFilter();
	filter.type = "bandpass";
	filter.Q.value = params.q!;
	filter.frequency.setValueAtTime(params.startFreq!, at);
	filter.frequency.exponentialRampToValueAtTime(params.endFreq!, at + length);
	const gain = context.createGain();
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime(params.level!, at + 0.08);
	gain.gain.setValueAtTime(params.level!, at + length - 0.15);
	gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
	source.connect(filter).connect(gain).connect(out);
	source.start(at);
	source.stop(at + length + 0.05);
	for (let bubble = 0; bubble < params.bubbles!; bubble++) {
		const time = at + random() * length;
		const freq = vary(random, 1200 + 1600 * ((time - at) / length), 0.3);
		tone(context, out, time, { freq, to: freq * 1.6, level: 0.08, attack: 0.002, decay: 0.03 });
	}
};

const TAXI_PARAMS = {
	honks: { min: 1, max: 3, integer: true },
	horn: { min: 330, max: 520 },
	interval: { min: 1.15, max: 1.35 },
	honkLength: { min: 0.12, max: 0.4 },
	door: { min: 0, max: 1 },
} as const;
/** A taxi outside: a two-tone car horn, then maybe its door. */
const taxi: Voice = function (context, out, at, params, random) {
	let time = at;
	const filter = context.createBiquadFilter();
	filter.type = "lowpass";
	filter.frequency.value = 1800;
	filter.connect(out);
	for (let honk = 0; honk < params.honks!; honk++) {
		const length = honk === params.honks! - 1 ? params.honkLength! * 1.4 : params.honkLength!;
		for (const freq of [params.horn!, params.horn! * params.interval!]) {
			const gain = context.createGain();
			gain.gain.setValueAtTime(0.0001, time);
			gain.gain.exponentialRampToValueAtTime(0.18, time + 0.015);
			gain.gain.setValueAtTime(0.18, time + length);
			gain.gain.exponentialRampToValueAtTime(0.0001, time + length + 0.04);
			gain.connect(filter);
			const oscillator = context.createOscillator();
			oscillator.type = "sawtooth";
			oscillator.frequency.value = freq;
			oscillator.connect(gain);
			oscillator.start(time);
			oscillator.stop(time + length + 0.06);
		}
		time += length + vary(random, 0.09, 0.3);
	}
	if (params.door! > 0.4) {
		time += 0.35;
		tone(context, out, time, { freq: 70, to: 45, level: 0.9, attack: 0.003, decay: 0.25 });
		noiseHit(context, out, time, { level: 0.5, attack: 0.002, decay: 0.08, freq: 400, q: 0.8, type: "lowpass" });
		noiseHit(context, out, time + 0.09, { level: 0.25, attack: 0.001, decay: 0.02, freq: 2500, q: 2 });
	}
};

const PASS_OUT_PARAMS = {
	from: { min: 500, max: 1100 },
	to: { min: 80, max: 220 },
	fall: { min: 0.5, max: 1.4 },
	wobble: { min: 0, max: 12 },
	thud: { min: 40, max: 90 },
	glass: { min: 0, max: 1 },
} as const;
/** Someone passes out: a long falling wobble, then a body hitting the floor, maybe with a glass. */
const passOut: Voice = function (context, out, at, params, random) {
	const fall = params.fall!;
	const oscillator = tone(context, out, at, { freq: params.from!, to: params.to!, level: 0.28, attack: 0.04, decay: fall, type: "triangle" });
	if (params.wobble! > 0.5) {
		const lfo = context.createOscillator();
		lfo.frequency.value = params.wobble!;
		const depth = context.createGain();
		depth.gain.value = params.from! * 0.03;
		lfo.connect(depth).connect(oscillator.frequency);
		lfo.start(at);
		lfo.stop(at + fall + 0.1);
	}
	const thud = at + fall + 0.05;
	tone(context, out, thud, { freq: params.thud!, to: params.thud! * 0.6, level: 1, attack: 0.004, decay: 0.35 });
	noiseHit(context, out, thud, { level: 0.6, attack: 0.002, decay: 0.12, freq: 300, q: 0.7, type: "lowpass" });
	if (params.glass! > 0.5) {
		for (let shard = 0; shard < 8; shard++) {
			noiseHit(context, out, thud + 0.04 + random() * 0.35, { level: 0.25 * random(), attack: 0.0005, decay: 0.03, freq: vary(random, 5000, 0.3), q: 6 });
		}
	}
};

/** Bell partials: a struck bell's hum, prime, tierce, quint and nominal. */
const BELL_RATIOS = [0.5, 1, 1.19, 1.5, 2, 2.74, 3.76] as const;
function bellStrike(context: BaseAudioContext, out: AudioNode, at: number, pitch: number, ring: number, brightness: number, level: number): void {
	noiseHit(context, out, at, { level: level * 0.3, attack: 0.0005, decay: 0.01, freq: pitch * 3, q: 1 });
	BELL_RATIOS.forEach(function (ratio, index) {
		tone(context, out, at, { freq: pitch * ratio, level: level * (index > 3 ? brightness : 1) / (1 + index * 0.6), attack: 0.002, decay: ring * (index === 0 ? 1.4 : 1 / (1 + index * 0.3)) });
	});
}

const BELL_PARAMS = {
	pitch: { min: 500, max: 1300 },
	strikes: { min: 1, max: 4, integer: true },
	gap: { min: 0.12, max: 0.4 },
	ring: { min: 0.6, max: 2.5 },
	brightness: { min: 0.1, max: 1 },
} as const;
/** Last call: the bar's brass bell rung a few times. */
const bell: Voice = function (context, out, at, params) {
	for (let strike = 0; strike < params.strikes!; strike++) {
		bellStrike(context, out, at + strike * params.gap!, params.pitch!, params.ring!, params.brightness!, 0.35);
	}
};

const TURN_PARAMS = {
	pitch: { min: 900, max: 2400 },
	ring: { min: 0.3, max: 1.6 },
	brightness: { min: 0.1, max: 1 },
} as const;
/** The player's turn: one tap of a counter bell. */
const turn: Voice = function (context, out, at, params) {
	bellStrike(context, out, at, params.pitch!, params.ring!, params.brightness!, 0.3);
};

const CHEER_PARAMS = {
	claps: { min: 10, max: 60, integer: true },
	length: { min: 0.8, max: 2.2 },
	clapFreq: { min: 900, max: 2200 },
	whoops: { min: 0, max: 4, integer: true },
	knocks: { min: 0, max: 6, integer: true },
} as const;
/** A table cheering: handclaps, knuckles on the table and a couple of whistles. */
const cheer: Voice = function (context, out, at, params, random) {
	const length = params.length!;
	for (let clap = 0; clap < params.claps!; clap++) {
		const place = random();
		// Clapping swells in and fades out.
		const level = 0.5 * Math.sin(Math.PI * Math.min(1, place * 1.3)) * vary(random, 1, 0.4);
		noiseHit(context, out, at + place * length, { level, attack: 0.001, decay: vary(random, 0.025, 0.3), freq: vary(random, params.clapFreq!, 0.25), q: 1.4 });
	}
	for (let knock = 0; knock < params.knocks!; knock++) {
		tone(context, out, at + knock * 0.16, { freq: vary(random, 150, 0.1), to: 90, level: 0.5, attack: 0.002, decay: 0.09 });
	}
	for (let whoop = 0; whoop < params.whoops!; whoop++) {
		const time = at + random() * length * 0.6;
		const from = vary(random, 1500, 0.15);
		tone(context, out, time, { freq: from, to: from * 1.6, level: 0.1, attack: 0.03, decay: 0.3 });
	}
};

const FANFARE_PARAMS = {
	root: { min: 196, max: 330 },
	step: { min: 0.08, max: 0.2 },
	hold: { min: 0.6, max: 1.6 },
	brass: { min: 1200, max: 4000 },
	claps: { min: 0, max: 60, integer: true },
} as const;
/** A win: a short rising brass arpeggio to a held chord, with the table clapping. */
const fanfare: Voice = function (context, out, at, params, random) {
	const filter = context.createBiquadFilter();
	filter.type = "lowpass";
	filter.frequency.setValueAtTime(params.brass! * 0.4, at);
	filter.frequency.linearRampToValueAtTime(params.brass!, at + 0.2);
	filter.connect(out);
	const notes = [1, 1.26, 1.5, 2];
	notes.forEach(function (ratio, index) {
		const start = at + index * params.step!;
		const end = at + notes.length * params.step! + params.hold!;
		for (const detune of [-6, 6]) {
			const gain = context.createGain();
			gain.gain.setValueAtTime(0.0001, start);
			gain.gain.exponentialRampToValueAtTime(0.07, start + 0.03);
			gain.gain.setValueAtTime(0.07, end - 0.3);
			gain.gain.exponentialRampToValueAtTime(0.0001, end);
			gain.connect(filter);
			const oscillator = context.createOscillator();
			oscillator.type = "sawtooth";
			oscillator.frequency.value = params.root! * ratio;
			oscillator.detune.value = detune;
			oscillator.connect(gain);
			oscillator.start(start);
			oscillator.stop(end + 0.05);
		}
	});
	cheer(context, out, at + 0.3, { claps: params.claps!, length: params.hold! + 0.8, clapFreq: 1500, whoops: 2, knocks: 0 }, random);
};

const TICK_PARAMS = {
	knock: { min: 120, max: 400 },
	decay: { min: 0.04, max: 0.2 },
	click: { min: 0, max: 1 },
	clickFreq: { min: 800, max: 4000 },
} as const;
/** A countdown second: a knuckle knock on the table. */
const tick: Voice = function (context, out, at, params) {
	tone(context, out, at, { freq: params.knock!, to: params.knock! * 0.7, level: 0.8, attack: 0.002, decay: params.decay! });
	noiseHit(context, out, at, { level: 0.5 * params.click!, attack: 0.001, decay: 0.015, freq: params.clickFreq!, q: 1.5 });
};

const START_PARAMS = {
	pitch: { min: 600, max: 1400 },
	ring: { min: 0.4, max: 1.8 },
	brightness: { min: 0.1, max: 1 },
	second: { min: 1, max: 1.6 },
	gap: { min: 0, max: 0.2 },
	knocks: { min: 0, max: 3, integer: true },
} as const;
/** The game starts: knuckles on the table and a bright double bell. */
const start: Voice = function (context, out, at, params, random) {
	for (let knock = 0; knock < params.knocks!; knock++) {
		tick(context, out, at + knock * 0.09, { knock: vary(random, 220, 0.1), decay: 0.08, click: 0.5, clickFreq: 2000 }, random);
	}
	const time = at + params.knocks! * 0.09;
	bellStrike(context, out, time, params.pitch!, params.ring!, params.brightness!, 0.3);
	bellStrike(context, out, time + params.gap!, params.pitch! * params.second!, params.ring!, params.brightness!, 0.3);
};

/** Every synthesized sound: its parameter ranges and how it is drawn. */
export const SYNTHS = {
	rattle: { params: RATTLE_PARAMS, voice: rattle },
	land: { params: LAND_PARAMS, voice: land },
	clink: { params: CLINK_PARAMS, voice: clink },
	pour: { params: POUR_PARAMS, voice: pour },
	taxi: { params: TAXI_PARAMS, voice: taxi },
	passOut: { params: PASS_OUT_PARAMS, voice: passOut },
	bell: { params: BELL_PARAMS, voice: bell },
	cheer: { params: CHEER_PARAMS, voice: cheer },
	fanfare: { params: FANFARE_PARAMS, voice: fanfare },
	turn: { params: TURN_PARAMS, voice: turn },
	tick: { params: TICK_PARAMS, voice: tick },
	start: { params: START_PARAMS, voice: start },
} as const satisfies Record<string, SynthSpec>;
export type SynthName = keyof typeof SYNTHS;
