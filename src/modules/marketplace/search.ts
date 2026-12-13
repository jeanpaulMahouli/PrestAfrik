import "server-only";

import { z } from "zod";
import { dayColumn } from "@/lib/dashboard-periods";
import { prisma } from "@/lib/prisma";
import { photoVariant } from "@/lib/product-photos";
import { storePublicUrl } from "@/lib/urls";

// Recherche publique de vendeurs (accueil et /recherche) : première brique de la marketplace.
// Seules les boutiques publiées et non suspendues sont lues, et seulement des champs publics
// (aucun téléphone, e-mail ni donnée client).
//
// Recherche insensible à la casse et aux accents. Avec quelques centaines de boutiques, la liste publique
// est lue une fois par minute et filtrée en mémoire : aucune extension PostgreSQL ni index à maintenir.
// Au-delà de quelques milliers de boutiques, remplacer `loadIndex` par une requête SQL (extensions
// unaccent + pg_trgm et index GIN) sans changer les fonctions exportées.

/** Requête de recherche : 2 à 60 caractères, caractères de contrôle et chevrons retirés. */
export const searchQuerySchema = z
  .string()
  .transform((value) => value.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim())
  .pipe(z.string().min(2).max(60));

export function parseSearchQuery(raw: unknown) {
  const result = searchQuerySchema.safeParse(typeof raw === "string" ? raw : "");
  return result.success ? result.data : null;
}

/** Minuscules sans accents : « Yaoundé » → « yaounde ». */
export function normalizeForSearch(value: string) {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

const countryNames = new Intl.DisplayNames(["fr"], { type: "region" });
export const countryName = (iso: string) => {
  try {
    return countryNames.of(iso) ?? iso;
  } catch {
    return iso;
  }
};

export type SearchableStore = {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  country: string;
  activity: string | null;
  /** Identifiant de l'activité (« vetements-mode ») : rubriques de la marketplace. */
  activitySlug: string | null;
  description: string | null;
  logoUrl: string | null;
  /** Boutique de confiance : vérifiée par l'équipe PrestAfrik (badge sur ses produits). */
  verified: boolean;
  createdAt: Date;
  /** Texte normalisé de chaque champ, calculé une fois au chargement. */
  haystack: { name: string; city: string; activity: string; description: string };
};

let cache: { at: number; stores: SearchableStore[] } | null = null;
const cacheTtlMs = 60_000;

/** Après une modification de l'administration (boutique exclue ou réintégrée) : index relu tout de suite. */
export function clearSearchIndex() {
  cache = null;
}

let lastHidden: Set<string> = new Set();

/**
 * Boutiques exclues de la marketplace par l'administration (sélection « EXCLUDED_STORE »), relues à chaque
 * appel : une exclusion s'applique tout de suite, sur tous les serveurs (pas de cache). En cas d'erreur
 * passagère de la base, la dernière liste connue reste appliquée (une boutique exclue ne réapparaît pas).
 */
export async function excludedStoreIds(): Promise<Set<string>> {
  try {
    const rows = await prisma.marketplacePick.findMany({ where: { section: "EXCLUDED_STORE", storeId: { not: null } }, select: { storeId: true } });
    lastHidden = new Set(rows.flatMap((row) => (row.storeId ? [row.storeId] : [])));
  } catch {
    // On garde la dernière liste connue.
  }
  return lastHidden;
}

/** Boutiques publiées et non suspendues (lues une fois par minute), sans les boutiques exclues : marketplace et recherche. */
export async function loadIndex(): Promise<SearchableStore[]> {
  const hidden = await excludedStoreIds();
  if (cache && Date.now() - cache.at < cacheTtlMs) return cache.stores.filter((store) => !hidden.has(store.id));
  const rows = await prisma.store.findMany({
    where: { isPublished: true, suspendedAt: null },
    select: { id: true, name: true, slug: true, city: true, country: true, description: true, logoUrl: true, verifiedAt: true, createdAt: true, activityOther: true, activity: { select: { label: true, slug: true } } },
  });
  const stores = rows.map((row) => {
    const activity = row.activity?.label ?? row.activityOther ?? null;
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      city: row.city,
      country: row.country,
      activity,
      activitySlug: row.activity?.slug ?? null,
      description: row.description,
      logoUrl: row.logoUrl,
      verified: row.verifiedAt !== null,
      createdAt: row.createdAt,
      haystack: {
        name: normalizeForSearch(row.name),
        city: normalizeForSearch(`${row.city ?? ""} ${countryName(row.country)}`),
        activity: normalizeForSearch(activity ?? ""),
        description: normalizeForSearch(row.description ?? ""),
      },
    };
  });
  cache = { at: Date.now(), stores };
  return stores.filter((store) => !hidden.has(store.id));
}

