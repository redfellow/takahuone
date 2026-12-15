import { asset } from "./assets";
import { playNormalizedAudio, soundVolume } from "./audio";
import { VOLUME_PREFERENCE } from "./SoundVolume";

function clip(file: string): string { return asset(`audio/${file}.mp3`); }

export const SOUNDS = {
	send: [clip("card-send-01"), clip("card-send-02")],
	pass: [clip("card-pass-01")],
	believe: [clip("believe-01")],
	disbelieve: [clip("disbelieve-01")],
	reveal: [clip("challenge-resolve-fast-01"), clip("challenge-resolve-fast-02")],
	penalty: [clip("penalty-transfer-01"), clip("penalty-transfer-02")],
	win: [clip("game-win-01"), clip("game-win-02")],
	loss: [clip("game-loss-light-01")],
	click: clip("ui-click-01"),
	countdown: clip("countdown-01"),
	response: clip("claim-intro-01")
} as const;

const defaultVolume = 1;
// The table may announce its first response in a child effect before the shared room applies its audio settings.
const savedVolume = Number.parseFloat(localStorage.getItem(VOLUME_PREFERENCE) ?? "");
let volume = Number.isFinite(savedVolume) ? savedVolume : defaultVolume;
let enabled = localStorage.getItem("roachlike:sound") !== "false";

export function soundIsOn(): boolean { return enabled && volume > 0; }

export function playSound(source: string, base: number): void {
	if (!soundIsOn()) { return; }
	void playNormalizedAudio(source, soundVolume(base, volume * 100)).catch(function () { /* Browser audio may be unavailable until the player interacts. */ });
}

export const roomSound = {
	defaultVolume,
	countdownOnShow: true,
	setVolume(next: number): void { volume = next; },
	setEnabled(next: boolean): void { enabled = next; },
	countdown(reduced: boolean): void { if (!reduced) { playSound(SOUNDS.countdown, 0.5); } }
};
