/** Table sounds on the Web Audio API: synthesized or recorded takes, occasional distant bar sounds that duck and muffle, and phone vibration. */
import { asset } from "../assets";
import { SYNTHS, type Params, type SynthName } from "./synth";
import soundConfig from "./sound-config.json";

/** The recorded takes of each effect in `public/audio/`, as listed in docs/sound-brief.md. The other effects are synthesized. */
export const SOUNDS = {
	pour: ["pour-1", "pour-2"],
	taxi: ["taxi-1"],
	passOut: ["pass-out-1", "pass-out-2"],
	cheer: ["cheer-1"],
	turn: ["turn-1", "turn-2"],
} as const satisfies Partial<Record<SynthName, readonly string[]>>;
export type SoundName = SynthName;
/** How each sound is made: synthesized from its kept parameters, or played from its recorded takes. Chosen on the dev soundboard. */
export interface SoundChoice { source: "synth" | "file"; params: Params }
export const SOUND_CONFIG: Readonly<Record<SoundName, SoundChoice>> = soundConfig as Record<SoundName, SoundChoice>;
/** The recorded takes of a sound, if it has any. */
export function soundFiles(sound: SoundName): readonly string[] { return (SOUNDS as Partial<Record<SoundName, readonly string[]>>)[sound] ?? []; }
/** The distant bar sounds heard now and then between moments: glasses, a can, a pour. No voices. */
export const BAR_SOUNDS = {
	clink: ["bar-clink-1", "bar-clink-2", "bar-clink-3"],
	can: ["bar-can-1", "bar-can-2"],
	pour: ["bar-pour-1", "bar-pour-2"],
} as const satisfies Record<string, readonly string[]>;
export type BarSound = keyof typeof BAR_SOUNDS;
/** How long the room stays quiet before the next bar sound: 30–80 s. */
export function barDelay(random: () => number): number { return 30_000 + random() * 50_000; }
/** Picks the next bar sound's kind, never the kind heard last, then one of its takes. */
export function pickBarSound(lastKind: BarSound | undefined, random: () => number): { kind: BarSound; take: string } {
	const kinds = (Object.keys(BAR_SOUNDS) as BarSound[]).filter(kind => kind !== lastKind);
	const kind = kinds[Math.min(kinds.length - 1, Math.floor(random() * kinds.length))]!;
	return { kind, take: pickTake(BAR_SOUNDS[kind], undefined, random) };
}
/** The window event each scheduled effect sound dispatches, with `{ sound, delay }` as its detail. */
export const SOUND_EVENT = "viela:sound";

/** Picks a take, avoiding the one played last when there is a choice. */
export function pickTake(takes: readonly string[], last: string | undefined, random: () => number): string {
	const choices = takes.length > 1 ? takes.filter(take => take !== last) : takes;
	return choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))]!;
}
/** The peak every recorded effect take is played at, so takes from different sources match. */
export const EFFECT_PEAK = 0.92;
/** The gain that brings a take with `peak` to `EFFECT_PEAK`, raising a quiet take at most fourfold. */
export function normalizationGain(peak: number): number {
	if (!Number.isFinite(peak) || peak <= 0) { return 1; }
	return Math.min(4, EFFECT_PEAK / peak);
}
const peaks = new WeakMap<AudioBuffer, number>();
/** The largest sample in any channel of a decoded take, measured once. */
export function peakLevel(buffer: AudioBuffer): number {
	let peak = peaks.get(buffer);
	if (peak === undefined) {
		peak = 0;
		for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
			for (const sample of buffer.getChannelData(channel)) { peak = Math.max(peak, Math.abs(sample)); }
		}
		peaks.set(buffer, peak);
	}
	return peak;
}
/** The taxi plays at half the effects' level: it is heard after most turns and must not grate. */
export const TAXI_GAIN = 0.5;
/** A playback rate within ±3 %, so repeats never sound identical. */
export function detuneRate(random: () => number): number { return 1 + (random() * 2 - 1) * 0.03; }
/** The ambience's low-pass cutoff for a tipsiness from 0 (clear) to 1 (muffled). */
export function muffleCutoff(tipsy: number): number { return Math.round(16000 * Math.pow(900 / 16000, Math.max(0, Math.min(1, tipsy)))); }

