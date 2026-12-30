import {
	Fraunces,
	IBM_Plex_Mono,
	Karla,
	Libre_Caslon_Text,
	PT_Serif,
	Petrona,
	Source_Serif_4,
	Space_Grotesk,
} from "next/font/google"
import localFont from "next/font/local"
import type { TenantId } from "./tenant"

// Each app's typefaces (app/styles/tokens/typography.css), as the classes that
// define their CSS variables. They sit on the app's root element, so drawers
// portaled into the theme scope inherit them too. Declared here once, because
// the root loading screen shows an app's splash before its layout has rendered.
const petrona = Petrona({
	variable: "--font-petrona",
	subsets: ["latin", "latin-ext"],
	display: "swap",
	preload: false,
})
const karla = Karla({
	variable: "--font-karla",
	subsets: ["latin", "latin-ext"],
	display: "swap",
	preload: false,
})
const plexMono = IBM_Plex_Mono({
	variable: "--font-plex-mono",
	subsets: ["latin", "latin-ext"],
	weight: ["400", "500"],
	display: "swap",
	preload: false,
})
const sourceSerif = Source_Serif_4({
	variable: "--font-source-serif",
	subsets: ["latin", "latin-ext"],
	axes: ["opsz"],
	display: "swap",
	preload: false,
})
const ptSerif = PT_Serif({
	variable: "--font-pt-serif",
	subsets: ["latin", "latin-ext"],
	weight: ["400", "700"],
	style: ["normal", "italic"],
	display: "swap",
	preload: false,
})
const fraunces = Fraunces({
	variable: "--font-opus-fraunces",
	subsets: ["latin"],
	style: ["normal", "italic"],
	axes: ["opsz"],
	display: "swap",
})
const spaceGrotesk = Space_Grotesk({
	variable: "--font-opus-space-grotesk",
	subsets: ["latin"],
	display: "swap",
})
const caslon = Libre_Caslon_Text({
	variable: "--font-sigishund-caslon",
	subsets: ["latin", "latin-ext"],
	weight: ["400", "700"],
	display: "swap",
	preload: false,
})
// Local because next/font/google fails the Turbopack build on this family.
const cormorant = localFont({
	variable: "--font-caelus-cormorant",
	src: [
		{ path: "../caelus/fonts/cormorant-garamond-latin.woff2", weight: "300 700", style: "normal" },
		{ path: "../caelus/fonts/cormorant-garamond-italic-latin.woff2", weight: "300 700", style: "italic" },
	],
	display: "swap",
})

export const TENANT_FONTS: Record<TenantId, string> = {
	verso: `${petrona.variable} ${karla.variable} ${plexMono.variable}`,
	flux: "",
	tempus: `${petrona.variable} ${karla.variable} ${plexMono.variable}`,
	apsis: `${sourceSerif.variable} ${ptSerif.variable} ${plexMono.variable}`,
	opus: `${fraunces.variable} ${spaceGrotesk.variable}`,
	caelus: cormorant.variable,
	sigishund: caslon.variable,
}
