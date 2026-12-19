/** The player-facing Finnish copy of Snägäri. Revise freely; logic only references keys. */
import type { ComputerLevel } from "../rules/computer";
import type { FoodId, Gull } from "../rules/cards";

function points(count: number): string { return count === 1 ? "1 haukku" : `${count} haukkua`; }
/** The object of a sentence, as in "saa 2 haukkua". */
function pointsGiven(count: number): string { return count === 1 ? "1 haukun" : points(count); }
const foods: Readonly<Record<FoodId, string>> = {
	ranskalaiset: "Ranskalaiset", nakki: "Nakit", makkaraperunat: "Makkaraperunat",
	grillimakkara: "Grillimakkara", lihapiirakka: "Lihapiirakka", hotdog: "Hotdog",
	hampurilainen: "Hampurilainen", kebab: "Kebab", nugetit: "Nugetit",
	mustamakkara: "Mustamakkara", vety: "Vety", porilainen: "Porilainen"
};
function portion(food: FoodId, count: number): string { return `${count} × ${foods[food]}`; }

export const FI = {
	brand: { first: "Snä", second: "gäri", label: "Snägäri", documentTitle: "Snägäri" },
	picker: { name: "Snägäri", title: ["Snä", "gäri"], description: "Myy yöruokaa, jota keittiössä ei ehkä ole." },
	join: {
		eyebrow: "Yövuoro Tampereen parhaalla grillillä",
		heading: "Jono kasvaa. Ruoka ei.",
		lede: "Näet, mitä muilla on keittiössä, mutta et omaa korttiasi. Ota tilauksia, pidä pokka ja soita kelloa, kun joku myy makkaraa, jota ei ole. Pomo haukkuu sen, joka oli väärässä.",
		label: "Millä nimellä teet yövuoron?", placeholder: "Nimi", button: "Astu luukulle",
		accountNote: "Et tarvitse tiliä etkä salasanaa. Pelkkä nimi riittää.",
		rules: "Miten pelataan?", credit: "Lokit ovat fiktiivisiä. Nälkä ei."
	},
	lobby: {
		heading: "Takahuone", lede: "Rasva lämpenee ja pomo tupakoi. Luukku aukeaa, kun kaikki ovat valmiina.", countdown: "Luukku aukeaa…",
		pickCharacter: "Kuka sinä olet?", characterChoice: (number: number): string => `Hahmo ${number}`,
		addComputer: "Lisää tietokonemyyjä", factsTitle: "Illan eväät",
		facts: ["28 tilausta ja 3 lokkia", "Neljä ruokaa, jotka arvotaan joka peliin", "Peli päättyy, kun joku on saanut 7 haukkua", "Vähiten haukkuja saanut voittaa"],
		computers: "Tietokonemyyjät",
		levels: {
			easy: { name: "Leppoisa", copy: "Arvioi silmämääräisesti ja erehtyy välillä." },
			hard: { name: "Kova", copy: "Laskee kortit ja päättelee muiden valinnoista." }
		} satisfies Record<ComputerLevel, { name: string; copy: string }>,
		players: "Parhaimmillaan 3–5 myyjällä. Kaksin pelatessa keittiössä on yksi avoin kortti lisää."
	},
	quickRules: [
		"Jokaisella on yksi kortti keittiössä. Näet muiden kortit, mutta et omaasi. Yhdessä ne ovat koko varasto.",
		"Vuorollasi ota seuraava tilaus ja valitse sen kahdesta ruoasta toinen, tai soita kelloa.",
		"Kello tarkoittaa: jotain ruokaa on myyty enemmän kuin sitä on.",
		"Jos olit oikeassa, pomo haukkuu edellisen myyjän. Jos et, hän haukkuu sinut.",
		"Haukut kovenevat joka kierroksella. Kun joku on saanut niitä seitsemän, vähiten saanut voittaa."
	],
	rules: {
		title: "Näin yövuoro sujuu",
		steps: [
			"Kierroksen alussa jokainen saa keittiöön yhden kortin, jonka muut näkevät mutta hän itse ei. Kortin molempien puolten annokset ovat varastossa. Kaksin pelatessa pöydälle tulee lisäksi yksi avoin kortti.",
			"Vuorollasi joko otat seuraavan tilauksen tai soitat kelloa. Tilauskortissa on kaksi ruokaa: myy toinen niistä. Toista ei lasketa.",
			"Kun soitat kelloa, väität, että ainakin yhtä ruokaa on myyty enemmän kuin keittiössä on. Jokainen ruoka lasketaan erikseen, ja tasan riittää.",
			"Jos jotain puuttuu, edellinen myyjä saa haukut. Jos kaikki riittää, soittaja saa ne. Ensimmäiset haukut ovat yhden arvoiset, seuraavat kahden ja niin edelleen.",
			"Jos nostat lokin, se kääntää yhden aiemman tilauksen toisin päin: asiakas haluaakin kortin toista ruokaa. Saman tilauksen voi kääntää vain kerran. Jos käännettävää ei ole, lokki vain katselee.",
			"Lokki voi olla myös jonkun korttina keittiössä. Silloin siinä ei ole ruokaa, mutta se voi syödä tilauksia.",
			"Vuoroaan odottaessa voit veikata salaa, onko myyty liikaa. Veikkaus ei vaikuta pisteisiin, mutta paras veikkaaja mainitaan lopussa.",
			"Haukkujen jälkeen jaetaan uusi kierros, jonka aloittaa haukutusta seuraava. Peli päättyy, kun joku on saanut vähintään 7 haukkua. Vähiten saanut voittaa, ja tasapelin ratkaisee se, kumpaa haukuttiin harvemmin."
		],
		gulls: "Lokit keittiössä"
	},
	gulls: {
		triple: { name: "Ahne lokki", effect: (_food: string): string => "Syö kaikki kolmen annoksen tilaukset" },
		picky: { name: "Nirso lokki", effect: (food: string): string => `Syö kaikki tilaukset: ${food}` },
		sleepy: { name: "Uninen lokki", effect: (_food: string): string => "Nukkuu, ei tee mitään" }
	} satisfies Record<Gull, { name: string; effect: (food: string) => string }>,
	pickyDish: "illan kolmas ruoka",
	foods,
	portion,
	table: {
		round: (number: number): string => `Kierros ${number}`,
		next: (count: number): string => `Seuraavat haukut: ${count}`,
		left: (count: number): string => count === 1 ? "1 tilaus jonossa" : `${count} tilausta jonossa`,
		kitchen: "Keittiö", kitchenHint: "Näet muiden kortit. He näkevät sinun.",
		own: "Sinun korttisi", ownHint: "Muut näkevät sen", hidden: "Piilossa", open: "Avoin kortti",
		board: "Tilattu ja nähty", ordered: "tilattu", seen: "näet", over: (count: number): string => count === 1 ? "1 yli, ehkä" : `${count} yli!`,
		dish: (food: string, ordered: number, seen: number, own: boolean): string => `${food}: tilattu ${ordered}, keittiössä näkyy ${seen}${own ? " ja lisäksi oma korttisi" : ""}`,
		orders: "Myydyt tilaukset", noOrders: "Ei vielä tilauksia. Jono odottaa.",
		eaten: "lokki söi", turned: "lokki käänsi",
		yourTurn: "Sinun vuorosi", turnOf: (name: string): string => `Vuorossa: ${name}`,
		choose: "Otatko tilauksen vai soitatko kelloa?", first: "Ota kierroksen ensimmäinen tilaus.", empty: "Jono loppui. Nyt on pakko soittaa kelloa.",
		draw: "Ota tilaus", bell: "Soita kelloa!", bellNote: (name: string): string => `${name} on myynyt liikaa`,
		sell: "Kumman myyt?", sellOne: (text: string): string => `Myy ${text}`,
		gullTurn: (name: string): string => `${name} laskeutui tiskille. Minkä tilauksen se sotkee?`,
		turnOne: (from: string, to: string): string => `Käännä ${from}, tilalle ${to}`,
		thinking: { choose: "miettii, riittääkö ruoka.", order: "lukee tilausta.", gull: "hätistelee lokkia." },
		watching: "Katsot jonosta. Keittiön kortit näkyvät vain myyjille.",
		guess: "Salainen veikkaus: onko myyty liikaa?", guessOver: "Liikaa", guessFine: "Riittää",
		points, scoldings: (list: readonly number[]): string => list.length ? `Haukut: ${list.join(" + ")}` : "Ei haukkuja",
		lastSeller: "myi viimeksi", offline: "Yhteys poikki", removed: "Poissa",
		skip: "Ohita vuoro", skipConfirm: (name: string): string => `Ohitetaanko pelaajan ${name} vuoro?`,
		remove: (name: string): string => `Poista ${name}`, removeConfirm: (name: string): string => `Poistetaanko ${name} pelistä? Kierros jaetaan uudelleen.`,
		journal: "Kuittirulla"
	},
	result: {
		over: "Liikaa myyty!", fine: "Kaikki riitti!",
		story: (caller: string, seller: string): string => `${caller} soitti kelloa. Tilauksista vastasi ${seller}.`,
		scolded: (name: string, count: number): string => `${name} saa ${pointsGiven(count)}.`,
		food: "Ruoka", ordered: "Tilattu", stock: "Keittiössä", kitchen: "Kortit keittiössä", orders: "Tilaukset",
		right: (names: string): string => `Oikein veikkasi: ${names}`,
		close: "Takaisin hommiin",
		scolds: ["Onko tämä grilli vai arpajaiset?", "Makkara ei kasva puussa!", "Lasketaanko yhdessä sormilla?", "Minä menin tupakalle kolmeksi minuutiksi!", "Tämä vähennetään palkasta. Jos palkkaa olisi.", "Kuka opetti sinut laskemaan, lokkiko?", "Nyt loppui se sinappihuumori!"]
	},
	end: {
		winner: (name: string): string => `${name} on yövuoron sankari!`, shared: (names: string): string => `${names} jakavat voiton!`, noWinner: "Luukku suljettiin kesken illan. Kukaan ei voittanut.",
		table: "Lopputulos", player: "Myyjä", scoldings: "Haukut", total: "Yhteensä",
		rematch: "Uusi yövuoro", lobby: "Takaisin takahuoneeseen", waitHost: "Isäntä päättää, avataanko luukku uudestaan."
	},
	awards: {
		title: "Kuukauden työntekijät",
		"sharp-ear": { title: "Pomon lempilapsi", copy: "Kantelee, mutta on oikeassa.", reason: (count: number): string => `Soitti kelloa ${count} kertaa oikeaan aikaan.` },
		"false-alarm": { title: "Väärä hälytys", copy: "Kello kuluu, ruokaa riittää.", reason: (count: number): string => `Soitti kelloa turhaan ${count} kertaa.` },
		"gull-friend": { title: "Lokkikuiskaaja", copy: "Linnut tunnistavat omansa.", reason: (count: number): string => `Nosti ${count} lokkia.` },
		"top-seller": { title: "Myyntitykki", copy: "Kate nolla, volyymi valtava.", reason: (count: number): string => `Myi ${count} annosta.` },
		oracle: { title: "Keittiön selvännäkijä", copy: "Tiesi, mutta ei kertonut kenellekään.", reason: (count: number): string => `Veikkasi oikein ${count} kertaa.` }
	},
	events: {
		round: (number: number, name: string): string => `Kierros ${number} alkoi. ${name} aloittaa.`,
		order: (name: string, text: string): string => `${name} myi: ${text}.`,
		gull: (name: string, gull: string): string => `${name} nosti lokin: ${gull}. Käännettävää ei ollut.`,
		turned: (name: string, gull: string, from: string, to: string): string => `${name} ja ${gull}: ${from} vaihtui, nyt ${to}.`,
		bell: (caller: string, scolded: string, count: number): string => `${caller} soitti kelloa. ${scolded} sai ${pointsGiven(count)}.`,
		skip: (name: string): string => `${name} ohitettiin.`, removed: (name: string): string => `${name} lähti kesken vuoron.`, redeal: "Kierros jaettiin uudelleen.", end: "Luukku on kiinni."
	},
	lessons: {
		goal: { title: "Tavoite: vältä haukut", text: "Kun joku on saanut seitsemän haukkua, vähiten saanut voittaa. Haukut saa se, joka myy ruokaa, jota ei ole, tai se, joka soittaa kelloa turhaan." },
		own: { title: "Oma korttisi on arvoitus", text: "Keittiön varasto on kaikkien korttien summa. Näet muiden kortit, mutta omasi on sinulle piilossa. Voit päätellä sitä siitä, mitä muut uskaltavat myydä: he näkevät sen." },
		draw: { title: "Ota tilaus", text: "Alussa kaikkea yleensä riittää. Ota tilaus ja valitse sen kahdesta ruoasta se, jota keittiössä varmemmin on." },
		sell: { title: "Valitse ruoka", text: "Vain myymäsi puoli lasketaan. Katso taululta, kumpaa on vielä jäljellä. Seuraava pelaaja voi soittaa kelloa juuri sinun myynnistäsi." },
		bell: { title: "Tilattu yli näkemäsi", text: "Värillistä ruokaa on tilattu enemmän kuin näet, ja vain oma korttisi voi kattaa loput. Keltainen on yhden yli, ja se riittää usein silti. Punainen on ainakin kaksi yli. Jos et usko korttiisi, soita kelloa." },
		gull: { title: "Lokki kääntää tilauksen", text: "Valitse tilaus, joka vaihtuu kortin toiseen ruokaan. Vastaat kaikista tilauksista, kunnes seuraava ottaa kortin, joten käännä jotain, mikä varmasti riittää." },
		guess: { title: "Veikkaa odottaessasi", text: "Voit veikata salaa, onko jo myyty liikaa. Se ei vaikuta pisteisiin, ja muut näkevät veikkauksen vasta, kun kello soi." }
	},
	names: (names: readonly string[]): string => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ja ${names.at(-1)!}`
} as const;
