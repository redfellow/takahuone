import type { ReactElement } from "react";
import type { PlayerProfile } from "@takahuone/kit/protocol";
import { coasterUrl, InternalLink } from "@takahuone/kit/web";
import { portraitUrl } from "./portraits";
import { FI } from "./strings.fi";

/** The way to the profile, with the signed-in player's own character. From a lobby it carries the table along, so that the profile can lead back there. */
export function ProfileLink({ profile, roomId, named = false, className = "" }: { profile: PlayerProfile | null; roomId?: string; named?: boolean; className?: string }): ReactElement {
	const look = profile?.look;
	const image = look === "custom" ? profile?.coasterId && coasterUrl(profile.coasterId) : look && portraitUrl(look);
	const name = named ? profile?.name : undefined;
	return <InternalLink className={`profile-link ${className}`} href={roomId ? `/profiili?poyta=${encodeURIComponent(roomId)}` : "/profiili"} aria-label={name ? `${FI.profile.title}: ${name}` : undefined}>
		{image && <img className="profile-link__image" src={image} width={26} height={26} alt="" />}
		{name || FI.profile.title}
	</InternalLink>;
}
