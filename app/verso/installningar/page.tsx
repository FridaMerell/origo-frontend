import type { Metadata } from "next"
import SettingsView from "./settings-view"

export const metadata: Metadata = {
  title: "Inställningar | Verso",
  description: "Ändra husets namn, adress, läge och moduler.",
}

export default function Page() {
  return <SettingsView />
}
