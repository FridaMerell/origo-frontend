import type { Metadata } from "next"
import AppAbout from "../app-about"
import { pageMetadata } from "@/app/components/ui/JsonLd"
import icon from "../../flux/icon.png"
import BacklogFigure from "./backlog-figure"
import ContrastFigure from "./contrast-figure"
import DiagramFigure from "./diagram-figure"
import TargetsFigure from "./targets-figure"

const intro = "Flux är projekthantering där projektet också beskrivs tekniskt, så noga att koden kan genereras ur beskrivningen."

const title = "Flux – projektplanering med design | Fåvitsko"

export const metadata: Metadata = {
	title,
	description: intro,
	...pageMetadata({ path: "/om/flux", title, description: intro }),
}

export default function FluxAboutPage() {
	return (
		<AppAbout
			id='flux'
			name='Flux'
			icon={icon}
			intro={intro}
			presentation={[
				"Ett projekt har uppgifter, milstolpar och dokument, och under Modell en teknisk beskrivning av allt från datamodell till visuell identitet.",
			]}
			features={[
				{
					heading: "Uppgifter, milstolpar och backlogg",
					paragraphs: [
						"Uppgifter har tre prioriteter, deluppgifter och beroenden, och ett cirkulärt beroende stoppas med en förklaring. Backloggen visar det som är oplanerat eller försenat, och tidslinjen lägger uppgifterna från alla projekt i samma vy.",
						"Återkommande uppgifter kan upprepas dagligen, veckovis, månadsvis eller årsvis. En månadsuppgift den 31 januari hamnar på sista februari.",
					],
				},
				{
					heading: "Teknisk modell av projektet",
					paragraphs: [
						"Under Modell beskrivs entiteter med fält och relationer, API:ets resurser, operationer och svarstyper, roller med behörigheter, skärmar, externa integrationer, testdata och vilken stack och databas leveransen ska ha.",
						"Ur modellen kan Flux lägga en första backlogg med upp till sex milstolpar: datamodell, API, behörigheter, gränssnitt, integrationer och kvalitet. Körs det igen skapas inget som redan finns.",
					],
					figure: <BacklogFigure />,
				},
				{
					heading: "Visuell identitet",
					paragraphs: [
						"Projektets färger, typsnitt och former läggs in som en visuell identitet och används som designtokens i den genererade koden.",
					],
				},
				{
					heading: "Dokument med diagram",
					paragraphs: [
						"Dokument skrivs i Markdown och kan innehålla flödesscheman och ER-diagram som ritas i en visuell editor.",
					],
				},
			]}
			tech={[
				{
					heading: "En egen kodgenerator",
					paragraphs: [
						"Kodgeneratorn är rena funktioner över projektets modell och har sex mål: Django med modeller, serializers, vyer och behörighetsmatris, TypeScript med typer, API-klient och providers, C# med entiteter och controllers, ett repo-skelett, integrationer mot externa API:er, och designtokens med Tailwind-tema och stilguide. Modellen har 14 fälttyper och relationer som ett-till-ett, ett-till-många och många-till-många.",
					],
					figure: <TargetsFigure />,
				},
				{
					heading: "Integrationer testade mot riktiga svar",
					paragraphs: [
						"En integration mot ett externt API beskriver sidindelning, var listan ligger i svaret, fältmappningar och synknyckel. Den kan också spara ett riktigt svar från API:et. Testerna för den genererade integrationen byggs av de sparade svaren, och generatorn kontrollerar att en enda mockad sida räcker för att synken ska gå i mål.",
					],
				},
				{
					heading: "Kontrastgranskning mot WCAG",
					paragraphs: [
						"Den visuella identiteten kontrastgranskas mot WCAG, AA och AAA, för text och gränssnitt och i både ljust och mörkt läge.",
					],
					figure: <ContrastFigure />,
				},
				{
					heading: "Diagram som går att redigera igen",
					paragraphs: [
						"Diagrammen ritas i React Flow och sparas som Mermaid. Den exakta grafen bäddas in som en Mermaid-kommentar, som Mermaid själv hoppar över, så att diagrammet kan öppnas och redigeras igen utan att något går förlorat. Dokumenten skrivs i MDXEditor.",
					],
					figure: <DiagramFigure />,
				},
			]}
			sources={[]}
		/>
	)
}
