import type { Metadata } from "next"
import AppAbout from "../app-about"
import { pageMetadata } from "@/app/components/ui/JsonLd"
import icon from "../../opus/icon.png"
import GridFigure from "./grid-figure"
import ReaderFigure from "./reader-figure"

const intro = "Opus är för att läsa samma bok i flera utgåvor bredvid varandra: originalet och översättningarna, eller en gammal utgåva och en ny."

const title = "Opus – analysera litteratur och plugga språk | Fåvitsko"

export const metadata: Metadata = {
	title,
	description: intro,
	...pageMetadata({ path: "/om/opus", title, description: intro }),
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
						"Ett verks utgåvor står bredvid varandra. Kapitel som är olika indelade kan synkas för hand, och stycken kan skjutas ner, slås ihop eller delas. Opus kommer ihåg var du slutade i varje bok.",
					],
					figure: <ReaderFigure />,
				},
				{
					heading: "Anteckningar och bokmärken",
					paragraphs: [
						"Anteckningar sätts på ett ord, en fras eller en mening och kan innehålla hänvisningar och definitioner. Bokmärken sparas per verk, och verk kan ordnas på hyllor.",
					],
				},
				{
					heading: "Ordlistor och glosförhör",
					paragraphs: [
						"Ord du slår upp hamnar i egna eller offentliga ordlistor, med stavningsvarianter och böjningsformer kopplade till grundformen. En form kan få kasus, numerus, tempus och mer, och märkas som osäker, vilket behövs för gamla texter. Glosförhöret kan köras om med bara de ord du missade.",
					],
				},
				{
					heading: "Författare och bibliografi",
					paragraphs: [
						"Författare kopplas till Wikidata, VIAF, Open Library och Library of Congress, och en bidragsgivare kan vara författare, redaktör, översättare eller kommentator.",
					],
				},
			]}
			tech={[
				{
					heading: "Kapitel ur sex filformat",
					paragraphs: [
						"En EPUB läses efter bokens egen innehållsförteckning och en Word-fil efter rubrikformaten, även de svenska. I Markdown och HTML blir den högsta rubriknivån kapitel. I ren text letas strukturord på svenska, engelska och latin, som kapitel, liber och capitulum, följda av en siffra, en romersk siffra eller ett räkneord.",
					],
				},
				{
					heading: "PDF:er som städas",
					paragraphs: [
						"Sidnummer och sidhuvuden som upprepas på minst var femte sida tas bort, och avstavningar fogas ihop i prosa men står kvar i vers. Kapitelbokmärken letas upp på exakt den rad där kapitlet börjar, och i en vetenskaplig utgåva blir länkarna mellan text och kommentar marginalanteckningar.",
					],
				},
				{
					heading: "Meningar, vers och drama",
					paragraphs: [
						"Meningsdelningen är egen. En mening slutar vid punkt, utropstecken, frågetecken eller tre punkter om nästa börjar med versal, och förkortningar som t.ex. och initialer bryter den inte. Versaler på egen rad är rubrik i prosa men repliknamn i drama, och en text helt utan skiljetecken, som en opunkterad medeltida text, delas per rad.",
					],
				},
				{
					heading: "Utgåvorna i ett rutnät",
					paragraphs: [
						"Varje utgåva är en kolumn och varje stycke en cell. Bara tomma celler ovanför ett stycke och celler som täcker flera stycken sparas, så en bok med tusentals stycken klarar sig med en handfull rader. När två kapitel synkas jämnas förskjutningen ut där kapitlet slutar, så att resten av boken ligger kvar.",
					],
					figure: <GridFigure />,
				},
			]}
			sources={[]}
		/>
	)
}
