import { NextResponse } from "next/server";
import { getShopFeed, parseFeedCursor } from "@/modules/marketplace/shop";

export const runtime = "nodejs";

/** Fil « Tous les produits » de l'accueil de la marketplace : la page qui suit le repère `apres` (défilement infini). */
export async function GET(request: Request) {
  const cursor = parseFeedCursor(new URL(request.url).searchParams.get("apres"));
  if (!cursor) return NextResponse.json({ products: [], nextCursor: null }, { status: 400 });
  const feed = await getShopFeed(cursor);
  return NextResponse.json(feed, { headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=60" } });
}