class TableAudio {
	private context: AudioContext | null = null;
	private master: GainNode | null = null;
	private ambienceGain: GainNode | null = null;
	private filter: BiquadFilterNode | null = null;
	private ambienceSource: AudioBufferSourceNode | null = null;
	private barTimer: number | null = null;
	private lastBar: BarSound | undefined;
	private readonly buffers = new Map<string, Promise<AudioBuffer | null>>();
	private readonly lastTake = new Map<string, string>();
	private unlocked = false;
	private enabled = true;
	private volume = 0.6;
	private ambienceWanted = false;

	constructor() {
		if (typeof window === "undefined") { return; }
		const unlock = (): void => this.unlock();
		window.addEventListener("pointerdown", unlock, { capture: true });
		window.addEventListener("keydown", unlock, { capture: true });
		// Audio may load after the gesture that a browser requires before sound.
		if (navigator.userActivation?.hasBeenActive) { this.unlocked = true; }
	}

	/** Sound starts only after the person has clicked, tapped or pressed a key in this visit. */
	private unlock(): void {
		if (this.unlocked) { return; }
		this.unlocked = true;
		const context = this.ensureContext();
		if (context?.state === "suspended") { void context.resume().catch(() => undefined); }
		this.syncAmbience();
	}

	private ensureContext(): AudioContext | null {
		if (this.context || !this.unlocked || typeof AudioContext === "undefined") { return this.context; }
		try {
			const context = new AudioContext();
			const master = context.createGain();
			master.gain.value = this.enabled ? this.volume : 0;
			master.connect(context.destination);
			const filter = context.createBiquadFilter();
			filter.type = "lowpass";
			filter.frequency.value = muffleCutoff(0);
			filter.connect(master);
			const ambienceGain = context.createGain();
			ambienceGain.gain.value = 0.55;
			ambienceGain.connect(filter);
			Object.assign(this, { context, master, filter, ambienceGain });
		}
		catch {
			// A browser that refuses audio leaves the table silent; nothing for the player to see.
			this.context = null;
		}
		return this.context;
	}

