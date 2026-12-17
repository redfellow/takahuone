import type { ReactElement } from "react";
import { asset } from "./assets";
import { FI } from "./strings.fi";

/** The gear that adds `steps` to each roll: a beanie for the first and snowshoes for the second. */
export function GearIcons({ steps }: { steps: number }): ReactElement {
	return <span className="gear" role="img" aria-label={FI.table.gear(steps)} title={FI.table.gear(steps)}>
		<img src={asset("art/pipa.webp")} alt="" />{steps > 1 && <img src={asset("art/lumikengat.webp")} alt="" />}
	</span>;
}
