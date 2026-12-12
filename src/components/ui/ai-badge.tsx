/**
 * Pastille de l'IA PrestAfrik : le logo « intelligence-artificielle » (public/dashboard/ia.webp)
 * dans un rond blanc cerclé du dégradé violet-rose. Décorative.
 */
export function AiBadge({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <span aria-hidden="true" className={`ai-badge ${className}`.trim()} style={{ width: size, height: size, padding: Math.round(size * 0.18) }}>
      {/* Petite image locale déjà optimisée : next/image n'apporte rien ici. */}
      <img alt="" decoding="async" height={size} src="/dashboard/ia.webp" width={size} />
    </span>
  );
}
