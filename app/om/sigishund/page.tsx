import type { Metadata } from "next"
import AppAbout from "../app-about"
import { pageMetadata } from "@/app/components/ui/JsonLd"
import icon from "../../sigishund/icon.png"
import AgeFigure from "./age-figure"
import PickFigure from "./pick-figure"

const intro = "Sigishund var en liten pudel med enorm förmåga att vara ivägen, dra i kopplet, skälla i bilen, och se ynklig men söt ut. "

const title = "Sigishund – daglig uppdatering om vad som hänt i Sigges liv | Fåvitsko"

export const metadata: Metadata = {
	title,
	description: intro,
	...pageMetadata({ path: "/om/sigishund", title, description: intro }),
}

export default function SigishundAboutPage() {
	return (
		<AppAbout
			id='sigishund'
			name='Sigishund'
			icon={icon}
			intro={intro}
			presentation={[
				"Klockan åtta varje morgon plockas dagens bild fram ur arkivet och skickas till alla medlemmar i Origo. Det går inte att stänga av.",
			]}
			tech={[
				{
					paragraphs: [
						"Datumet läses ur bildens EXIF-uppgifter direkt i webbläsaren, och bara de första 64 kB av filen behövs. Åldern räknas fram därifrån, i år och månader, eller i veckor och dagar för valpbilderna.",
					],
					figure: <AgeFigure />,
				},
				{
					paragraphs: [
						"Dagens bild väljs slumpvis bland de bilder som aldrig har visats, och när alla har visats bland dem som visades längst tillbaka. Ingen bild kommer alltså tillbaka förrän alla andra har varit uppe.",
						"Mer avancerat än så är det inte!"
					],
					figure: <PickFigure />,
				},
			]}
			sources={[]}
		/>
	)
}
