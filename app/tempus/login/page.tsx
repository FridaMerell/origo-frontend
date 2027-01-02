import type { Metadata } from "next"
import { LoginForm } from "@/app/login/login-form"
import { TENANTS } from "@/app/lib/tenant"
import { Card } from "@/app/components/ui/Card"
import { LogoMark } from "@/app/tempus/ui/LogoMark"

export const metadata: Metadata = {
  title: `Logga in | ${TENANTS.tempus.name}`,
  description: `Logga in på ${TENANTS.tempus.name}`,
  robots: { index: false, follow: true },
}

export default async function TempusLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string | string[] }>
}) {
  const { redirect } = await searchParams
  const redirectTo = typeof redirect === "string" ? redirect : "/"

  return (
    <div className="flex min-h-screen flex-1 flex-col items-center justify-center px-6 py-24">
      <Card className="flex w-full max-w-sm flex-col items-center gap-6 p-8">
        <LogoMark />
        <LoginForm redirectTo={redirectTo} variant="tenant" />
      </Card>
    </div>
  )
}
