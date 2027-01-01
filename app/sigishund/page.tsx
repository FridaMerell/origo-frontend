import { getCurrentUser } from "@/app/lib/dal/auth"
import { getPhotoOfTheDay, getRandomSiggePhotos, SELECTION } from "@/app/lib/dal/sigishund"
import { Knuff } from "./knuff"
import { JsonLd, pageMetadata, webApplication } from "@/app/components/ui/JsonLd"
import { APP_DESCRIPTION } from "@/app/lib/app-descriptions"

// Titeln kommer från layouten; og-taggarna behöver den uttryckligen.
export const metadata = pageMetadata({ path: "/", app: "sigishund", title: "Sigishund | Origo", description: APP_DESCRIPTION.sigishund })

// Sidan är publik; bara inloggade kan lägga in bilder. Dagens bild och första sidan ur arkivet
// fyller filerna; fröet ger varje besök sin egen ordning, och fler sidor hämtas när man rullar.
export default async function SigishundPage({ searchParams }: { searchParams: Promise<{ bild?: string | string[] }> }) {
	const seed = Math.floor(Math.random() * 1_000_000_000)
	// ?bild=<id>, som notisen om dagens bild länkar till, öppnar den bilden stor.
	const { bild } = await searchParams
	const opening = typeof bild === "string" && /^\d+$/.test(bild) ? Number(bild) : null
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
				nickname={today?.nickname ?? null}
				opening={opening}
				photos={first.photos}
				seed={seed}
				more={first.more}
				signedIn={user !== null}
			/>
		</main>
	)
}
