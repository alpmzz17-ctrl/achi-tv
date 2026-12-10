import { apiSportsProvider } from "./api-sports";
import { footballDataProvider } from "./football-data";
import { jolpicaProvider } from "./jolpica";
import { openligadbProvider } from "./openligadb";
import { theSportsDbProvider } from "./thesportsdb";
import type { ProviderId, SportsDataProvider } from "./types";

/** All sports-data adapters. Register a new provider here — nothing else needs to change. */
export const DATA_PROVIDERS: Record<ProviderId, SportsDataProvider> = {
  thesportsdb: theSportsDbProvider,
  "football-data": footballDataProvider,
  "api-sports": apiSportsProvider,
  jolpica: jolpicaProvider,
  openligadb: openligadbProvider,
};

export const PROVIDER_IDS = Object.keys(DATA_PROVIDERS) as ProviderId[];

export function dataProvider(id: string): SportsDataProvider | null {
  return (DATA_PROVIDERS as Record<string, SportsDataProvider>)[id] ?? null;
}
