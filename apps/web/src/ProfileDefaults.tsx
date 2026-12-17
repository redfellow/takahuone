import { useEffect, useRef, useState, type FormEvent, type ReactElement } from "react";
import { COASTER_UPLOAD, type PlayerProfile } from "@takahuone/kit/protocol";
import { coasterUrl } from "@takahuone/kit/web";
import { GAMES } from "./games";
import { accountRequest } from "./profile-api";
import { FI } from "./strings.fi";

const COPY = FI.profile;

async function imageData(file: File): Promise<string> {
	return new Promise(function (resolve, reject) {
		const reader = new FileReader();
		reader.onload = function () { resolve(String(reader.result).split(",")[1] ?? ""); };
		reader.onerror = function () { reject(new Error(COPY.imageInvalid)); };
		reader.readAsDataURL(file);
	});
}

interface Props {
	profile: PlayerProfile;
	busy: boolean;
	update: (profile: PlayerProfile) => void;
	report: (message: string) => void;
	perform: (action: () => Promise<void>) => Promise<void>;
}
export function ProfileDefaults({ profile, busy, update, report, perform }: Props): ReactElement {
	const [name, setName] = useState(profile.name);
	const [looks, setLooks] = useState(profile.looks);
	const [file, setFile] = useState<File | null>(null);
	const [preview, setPreview] = useState("");
	const input = useRef<HTMLInputElement>(null);
	useEffect(function () {
		if (!file) { setPreview(""); return; }
		const url = URL.createObjectURL(file);
		setPreview(url);
		return function () { URL.revokeObjectURL(url); };
	}, [file]);
	const image = preview || (profile.coasterId ? coasterUrl(profile.coasterId) : "");

	function save(event: FormEvent): void {
		event.preventDefault();
		async function submit(): Promise<void> {
			const next = await accountRequest<{ profile: PlayerProfile }>("/profile", "PUT", { name: name.trim(), looks });
			update(next.profile);
			setName(next.profile.name);
			report(COPY.saved);
		}
		void perform(submit);
	}

	function clearSelectedFile(): void {
		setFile(null);
		if (input.current) { input.current.value = ""; }
	}

	async function upload(): Promise<void> {
		if (!file || file.size >= COASTER_UPLOAD.byteLimit || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) { throw new Error(COPY.imageInvalid); }
		const next = await accountRequest<{ profile: PlayerProfile }>("/coaster", "PUT", { image: await imageData(file) });
		update(next.profile);
		clearSelectedFile();
		report(COPY.imageSaved);
	}
	async function remove(): Promise<void> {
		const next = await accountRequest<{ profile: PlayerProfile }>("/coaster", "DELETE");
		update(next.profile);
		clearSelectedFile();
		report(COPY.imageRemoved);
	}

	return <>
		<section className="front__panel profile__panel" aria-labelledby="profile-defaults">
			<h2 id="profile-defaults">{COPY.defaults}</h2>
			<form className="profile__form" onSubmit={save}>
				<label>{COPY.defaultName}<input autoComplete="nickname" value={name} onChange={event => setName(event.target.value)} disabled={busy} /></label>
				{GAMES.map(function ({ id, card, profileLooks }) {
					const selected = looks[id] ?? "";
					const choices = profileLooks ?? [];
					const shown = selected === "custom" && profile.coasterId ? coasterUrl(profile.coasterId) : choices.find(look => look.id === selected)?.image;
					return <div key={id} className="profile__look">
						<label>{card.name}
							<select value={selected} onChange={function (event) {
								const value = event.target.value;
								const next = { ...looks };
								if (value) { next[id] = value; }
								else { delete next[id]; }
								setLooks(next);
							}} disabled={busy}>
								<option value="">{COPY.automatic}</option>
								<option value="custom" disabled={!profile.coasterId}>{COPY.custom}</option>
								{choices.map((look, index) => <option key={look.id} value={look.id}>{COPY.builtIn(index + 1)}</option>)}
							</select>
						</label>
						{shown && <img className="profile__portrait" src={shown} width={48} height={48} alt="" />}
					</div>;
				})}
				<button className="front__button" disabled={busy}>{COPY.save}</button>
			</form>
		</section>
		<section className="front__panel profile__panel" aria-labelledby="profile-coaster">
			<h2 id="profile-coaster">{COPY.custom}</h2><p>{COPY.coasterHelp}</p>
			{image && <img className="profile__coaster" src={image} alt={COPY.coasterPreview} width={128} height={128} />}
			<label className="profile__file"><span>{COPY.chooseImage}</span><input ref={input} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
				onChange={event => setFile(event.target.files?.[0] ?? null)} /></label>
			{file && <p>{file.name}</p>}
			<div className="profile__actions">
				{file && <button className="front__button" disabled={busy} onClick={() => void perform(upload)}>{COPY.upload}</button>}
				{file && <button className="profile__quiet" disabled={busy} onClick={clearSelectedFile}>{COPY.cancel}</button>}
				{profile.coasterId && !file && <button className="profile__quiet" disabled={busy} onClick={() => void perform(remove)}>{COPY.removeImage}</button>}
			</div>
		</section>
	</>;
}
