/** The front page's Finnish copy. Each game brings its own name and introduction. */
export const FI = {
	landing: {
		createRoom: "Kokoa porukka",
		creatingRoom: "Katetaan pöytää…",
		resumeRoom: "Palaa edelliseen pöytään",
		openRooms: "Avoimet pöydät",
		hostRoom: (name: string): string => `Isäntänä ${name}`,
		roomPlayers: (count: number): string => `${count} pelaajaa`,
		roomPlaying: "ilta käynnissä",
		roomLobby: "odottaa porukkaa",
		joinLabel: "Millä nimellä tilaat?",
		namePlaceholder: "Nimesi",
		join: "Liity seuraan",
		accountNote: "Ei tilejä. Nimi ja kutsulinkki riittävät.",
		privacyNote: "Pöydät näkyvät oletuksena avoimien pöytien listalla. Isäntä voi tehdä pöydästä yksityisen.",
		rules: "Miten pelataan?",
		searchingRoom: "Etsitään pöytää…",
		back: "Takaisin",
	},
	error: {
		createRoom: "Pöydän luominen epäonnistui.",
		connection: "Yhteysvirhe. Yritä uudelleen.",
		roomMissing: "Pöytää ei löytynyt. Tarkista kutsulinkki.",
	},
} as const;
