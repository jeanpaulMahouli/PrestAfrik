import "server-only";

import type { ShopCity } from "@/config/marketplace";

/** Périmètre de la marketplace. Le choix de ville (« Livrer à ») a été retiré : tout le Cameroun. */
export type ShopScope = { city: ShopCity | null; detected: boolean };

/** Toutes les boutiques, partout au Cameroun et dans la zone. */
export async function getShopScope(): Promise<ShopScope> {
  return { city: null, detected: false };
}

/** Clé de cache d'un périmètre (ville). */
export const scopeKey = (scope: Pick<ShopScope, "city">) => scope.city?.name ?? "CM";
