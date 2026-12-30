import type { Metadata } from "next"
import AppAbout from "../app-about"
import icon from "../../opus/icon.png"

const intro = "Opus är för att läsa samma bok i flera utgåvor bredvid varandra: originalet och översättningarna, eller en gammal utgåva och en ny."

export const metadata: Metadata = {
	title: "Om Opus – en del av Fåvitsko",
	description: intro,
}

export default function OpusAboutPage() {
	return (
		<AppAbout
			id='opus'
			name='Opus'
			icon={icon}
			intro={intro}
			presentation={[
				"Du laddar upp böcker som TXT, Markdown, HTML, PDF, EPUB eller Word, och läser utgåvorna i varsin kolumn, mening för mening eller rad för rad.",
			]}
			features={[
				{
					heading: "Läsa och jämföra utgåvor",
					paragraphs: [
						"Ett verk har en eller flera utgåvor som står bredvid varandra. När två utgåvor delar in kapitlen olika kan kapitel synkas för hand, och stycken kan skjutas ner, slås ihop eller delas. Opus kommer ihåg var du slutade i varje bok.",
					],
				},
				{
					heading: "Anteckningar och bokmärken",
					paragraphs: [
						"Anteckningar sätts på ett ord, en fras eller en hel mening och kan innehålla hänvisningar och definitioner. Bokmärken sparas per verk, och verk kan ordnas på hyllor.",
					],
				},
				{
					heading: "Ordlistor och glosförhör",
					paragraphs: [
						"Ord du slår upp hamnar i ordlistor, egna eller offentliga, med stavningsvarianter och böjningsformer kopplade till grundformen. Grammatiken kan anges med kasus, numerus, person, tempus, modus och mer, och en form kan märkas som osäker, vilket behövs för gamla texter. Glosförhöret visar ett kort i taget, och efteråt kan du köra om bara de ord du missade.",
					],
				},
				{
					heading: "Författare och bibliografi",
					paragraphs: [
						"Författare kopplas till Wikidata, VIAF, Open Library och Library of Congress. Bidragsgivare kan vara författare, redaktör, översättare eller kommentator.",
					],
				},
			]}
			tech={[
				{
					heading: "Kapitel ur sex filformat",
					paragraphs: [
						"Kapitlen hittas på olika sätt beroende på format. En EPUB läses direkt som zip och XML efter bokens egen innehållsförteckning, och en Word-fil läses med python-docx efter rubrikformaten, även de svenska. I Markdown och HTML blir den högsta rubriknivån som används kapitelnivå. Ren text letar efter strukturord på svenska, engelska och latin, som kapitel, bok, liber, capitulum och pars, följda av en siffra, en romersk siffra eller ett räkneord.",
					],
				},
				{
					heading: "PDF:er som städas",
					paragraphs: [
						"PDF:er läses med pypdf. Sidnummer försvinner, liksom sidhuvuden som upprepas på minst var femte sida, och avstavningar fogas ihop i prosa men får stå kvar i vers. Om PDF:en har bokmärken söker Opus på sidan före och efter efter exakt den rad där kapitlet börjar, så att slutet på ett kort kapitel inte klistras ihop med nästa. I en vetenskaplig utgåva blir de osynliga länkarna mellan text och kommentar marginalanteckningar.",
					],
				},
				{
					heading: "Meningar, vers och drama",
					paragraphs: [
						"Meningsdelningen är egen och använder inget språkbibliotek. En mening slutar vid punkt, utropstecken, frågetecken eller tre punkter, men bara om nästa mening börjar med versal. Förkortningar som t.ex., jfr och övers. och initialer som i C. S. Lewis bryter inte meningen. Versaler på en egen rad räknas som rubrik i prosa men inte i drama, där de är repliknamn. Ett stycke helt utan skiljetecken, som en opunkterad medeltida text, delas per rad.",
					],
				},
				{
					heading: "Utgåvorna i ett rutnät",
					paragraphs: [
						"Varje utgåva är en kolumn och varje stycke en cell. Bara två sorters ändringar sparas: tomma celler ovanför ett stycke, och en cell som täcker flera stycken. En bok med tusentals stycken klarar sig därför med en handfull rader. När två kapitel synkas läggs deras första stycken på samma rad, och förskjutningen jämnas ut där kapitlet slutar, så att resten av boken ligger kvar.",
					],
				},
			]}
			sources={[]}
		/>
	)
}