	private load(name: string): Promise<AudioBuffer | null> {
		const context = this.context;
		if (!context) { return Promise.resolve(null); }
		let buffer = this.buffers.get(name);
		if (!buffer) {
			buffer = fetch(asset(`audio/${name}.mp3`))
				.then(response => response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status))))
				.then(data => context.decodeAudioData(data))
				.catch(() => null);
			this.buffers.set(name, buffer);
		}
		return buffer;
	}

	setEnabled(enabled: boolean): void {
		this.enabled = enabled;
		this.master?.gain.setTargetAtTime(enabled ? this.volume : 0, this.context!.currentTime, 0.02);
		this.syncAmbience();
	}
	setVolume(volume: number): void {
		this.volume = Math.max(0, Math.min(1, volume));
		if (this.enabled) { this.master?.gain.setTargetAtTime(this.volume, this.context!.currentTime, 0.02); }
		this.syncAmbience();
	}
	isOn(): boolean { return this.enabled && this.volume > 0; }

	previewVolume(volume: number): void {
		this.setVolume(volume);
		this.unlock();
		const context = this.ensureContext();
		if (context?.state === "suspended") { void context.resume().catch(() => undefined); }
		this.play("land");
	}

	/** Plays one take of `sound` after `delay` ms, slightly detuned. */
	play(sound: SoundName, delay = 0, gain = 1): void {
		if (!this.isOn()) { return; }
		// Announced on the window so the browser tests can follow which sounds a moment schedules.
		window.dispatchEvent(new CustomEvent(SOUND_EVENT, { detail: { sound, delay } }));
		const context = this.ensureContext();
		if (!context || !this.master) { return; }
		const startAt = context.currentTime + delay / 1000;
		const choice = SOUND_CONFIG[sound];
		const takes = soundFiles(sound);
		if (choice.source === "synth" || !takes.length) {
			const level = context.createGain();
			level.gain.value = gain;
			level.connect(this.master);
			SYNTHS[sound].voice(context, level, Math.max(startAt, context.currentTime), choice.params, Math.random);
			return;
		}
		const take = pickTake(takes, this.lastTake.get(sound), Math.random);
		this.lastTake.set(sound, take);
		void this.load(take).then(buffer => this.start(context, buffer, startAt, gain));
	}
	private start(context: AudioContext, buffer: AudioBuffer | null, startAt: number, gain: number): void {
		if (!buffer || !this.master || !this.isOn()) { return; }
		const source = context.createBufferSource();
		source.buffer = buffer;
		source.playbackRate.value = detuneRate(Math.random);
		const level = context.createGain();
		level.gain.value = gain * normalizationGain(peakLevel(buffer));
		source.connect(level).connect(this.master);
		source.start(Math.max(startAt, context.currentTime));
	}

	/** Allows a distant bar sound now and then while the table is open. */
	setAmbience(wanted: boolean): void {
		this.ambienceWanted = wanted;
		this.syncAmbience();
	}
	private syncAmbience(): void {
		if (!this.ambienceWanted || !this.isOn() || !this.unlocked) {
			if (this.barTimer !== null) { window.clearTimeout(this.barTimer); }
			this.barTimer = null;
			this.ambienceSource?.stop();
			this.ambienceSource = null;
			return;
		}
		if (this.barTimer !== null) { return; }
		const context = this.ensureContext();
		if (!context || !this.ambienceGain) { return; }
		const next = pickBarSound(this.lastBar, Math.random);
		const timer = window.setTimeout(() => void this.playBar(context, timer, next.kind, next.take), barDelay(Math.random));
		this.barTimer = timer;
		// Loaded ahead, so the sound starts on time; a take that is missing is skipped.
		void this.load(next.take);
	}
	private async playBar(context: AudioContext, timer: number, kind: BarSound, take: string): Promise<void> {
		const buffer = await this.load(take);
		if (this.barTimer !== timer) { return; }
		this.barTimer = null;
		this.lastBar = kind;
		if (buffer && this.ambienceGain && context.state === "running" && !document.hidden) {
			const source = context.createBufferSource();
			source.buffer = buffer;
			source.playbackRate.value = detuneRate(Math.random);
			source.connect(this.ambienceGain);
			source.onended = () => this.finishBar(source);
			source.start();
			this.ambienceSource = source;
		}
		this.syncAmbience();
	}

	private finishBar(source: AudioBufferSourceNode): void {
		source.disconnect();
		if (this.ambienceSource === source) { this.ambienceSource = null; }
	}

	/** Lowers the ambience under an outcome moment for `ms`. */
	duck(ms: number): void {
		const gain = this.ambienceGain?.gain;
		if (!gain || !this.context) { return; }
		const now = this.context.currentTime;
		gain.cancelScheduledValues(now);
		gain.setTargetAtTime(0.18, now, 0.08);
		gain.setTargetAtTime(0.55, now + ms / 1000, 0.3);
	}

	/** Muffles the ambience as the active player gets tipsier. */
	muffle(tipsy: number): void {
		if (!this.filter || !this.context) { return; }
		this.filter.frequency.setTargetAtTime(muffleCutoff(tipsy), this.context.currentTime, 0.25);
	}

	/** Vibrates a supporting phone, only while sound is on. */
	vibrate(pattern: number | number[]): void {
		if (!this.isOn() || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") { return; }
		navigator.vibrate(pattern);
	}
}

/** The page's one audio engine; settings come from the session. */
export const tableAudio = new TableAudio();

export function previewVolume(volume: number): void {
	if (volume <= 0 || localStorage.getItem("viela:sound") === "false") { return; }
	tableAudio.previewVolume(volume);
}
/** Vibration patterns: a short buzz when the dice land, a long stagger when passing out. */
export const VIBRATE_LAND = 35;
export const VIBRATE_PASS_OUT = [90, 60, 90, 60, 260];
