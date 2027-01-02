import type { Metadata } from "next"
import { LoginForm } from "@/app/login/login-form"
import { TENANTS } from "@/app/lib/tenant"

export const metadata: Metadata = {
	title: `Logga in | ${TENANTS.sigishund.name}`,
	description: `Logga in på ${TENANTS.sigishund.name}`,
	robots: { index: false, follow: true },
}

export default async function SigishundLoginPage({
	searchParams,
}: {
	searchParams: Promise<{ redirect?: string | string[] }>
}) {
	const { redirect } = await searchParams
	const redirectTo = typeof redirect === "string" ? redirect : "/"

	return (
		<div className="container flex flex-1 flex-col justify-center gap-6 py-10">
			<h1 className="font-display text-2xl font-medium">{TENANTS.sigishund.name}</h1>
			<LoginForm redirectTo={redirectTo} variant="tenant" />
		</div>
	)
}
