import type { Metadata } from "next";
import { cookies } from "next/headers";
import { FLUX_PROJECT_COOKIE } from "@/app/lib/config";
import { getCurrentUser, getFluxProjects } from "@/app/lib/dal";
import { pageMetadata } from "@/app/components/ui/JsonLd";
import HomeView from "@/app/flux/home-view"
import FluxLanding from "@/app/flux/home/landing"

const PUBLIC_TITLE = "Projektplanering med design | Flux";
const PUBLIC_DESCRIPTION = "Projekthantering där projektet också beskrivs tekniskt, så noga att koden kan genereras ur beskrivningen.";

export async function generateMetadata(): Promise<Metadata> {
  if (!(await getCurrentUser())) {
    return {
      title: PUBLIC_TITLE,
      description: PUBLIC_DESCRIPTION,
      ...pageMetadata({ path: "/", app: "flux", title: PUBLIC_TITLE, description: PUBLIC_DESCRIPTION }),
    };
  }
  const projects = await getFluxProjects();
  const cookieStore = await cookies();
  const selectedId = cookieStore.get(FLUX_PROJECT_COOKIE)?.value;
  const selectedProject =
    projects.find((project) => String(project.id) === selectedId) ?? projects[0] ?? null;

  return {
    title: selectedProject ? `${selectedProject.name} | Flux` : PUBLIC_TITLE,
    description: selectedProject ? selectedProject.description || selectedProject.name : PUBLIC_DESCRIPTION,
    robots: { index: false, follow: false },
  };
}

export default async function FluxPage() {
  if (!(await getCurrentUser())) return <FluxLanding />;
  return <HomeView />;
}
