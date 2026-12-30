import { getCurrentUser } from "@/app/lib/dal/auth"
import { getPhotoOfTheDay, getRandomSiggePhotos, SELECTION } from "@/app/lib/dal/sigishund"
import { Knuff } from "./knuff"
import { JsonLd, webApplication } from "@/app/components/ui/JsonLd"

// Sidan är publik; bara inloggade kan lägga in bilder. Dagens bild och första sidan ur arkivet
// fyller filerna; fröet ger varje besök sin egen ordning, och fler sidor hämtas när man rullar.
export default async function SigishundPage() {
	const seed = Math.floor(Math.random() * 1_000_000_000)
	const [today, first, user] = await Promise.all([
		getPhotoOfTheDay(),
		getRandomSiggePhotos(seed, 1, SELECTION),
		getCurrentUser(),
	])

	return (
		<main className="flex-1">
			<JsonLd data={webApplication("sigishund")} />
			{/* Ett nytt frö är ett nytt urval: filerna börjar om i stället för att blanda två ordningar,
			    också när logotypen leder tillbaka hit. */}
			<Knuff
				key={seed}
				today={today?.photo ?? null}
				photos={first.photos}
				seed={seed}
				more={first.more}
				signedIn={user !== null}
			/>
		</main>
	)
}
