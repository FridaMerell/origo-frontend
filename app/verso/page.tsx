import type { Metadata } from "next";
import { getFireplaceHeatings, getHeatingLogs, getOnThisDay, getResidentialHeating } from "@/app/lib/dal";
import { getCurrentUser } from "@/app/lib/dal/auth";
import { getSelectedFacility } from "@/app/lib/selected-facility";
import { pageMetadata } from "@/app/components/ui/JsonLd";
import type { HeatingNow } from "@/app/verso/home/heating-widget";
import VersoLanding from "@/app/verso/home/landing";
import HomeView from "./home-view";

const HEATING_WINDOW_MS = 2 * 60 * 60 * 1000;

const PUBLIC_TITLE = "Besök, planering och ekonomi för sommarstugan | Verso";
const PUBLIC_DESCRIPTION = "Besökskalender, planering, ekonomi och viktiga dokument för hus och sommarstugor, och underlag för husets historia.";

export async function generateMetadata(): Promise<Metadata> {
  if (!(await getCurrentUser())) {
    return {
      title: PUBLIC_TITLE,
      description: PUBLIC_DESCRIPTION,
      ...pageMetadata({ path: "/", app: "verso", title: PUBLIC_TITLE, description: PUBLIC_DESCRIPTION }),
    };
  }
  const selectedFacility = await getSelectedFacility();

  return {
    title: selectedFacility ? `${selectedFacility.name} | Verso` : PUBLIC_TITLE,
    description: selectedFacility ? `Översikt för ${selectedFacility.name}` : PUBLIC_DESCRIPTION,
    robots: { index: false, follow: false },
  };
}

/**
 * Logs from the last two hours, newest first, read from the newest page of the house's ResidentialHeating
 * proxy, and the newest fireplace heating from the first page of its fireplace proxy.
 */
async function getRecentHeating(house: string): Promise<HeatingNow | null> {
  const connection = await getResidentialHeating(house);
  if (!connection) return null;
  const [{ data, error }, fireplaces] = await Promise.all([
    getHeatingLogs(connection.id, 1),
    getFireplaceHeatings(connection.id, 1),
  ]);
  const now = Date.now();
  const since = now - HEATING_WINDOW_MS;
  return {
    connection: connection.id,
    logs: (data?.results ?? []).filter((log) => new Date(log.timestamp).getTime() >= since),
    error,
    fireplace: {
      latest: fireplaces.data?.results[0]?.start_time ?? null,
      checkedAt: now,
      error: fireplaces.error,
    },
  };
}

export default async function VersoPage() {
  if (!(await getCurrentUser())) return <VersoLanding />;
  const facility = await getSelectedFacility();
  const house = facility?.id ?? null;
  const [onThisDay, heating] = await Promise.all([
    house ? getOnThisDay(house) : null,
    house && facility?.modules?.includes("residential_heating") ? getRecentHeating(house) : null,
  ]);

  return <HomeView onThisDay={onThisDay} heating={heating} />;
}
