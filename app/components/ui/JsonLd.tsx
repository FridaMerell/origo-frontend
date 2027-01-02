import type { Metadata } from "next"
import { SITE_URL, siteAppUrl } from "@/app/lib/config"
import { APP_DESCRIPTION } from "@/app/lib/app-descriptions"
import { TENANTS, type TenantId } from "@/app/lib/tenant"

// Webbplatsen och personen som beskrivs fullt ut på startsidan; övriga sidor pekar på dem.
export const WEBSITE_REF = { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: "Fåvitsko", url: `${SITE_URL}/` }
export const PERSON_REF = { "@type": "Person", "@id": `${SITE_URL}/#person`, name: "Frida Merell" }

/** Absolut adress till en sida: på rotdomänen, eller på en apps underdomän. */
export function pageUrl(path: string, app?: TenantId): string {
	return app ? new URL(path, siteAppUrl(app)).toString() : `${SITE_URL}${path}`
}

/**
 * Appens ikon som delningsbild. Ikonerna är png, som proxy.ts släpper förbi på
 * alla värdar, och nås därför på samma adress från rotdomänen.
 */
function defaultShareImage(app?: TenantId): string {
	return `${SITE_URL}${app ? `/${app}` : ""}/icon.png`
}

/**
 * Canonical och Open Graph för en publik sida. Next ärver inte og-titel och
 * -beskrivning från sidans egna, så de skickas med hit. Utan egen bild visas
 * appens ikon; en sida med ett foto skickar med det som `image`.
 */
export function pageMetadata({ path, app, title, description, image }: {
	path: string
	app?: TenantId
	title: string
	description?: string
	image?: { url: string; alt: string }
}): Pick<Metadata, "alternates" | "openGraph" | "twitter"> {
	const url = pageUrl(path, app)
	const share = image ?? { url: defaultShareImage(app), alt: app ? TENANTS[app].name : "Fåvitsko" }
	return {
		alternates: { canonical: url },
		openGraph: {
			type: "website",
			url,
			title,
			description,
			siteName: app ? TENANTS[app].name : "Fåvitsko",
			locale: "sv_SE",
			images: [share],
		},
		twitter: {
			card: image ? "summary_large_image" : "summary",
			title,
			description,
			images: [share.url],
		},
	}
}

// Googles värden för applicationCategory; "WebApplication" är inget av dem.
const APP_CATEGORY: Record<TenantId, string> = {
	verso: "LifestyleApplication",
	flux: "DeveloperApplication",
	tempus: "ReferenceApplication",
	opus: "ReferenceApplication",
	apsis: "ReferenceApplication",
	caelus: "ReferenceApplication",
	sigishund: "LifestyleApplication",
}

/** En apps egen beskrivning, så som startsidan listar den. */
export function webApplication(app: TenantId) {
	return {
		"@type": "WebApplication",
		"@id": `${siteAppUrl(app)}#app`,
		name: TENANTS[app].name,
		url: siteAppUrl(app),
		description: APP_DESCRIPTION[app],
		applicationCategory: APP_CATEGORY[app],
		operatingSystem: "Webbläsare",
		isPartOf: WEBSITE_REF,
		author: PERSON_REF,
	}
}

/** En vanlig sida på webbplatsen eller i en app. */
export function webPage({
	type = "WebPage",
	path,
	app,
	name,
	description,
	...rest
}: {
	type?: string
	path: string
	app?: TenantId
	name: string
	description: string
	[key: string]: unknown
}) {
	return {
		"@type": type,
		url: pageUrl(path, app),
		name,
		description,
		inLanguage: "sv",
		isPartOf: app ? { "@type": "WebApplication", "@id": `${siteAppUrl(app)}#app`, name: TENANTS[app].name } : WEBSITE_REF,
		...rest,
	}
}

/**
 * Brödsmulor som `webPage` tar som `breadcrumb`; Google kan visa dem i stället
 * för adressen i sökresultatet. Sista ledet är sidan själv.
 */
export function breadcrumbList(app: TenantId, items: Array<{ name: string; path: string }>) {
	return {
		"@type": "BreadcrumbList",
		itemListElement: [{ name: TENANTS[app].name, path: "/" }, ...items].map((item, index) => ({
			"@type": "ListItem",
			position: index + 1,
			name: item.name,
			item: pageUrl(item.path, app),
		})),
	}
}

/** Strukturerad data som en script-tagg; `<` escapas enligt Nexts JSON-LD-guide. */
export function JsonLd({ data }: { data: object }) {
	return (
		<script
			type='application/ld+json'
			dangerouslySetInnerHTML={{
				__html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c"),
			}}
		/>
	)
}
