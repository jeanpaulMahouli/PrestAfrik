"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAdminAction, requirePlatformAdmin } from "@/modules/admin/context";
import { clearShopCache } from "@/modules/marketplace/shop";
import { notifyStoreTeam } from "@/modules/notifications/vendor";

// Administration → Marketplace → Boutiques de confiance : valider ou refuser une demande « Vérifier ma
// boutique », ou donner / retirer directement la confiance. Le badge apparaît sur tous les produits de la boutique.

const listPath = "/admin/marketplace";
const idSchema = z.string().min(10).max(40).regex(/^[a-z0-9]+$/);

function back(message: string, kind: "succes" | "erreur" = "succes"): never {
  redirect(`${listPath}?onglet=confiance&${kind}=${encodeURIComponent(message)}`);
}

function refresh() {
  clearShopCache();
  revalidatePath(listPath);
  revalidatePath("/nos-boutiques");
  revalidatePath("/dashboard/boutique/verification");
}

const trustedNotice = {
  kind: "NEWS" as const,
  title: "Votre boutique est vérifiée",
  body: "Le badge « Boutique de confiance » s’affiche maintenant sur tous vos produits.",
  url: "/dashboard/boutique/verification",
};

/** Valide une demande : la boutique devient « de confiance ». */
export async function approveStoreVerification(formData: FormData) {
  const admin = await requirePlatformAdmin();
  const id = idSchema.safeParse(formData.get("verificationId"));
  if (!id.success) back("Demande introuvable.", "erreur");
  const request = await prisma.storeVerification.findUnique({ where: { id: id.data }, select: { id: true, status: true, storeId: true, store: { select: { name: true } } } });
  if (!request) back("Demande introuvable.", "erreur");
  if (request.status !== "PENDING") back("Cette demande a déjà été traitée.", "erreur");
  const now = new Date();
  await prisma.$transaction([
    prisma.storeVerification.update({ where: { id: request.id }, data: { status: "APPROVED", reviewedAt: now, reviewNote: null } }),
    prisma.store.update({ where: { id: request.storeId }, data: { verifiedAt: now } }),
  ]);
  await logAdminAction(admin.id, { action: "store.verification.approve", targetType: "store", targetId: request.storeId, storeId: request.storeId });
  await notifyStoreTeam(request.storeId, trustedNotice);
  refresh();
  back(`« ${request.store.name} » est maintenant une boutique de confiance.`);
}

/** Refuse une demande, avec un motif montré au vendeur. */
export async function rejectStoreVerification(formData: FormData) {
  const admin = await requirePlatformAdmin();
  const id = idSchema.safeParse(formData.get("verificationId"));
  if (!id.success) back("Demande introuvable.", "erreur");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 300);
  if (reason.length < 3) back("Indiquez le motif du refus : le vendeur le verra.", "erreur");
  const request = await prisma.storeVerification.findUnique({ where: { id: id.data }, select: { id: true, status: true, storeId: true, store: { select: { name: true } } } });
  if (!request) back("Demande introuvable.", "erreur");
  if (request.status !== "PENDING") back("Cette demande a déjà été traitée.", "erreur");
  await prisma.storeVerification.update({ where: { id: request.id }, data: { status: "REJECTED", reviewedAt: new Date(), reviewNote: reason } });
  await logAdminAction(admin.id, { action: "store.verification.reject", targetType: "store", targetId: request.storeId, storeId: request.storeId, details: { reason } });
  await notifyStoreTeam(request.storeId, {
    kind: "ALERT",
    title: "Vérification de la boutique refusée",
    body: `Motif : ${reason}. Corrigez puis renvoyez votre demande.`,
    url: "/dashboard/boutique/verification",
  });
  refresh();
  back(`Demande de « ${request.store.name} » refusée.`);
}

/** Donne ou retire la confiance sans passer par une demande. */
export async function setStoreTrusted(formData: FormData) {
  const admin = await requirePlatformAdmin();
  const storeId = idSchema.safeParse(formData.get("storeId"));
  if (!storeId.success) back("Boutique introuvable.", "erreur");
  const trusted = formData.get("trusted") === "1";
  const store = await prisma.store.findUnique({ where: { id: storeId.data }, select: { id: true, name: true, verifiedAt: true } });
  if (!store) back("Boutique introuvable.", "erreur");
  if (trusted === Boolean(store.verifiedAt)) back(trusted ? `« ${store.name} » est déjà de confiance.` : `« ${store.name} » n’est pas de confiance.`, "erreur");
  await prisma.store.update({ where: { id: store.id }, data: { verifiedAt: trusted ? new Date() : null } });
  await logAdminAction(admin.id, { action: trusted ? "store.verification.grant" : "store.verification.revoke", targetType: "store", targetId: store.id, storeId: store.id });
  if (trusted) await notifyStoreTeam(store.id, trustedNotice);
  refresh();
  back(trusted ? `« ${store.name} » est maintenant une boutique de confiance.` : `« ${store.name} » n’est plus une boutique de confiance.`);
}
