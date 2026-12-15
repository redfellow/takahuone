import type { ReactElement } from "react";
import type { SoundSettingsProps } from "@takahuone/kit/web";
import { FI } from "./strings.fi";

export const VOLUME_PREFERENCE = "roachlike:volume";

export function SoundVolume({ volume, setVolume }: Pick<SoundSettingsProps, "volume" | "setVolume">): ReactElement {
	const level = Math.round(volume * 100);
	return <label className="sound-volume"><span>{FI.session.soundLabel}</span><input type="range" min="0" max="100" step="5" value={level} onChange={event => setVolume(Number(event.target.value) / 100)} aria-label={FI.session.soundLabel} /><output>{level}%</output></label>;
}
