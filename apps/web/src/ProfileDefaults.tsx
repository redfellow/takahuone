import { useEffect, useRef, useState, type FormEvent, type ReactElement } from "react";
import { COASTER_UPLOAD, SHARED_PORTRAITS, type PlayerProfile, type ProfileLookChoice } from "@takahuone/kit/protocol";
import { coasterUrl, PortraitChoices } from "@takahuone/kit/web";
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
	const [look, setLook] = useState(profile.look);
	const [file, setFile] = useState<File | null>(null);
	const [preview, setPreview] = useState("");
	const input = useRef<HTMLInputElement>(null);
	useEffect(function () {
		if (!file) { setPreview(""); return; }
		const url = URL.createObjectURL(file);
		setPreview(url);
		return function () { URL.revokeObjectURL(url); };
	}, [file]);
	const customImage = profile.coasterId ? coasterUrl(profile.coasterId) : "";
	const image = preview || customImage;
	const portraits = SHARED_PORTRAITS.map(function (id, index) {
		return { value: id, label: COPY.builtIn(index + 1), art: <img className="profile__portrait" src={`/games/viela/coasters/heads/${id}.jpg`} width={48} height={48} alt="" /> };
	});
	const choices = [
		{ value: "" as const, label: COPY.automatic, art: <span className="profile__automatic">(?)</span> },
		...(customImage ? [{ value: "custom" as const, label: COPY.custom, art: <img className="profile__portrait" src={customImage} width={48} height={48} alt="" /> }] : []),
		...portraits
	];

	function save(event: FormEvent): void {
		event.preventDefault();
		async function submit(): Promise<void> {
			const next = await accountRequest<{ profile: PlayerProfile }>("/profile", "PUT", { name: name.trim(), look });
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
				<fieldset className="profile__looks">
					<legend>{COPY.defaultLook}</legend>
					<PortraitChoices<ProfileLookChoice> className="profile__portraits" buttonClass="profile__portrait-choice"
						choices={choices} selected={look} disabled={busy} onSelect={setLook} />
				</fieldset>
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
