/** Takahuone's own Finnish copy. Each game supplies its card and invite page. */
export const FI = {
	brand: { name: "Takahuone" },
	landing: {
		eyebrow: "KAVEREIDEN PELIPÖYTÄ",
		lede: "Ovi on auki. Valitse peli, kata pöytä ja kutsu kaverit mukaan.",
		navigation: "Etusivun osiot",
		gamesLink: "Pelit",
		github: "GitHub",
		chooseGame: "Valitse peli",
		createRoom: "Kokoa porukka",
		creatingRoom: "Katetaan pöytää…",
		resumeRoom: "Palaa edelliseen pöytään",
		openRooms: "Avoimet pöydät",
		noRooms: "Vielä ei ole avoimia pöytiä. Kokoa oma porukka.",
		hostRoom: (name: string): string => `Isäntänä ${name}`,
		gamePlayers: (min: number, max: number): string => `${min}–${max} pelaajaa`,
		roomPlayers: (count: number): string => count === 1 ? "1 pelaaja" : `${count} pelaajaa`,
		roomPlaying: "peli käynnissä",
		roomLobby: "odottaa porukkaa",
		nameLabel: "Millä nimellä pelaat?",
		namePlaceholder: "Nimesi",
		privacyNote: "Pöytä näkyy oletuksena avoimissa pöydissä. Voit tehdä siitä yksityisen aulassa.",
		searchingRoom: "Etsitään pöytää…",
		back: "Takaisin",
		footer: "Kavereille, ilman käyttäjätilejä."
	},
	error: {
		createRoom: "Pöydän luominen epäonnistui.",
		connection: "Yhteysvirhe. Yritä uudelleen.",
		roomMissing: "Pöytää ei löytynyt. Tarkista kutsulinkki.",
		gameUnavailable: "Peliä ei voitu avata."
	}
} as const;
