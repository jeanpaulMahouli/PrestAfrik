import "@/styles/verification.css";
import { VendorShell } from "@/components/layout/vendor-shell";
import { StoreSectionNav } from "@/components/stores/store-section-nav";
import { VerificationForm } from "@/components/stores/verification-form";
import { TrustBadge } from "@/components/ui/trust-badge";
import { formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { requireStorePermission } from "@/modules/stores/context";

export const metadata = { title: "Vérifier ma boutique" };

/**
 * « Vérifier ma boutique » : le vendeur envoie ses documents légaux ; une fois validée par l'équipe, sa
 * boutique devient « de confiance » et le badge s'affiche sur tous ses produits.
 */
export default async function StoreVerificationPage() {
  const { session, store } = await requireStorePermission("store.manage");
  const current = await prisma.store.findUniqueOrThrow({
    where: { id: store.id },
    select: {
      verifiedAt: true,
      verifications: { orderBy: { createdAt: "desc" }, take: 1, select: { status: true, createdAt: true, reviewNote: true, legalName: true } },
    },
  });
  const last = current.verifications[0] ?? null;

  return (
    <VendorShell>
      <StoreSectionNav current="/dashboard/boutique/verification" />
      <div className="v-page-header">
        <div>
          <h1 className="v-page-title">Vérifier ma boutique</h1>
          <p className="v-page-subtitle">Une boutique vérifiée affiche le badge « Boutique de confiance » sur tous ses produits. Vos clients achètent plus sereinement.</p>
        </div>
      </div>

      <section className="v-card verif-card">
        {current.verifiedAt ? (
          <div className="verif-status verif-status--ok">
            <TrustBadge />
            <p>Votre boutique est vérifiée depuis le {formatDate(current.verifiedAt)}. Le badge s’affiche sur tous vos produits.</p>
          </div>
        ) : last?.status === "PENDING" ? (
          <div className="verif-status">
            <strong>Demande en cours de vérification</strong>
            <p>Envoyée le {formatDate(last.createdAt)}. Notre équipe relit vos documents : vous recevrez une notification dès qu’elle aura répondu.</p>
          </div>
        ) : (
          <>
            {last?.status === "REJECTED" && (
              <p className="v-banner v-banner-danger" role="alert">
                Votre dernière demande a été refusée{last.reviewNote ? ` : ${last.reviewNote}` : "."} Corrigez puis renvoyez-la.
              </p>
            )}
            <VerificationForm defaultLegalName={last?.legalName ?? session.user.name ?? ""} />
            <p className="v-small v-muted verif-privacy">Vos documents restent privés : seule l’équipe PrestAfrik peut les consulter, uniquement pour vérifier votre boutique.</p>
          </>
        )}
      </section>
    </VendorShell>
  );
}
