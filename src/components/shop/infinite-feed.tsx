"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ShopProductCard } from "@/components/shop/product-card";
import type { ShopProduct } from "@/modules/marketplace/shop";

/**
 * « Tous les produits » : grille qui se prolonge toute seule. En arrivant en bas, la page qui suit le dernier
 * produit reçu est chargée (route /api/marketplace/produits). Chaque produit n'apparaît qu'une fois ; quand le
 * dernier produit de la marketplace est affiché, le chargement s'arrête définitivement.
 */
export function InfiniteFeed({ initial, initialCursor }: { initial: ShopProduct[]; initialCursor: string | null }) {
  const [products, setProducts] = useState(initial);
  // Repère du dernier produit reçu ; null : tout est affiché, plus aucune requête.
  const [cursor, setCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const seen = useRef(new Set(initial.map((product) => product.id)));
  const busy = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(async () => {
    if (busy.current || !cursor) return;
    busy.current = true;
    setLoading(true);
    setFailed(false);
    try {
      const response = await fetch(`/api/marketplace/produits?apres=${encodeURIComponent(cursor)}`);
      if (!response.ok) throw new Error(String(response.status));
      const data = (await response.json()) as { products: ShopProduct[]; nextCursor: string | null };
      const fresh = data.products.filter((product) => !seen.current.has(product.id));
      fresh.forEach((product) => seen.current.add(product.id));
      if (fresh.length) setProducts((current) => [...current, ...fresh]);
      // Le repère doit avancer : sinon on arrête (jamais de boucle sur la même page).
      setCursor(data.nextCursor && data.nextCursor !== cursor ? data.nextCursor : null);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [cursor]);

  useEffect(() => {
    const target = sentinel.current;
    if (!target || !cursor || failed) return;
    // Chargé un peu avant d'arriver tout en bas : le défilement ne s'arrête pas.
    const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && void loadMore(), { rootMargin: "800px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [cursor, failed, loadMore]);

  return (
    <>
      <ul className="sx-more-grid">
        {products.map((product) => (
          <li key={product.id}>
            <ShopProductCard product={product} />
          </li>
        ))}
      </ul>
      <div aria-live="polite" className="sx-feed-foot" ref={sentinel}>
        {loading && (
          <span className="sx-feed-loading">
            <span aria-hidden="true" className="sx-feed-spinner" /> Chargement des produits…
          </span>
        )}
        {failed && (
          <button className="sx-btn sx-btn-primary" onClick={() => void loadMore()} type="button">
            Réessayer
          </button>
        )}
        {!cursor && !failed && products.length > shopFeedEndThreshold && <span className="sx-feed-end">Vous avez vu tous les produits.</span>}
      </div>
    </>
  );
}

/** Le message de fin n'apparaît que si le visiteur a fait défiler au moins une page. */
const shopFeedEndThreshold = 24;
