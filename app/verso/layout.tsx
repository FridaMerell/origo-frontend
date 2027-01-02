import type { ReactNode } from "react";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { FACILITY_COOKIE, VERSO_MODE_COOKIE } from "@/app/lib/config";
import { getVersoDashboard } from "@/app/lib/dal/verso";
import { getCurrentUser } from "@/app/lib/dal/auth";import { VersoDataProvider } from "@/app/verso/_state/verso-context";
import { NavProgressBar } from "@/app/lib/nav-progress";
import { Splash } from "@/app/components/ui/Splash";
import { TENANT_FONTS } from "@/app/lib/tenant-fonts";
import VersoShell, { type VersoMode } from "./verso-shell";

export const metadata = {
  title: "Verso | Fåvitsko",
  description: "Husets ritningar, utgifter, planering, uppvärmning och historia samlat på ett ställe.",
};

export default async function VersoLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const mode: VersoMode = cookieStore.get(VERSO_MODE_COOKIE)?.value === "dark" ? "dark" : "light";

  return (
    <div
      data-theme="verso"
      data-mode={mode}
      className={`${TENANT_FONTS.verso} flex flex-1 flex-col bg-bg font-body text-text`}
    >
      <NavProgressBar />
      <Suspense fallback={<Splash tenant="verso" />}>
        <VersoData mode={mode}>{children}</VersoData>
      </Suspense>
    </div>
  );
}

async function VersoData({ children, mode }: { children: ReactNode; mode: VersoMode }) {
  // Signed out, only the start page is reachable here: it is a landing page of its own, without the shell.
  if (!(await getCurrentUser())) return children;
  const cookieStore = await cookies();
  const selectedId = cookieStore.get(FACILITY_COOKIE)?.value;
  const dashboard = await getVersoDashboard(selectedId, new Date().getFullYear());

  return (
    <VersoDataProvider
      facilities={dashboard?.houses ?? []}
      selectedFacility={dashboard?.house ?? null}
      yearlyExpenses={dashboard?.yearly_expense_total ?? 0}
      bookings={dashboard?.bookings ?? []}
      ventures={dashboard?.ventures ?? []}
      ventureTasks={dashboard?.venture_tasks ?? []}
      expenses={dashboard?.expenses ?? []}
      updates={dashboard?.updates ?? []}
    >
      <VersoShell initialMode={mode}>{children}</VersoShell>
    </VersoDataProvider>
  );
}
