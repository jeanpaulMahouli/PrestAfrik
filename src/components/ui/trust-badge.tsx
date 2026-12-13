import { BadgeCheck } from "@/components/ui/icons";

/**
 * Badge « Boutique de confiance » : la boutique a été vérifiée par l'équipe PrestAfrik (documents légaux).
 * `compact` : l'icône seule (cartes produit), le texte restant lu par les lecteurs d'écran.
 */
export function TrustBadge({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  return (
    <span className={`trust-badge${compact ? " trust-badge--compact" : ""} ${className}`.trim()} title="Boutique vérifiée par PrestAfrik">
      <BadgeCheck aria-hidden="true" size={compact ? 15 : 17} weight="fill" />
      <span className={compact ? "visually-hidden" : undefined}>Boutique de confiance</span>
    </span>
  );
}
