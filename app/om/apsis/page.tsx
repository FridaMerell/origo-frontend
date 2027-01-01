import type { Metadata } from "next"
import AppAbout from "../app-about"
import { pageMetadata } from "@/app/components/ui/JsonLd"
import icon from "../../apsis/icon.png"
import ShameFigure from "./shame-figure"
import SignFigure from "./sign-figure"

const intro = "Apsis är en samling foton av kyrkor, med fokus på absiden, den halvrunda avslutningen av koret bakom altaret."

const title = "Kyrkor med och utan absider | Fåvitsko"

export const metadata: Metadata = {
	title,
	description: intro,
	...pageMetadata({ path: "/om/apsis", title, description: intro }),
}

export default function ApsisAboutPage() {
	return (
		<AppAbout
			id='apsis'
			name='Apsis'
			icon={icon}
			intro={intro}
			presentation={[]}
			features={[
				{
					heading: "En skylt för varje kyrka",
					paragraphs: [
						"Varje kyrka får en skylt som de som står utanför gamla kyrkor: när den byggdes och av vem, när den invigdes och byggdes om, planform, material och stift, och vad som är värt att se. Varje uppgift har en numrerad källa.",
					],
				},
				{
					heading: "Wall of shame, Slumpa och veckans absid",
					paragraphs: [
						"Kyrkor utan absid hamnar på Wall of shame. Slumpa drar en kyrka ur samlingen, aldrig samma två gånger i rad, och varje måndag klockan åtta går veckans absid ut.",
					],
					figure: <ShameFigure />,
				},
			]}
			tech={[
				{
					heading: "Svenska kyrkans två register",
					paragraphs: [
						"Uppgifterna hämtas från Svenska kyrkans öppna API, ur två register som inte delar något id. Byggnaden i Kyrkobyggnadsregistret letas upp på namn och godtas bara om den ligger inom 500 meter från kyrkan, eftersom registret till exempel har tre kyrkor som heter Dalby kyrka. Koordinaterna räknas om från SWEREF 99 TM för jämförelsen. Av registrets omkring 70 fält används sex på skylten.",
					],
					figure: <SignFigure />,
				},
			]}
			sources={[
				{ name: "Svenska kyrkan, Platser", href: "https://api.svenskakyrkan.se", note: "Församling, kommun, län, beskrivning, öppettider och sevärdheter" },
				{ name: "Svenska kyrkan, Kyrkobyggnadsregistret", href: "https://api.svenskakyrkan.se/doc/kyrkobyggnadsregistret/", note: "Byggår, arkitekt, invigning, ombyggnader, planform, material och stift" },
				{ name: "Metropolitan Museum of Art", href: "https://www.metmuseum.org/art/collection/search/472507", note: "Absiden från Fuentidueña, en av källorna i texten om absider" },
				{ name: "Wikipedia", href: "https://sv.wikipedia.org/wiki/Absid", note: "Artiklarna om absid, basilika och romansk arkitektur, källor i texten om absider" },
			]}
		/>
	)
}