/**
 * Score de classement d'une boutique pour une requête. Point d'extension de la marketplace : les avis
 * positifs puis les offres de « boost » s'ajouteront ici (voir docs/marketplace.md). Aucun boost n'existe
 * encore : le classement ne dépend que de la pertinence du texte.
 */
export function relevanceScore(store: SearchableStore, terms: string[]) {
  let score = 0;
  for (const term of terms) {
    const { name, city, activity, description } = store.haystack;
    if (name.startsWith(term)) score += 100;
    else if (name.split(/[\s'-]+/).some((word) => word.startsWith(term))) score += 70;
    else if (name.includes(term)) score += 50;
    else if (city.split(/\s+/).some((word) => word.startsWith(term))) score += 40;
    else if (activity.includes(term)) score += 30;
    else if (description.includes(term)) score += 10;
    else return 0; // Chaque mot de la requête doit apparaître quelque part.
  }
  return score;
}

export type StoreFilters = { city?: string; activity?: string };

/** Boutiques correspondant à la requête, les plus pertinentes d'abord (puis les plus récentes). */
export async function searchStores(query: string, filters: StoreFilters = {}) {
  const terms = normalizeForSearch(query).split(/\s+/).filter(Boolean);
  const stores = await loadIndex();
  const matches = stores
    .map((store) => ({ store, score: relevanceScore(store, terms) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || b.store.createdAt.getTime() - a.store.createdAt.getTime())
    .map(({ store }) => store);
  const facets = {
    cities: [...new Set(matches.map((store) => store.city).filter((city): city is string => Boolean(city)))].sort((a, b) => a.localeCompare(b, "fr")),
    activities: [...new Set(matches.map((store) => store.activity).filter((activity): activity is string => Boolean(activity)))].sort((a, b) => a.localeCompare(b, "fr")),
  };
  const filtered = matches.filter((store) => (!filters.city || store.city === filters.city) && (!filters.activity || store.activity === filters.activity));
  return { stores: filtered, total: filtered.length, facets };
}

export type StoreSuggestion = { name: string; slug: string; href: string; city: string | null; country: string; activity: string | null; logoUrl: string | null };

/** Suggestions pendant la saisie (6 au plus). */
export async function suggestStores(query: string, limit = 6): Promise<StoreSuggestion[]> {
  const { stores } = await searchStores(query);
  return stores.slice(0, limit).map((store) => ({
    name: store.name,
    slug: store.slug,
    href: storePublicUrl(store.slug),
    city: store.city,
    country: countryName(store.country),
    activity: store.activity,
    logoUrl: store.logoUrl,
  }));
}

export type TopProduct = { name: string; slug: string; priceXaf: number; promotionalPriceXaf: number | null; imageUrl: string | null; rating: number | null; reviewCount: number };

/**
 * Produits mis en avant sur la carte d'une boutique : les mieux notés (avis approuvés), complétés par les
 * plus récents. Aucune note n'est inventée : un produit sans avis n'a pas de note (`rating: null`).
 * Point unique pour faire évoluer ce choix (ventes, boost…).
 */
export async function getTopProducts(storeId: string, take = 4): Promise<TopProduct[]> {
  // Comme sur la marketplace : jamais de produit à 0 FCFA ou sous 50 FCFA.
  const where = { storeId, status: "ACTIVE" as const, archivedAt: null, marketplaceHiddenAt: null, priceXaf: { gte: 50 }, OR: [{ promotionalPriceXaf: null }, { promotionalPriceXaf: { gte: 50 } }] };
  const rated = await prisma.productReview.groupBy({
    by: ["productId"],
    where: { storeId, status: "APPROVED", product: where },
    _avg: { rating: true },
    _count: { _all: true },
    orderBy: [{ _avg: { rating: "desc" } }, { _count: { productId: "desc" } }],
    take,
  });
  const ratings = new Map(rated.map((row) => [row.productId, { rating: row._avg.rating, count: row._count._all }]));
  const select = { id: true, name: true, slug: true, priceXaf: true, promotionalPriceXaf: true, images: { orderBy: { position: "asc" as const }, take: 1, select: { url: true } } };
  const [best, recent] = await Promise.all([
    rated.length ? prisma.product.findMany({ where: { ...where, id: { in: [...ratings.keys()] } }, select }) : Promise.resolve([]),
    prisma.product.findMany({ where: { ...where, id: { notIn: [...ratings.keys()] } }, orderBy: { createdAt: "desc" }, take, select }),
  ]);
  best.sort((a, b) => (ratings.get(b.id)?.rating ?? 0) - (ratings.get(a.id)?.rating ?? 0));
  return [...best, ...recent].slice(0, take).map((product) => {
    const rating = ratings.get(product.id);
    const image = product.images[0]?.url ?? null;
    return {
      name: product.name,
      slug: product.slug,
      priceXaf: product.priceXaf,
      promotionalPriceXaf: product.promotionalPriceXaf,
      imageUrl: image ? photoVariant(image, 320) : null,
      rating: rating?.rating ? Math.round(rating.rating * 10) / 10 : null,
      reviewCount: rating?.count ?? 0,
    };
  });
}

/**
 * Top des boutiques (page « Nos boutiques ») : les mieux notées par leurs clients (avis approuvés : moyenne,
 * pondérée par le nombre d'avis), puis celles qui ont le plus de produits en ligne. Aucune note inventée.
 */
export async function getTopStores(take = 10): Promise<SearchableStore[]> {
  const stores = await loadIndex();
  if (!stores.length) return [];
  const ids = stores.map((store) => store.id);
  const [reviews, products] = await Promise.all([
    prisma.productReview.groupBy({ by: ["storeId"], where: { storeId: { in: ids }, status: "APPROVED" }, _avg: { rating: true }, _count: { _all: true } }),
    prisma.product.groupBy({ by: ["storeId"], where: { storeId: { in: ids }, status: "ACTIVE", archivedAt: null }, _count: { _all: true } }),
  ]);
  const ratingScore = new Map(reviews.map((row) => [row.storeId, (row._avg.rating ?? 0) * Math.log2(1 + row._count._all)]));
  const productCount = new Map(products.map((row) => [row.storeId, row._count._all]));
  return stores
    .filter((store) => (productCount.get(store.id) ?? 0) > 0)
    .sort((a, b) => (ratingScore.get(b.id) ?? 0) - (ratingScore.get(a.id) ?? 0) || (productCount.get(b.id) ?? 0) - (productCount.get(a.id) ?? 0) || a.createdAt.getTime() - b.createdAt.getTime())
    .slice(0, take);
}

/**
 * Boutiques les plus visitées (accueil, « Visitez nos meilleures boutiques ») : visites des 30 derniers jours,
 * puis visites depuis l'ouverture. Seules les boutiques en ligne avec au moins un produit sont retenues ; s'il
 * en manque, la liste est complétée par le classement de getTopStores.
 */
export async function getMostVisitedStores(take = 5, now = new Date()): Promise<SearchableStore[]> {
  const stores = await loadIndex();
  if (!stores.length) return [];
  const ids = stores.map((store) => store.id);
  const since = dayColumn(new Date(now.getTime() - 30 * 86_400_000));
  const [recent, allTime, products] = await Promise.all([
    prisma.storeVisitDay.groupBy({ by: ["storeId"], where: { storeId: { in: ids }, day: { gte: since } }, _sum: { visits: true } }),
    prisma.storeVisitDay.groupBy({ by: ["storeId"], where: { storeId: { in: ids } }, _sum: { visits: true } }),
    prisma.product.groupBy({ by: ["storeId"], where: { storeId: { in: ids }, status: "ACTIVE", archivedAt: null }, _count: { _all: true } }),
  ]);
  const recentVisits = new Map(recent.map((row) => [row.storeId, row._sum.visits ?? 0]));
  const totalVisits = new Map(allTime.map((row) => [row.storeId, row._sum.visits ?? 0]));
  const withProducts = new Set(products.filter((row) => row._count._all > 0).map((row) => row.storeId));
  const visited = stores
    .filter((store) => withProducts.has(store.id) && (totalVisits.get(store.id) ?? 0) > 0)
    .sort((a, b) => (recentVisits.get(b.id) ?? 0) - (recentVisits.get(a.id) ?? 0) || (totalVisits.get(b.id) ?? 0) - (totalVisits.get(a.id) ?? 0))
    .slice(0, take);
  if (visited.length >= take) return visited;
  const chosen = new Set(visited.map((store) => store.id));
  const fill = (await getTopStores(take * 2)).filter((store) => !chosen.has(store.id));
  return [...visited, ...fill].slice(0, take);
}
