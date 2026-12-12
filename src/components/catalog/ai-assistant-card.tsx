import Link from "next/link";
import { AiBadge } from "@/components/ui/ai-badge";
import type { AiCreditsSummary } from "@/components/catalog/ai-credits-card";

const renewal = (iso: string) => {
  const date = new Date(iso);
  const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", timeZone: "Africa/Douala" }).format(date);
  const month = new Intl.DateTimeFormat("fr-FR", { month: "long", timeZone: "Africa/Douala" }).format(date);
  return `${day === "1" ? "1er" : day} ${month}`;
};

/**
 * Bandeau « L'IA de PrestAfrik vous accompagne » (maquette « ia prestAfrik », pensée pour mobile) :
 * toute la largeur, logo dans son rond à gauche, texte au milieu, bouton à droite. Sur téléphone, le
 * bouton passe dessous. Les crédits n'apparaissent que quand ils sont épuisés.
 */
export function AiAssistantCard({ credits, href = "/dashboard/produits/nouveau" }: { credits: AiCreditsSummary; href?: string }) {
  const empty = credits.total <= 0;
  return (
    <section aria-labelledby="ai-assistant-title" className="ai-assistant-card">
      <AiBadge className="ai-assistant-card-badge" size={52} />
      <div className="ai-assistant-card-text">
        <h2 id="ai-assistant-title">L’IA de PrestAfrik vous accompagne</h2>
        <p>
          {empty
            ? `Crédits IA du mois utilisés : ils reviennent le ${renewal(credits.renewsAt)}.`
            : "Importez une photo : l’IA trouve le nom, rédige la description et choisit la catégorie."}
        </p>
      </div>
      <Link className="btn-ai-gradient" href={href}>
        {empty ? "Ajouter un produit" : "Ajouter un produit avec l’IA"}
      </Link>
    </section>
  );
}
