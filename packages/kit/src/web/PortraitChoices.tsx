import type { ReactElement, ReactNode } from "react";

interface PortraitChoice<Value> {
	value: Value;
	label: string;
	art: ReactNode;
	disabled?: boolean;
}

export function PortraitChoices<Value extends string | number>({ choices, selected, disabled, onSelect, className, buttonClass }: {
	choices: readonly PortraitChoice<Value>[];
	selected: NoInfer<Value> | undefined;
	disabled: boolean;
	onSelect: (value: NoInfer<Value>) => void;
	className: string;
	buttonClass: string;
}): ReactElement {
	return <div className={className}>{choices.map(function ({ value, label, art, disabled: unavailable }) {
		const pressed = value === selected;
		return <button key={value} type="button" className={buttonClass} aria-label={label} aria-pressed={pressed}
			disabled={disabled || unavailable} onClick={function () { if (!pressed) { onSelect(value); } }}>{art}</button>;
	})}</div>;
}
