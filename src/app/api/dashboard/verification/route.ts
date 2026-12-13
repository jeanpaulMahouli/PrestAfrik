import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { createRateLimiter } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/request-guards";
import { auth } from "@/modules/auth/server";
import { hasPermission } from "@/modules/auth/permissions";
import { getStoreContext } from "@/modules/stores/context";
import {
  maxVerificationDocumentBytes,
  maxVerificationDocuments,
  maxVerificationTotalBytes,
  safeFileName,
  sniffContentType,
  verificationFormSchema,
} from "@/modules/stores/verification-rules";

export const runtime = "nodejs";

// « Vérifier ma boutique » : envoi du formulaire et des documents légaux (PDF ou photos).
// Route plutôt qu'action serveur : les documents dépassent la taille permise aux actions (3 Mo).
// Les documents sont gardés en base, jamais publics ; seule l'administration peut les ouvrir.
const limiter = createRateLimiter({ limit: 5, windowMs: 60 * 60_000 });

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail("Requête refusée.", 403);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return fail("Votre session a expiré. Reconnectez-vous pour continuer.", 401);
  const { store, membership } = await getStoreContext();
  if (!hasPermission(membership.role, "store.manage")) return fail("Seuls le propriétaire et les gestionnaires peuvent faire vérifier la boutique.", 403);
  if (!limiter.consume(store.id).allowed) return fail("Trop d’envois en peu de temps. Réessayez dans une heure.", 429);

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > maxVerificationTotalBytes + 256 * 1024) return fail("Vos documents sont trop lourds : 10 Mo au total au plus.", 413);

  const current = await prisma.store.findUnique({
    where: { id: store.id },
    select: { verifiedAt: true, verifications: { where: { status: "PENDING" }, select: { id: true }, take: 1 } },
  });
  if (current?.verifiedAt) return fail("Votre boutique est déjà vérifiée.", 409);
  if (current?.verifications.length) return fail("Une demande est déjà en cours de vérification.", 409);

  const form = await request.formData().catch(() => null);
  if (!form) return fail("Envoi invalide.");
  const fields = verificationFormSchema.safeParse({
    legalName: form.get("legalName") ?? "",
    registrationNumber: form.get("registrationNumber") ?? "",
    message: form.get("message") ?? "",
  });
  if (!fields.success) return fail(fields.error.issues[0]?.message ?? "Formulaire incomplet.");

  const files = form.getAll("documents").filter((entry): entry is File => entry instanceof File && entry.size > 0);
  if (!files.length) return fail("Joignez au moins un document (pièce d’identité ou registre de commerce).");
  if (files.length > maxVerificationDocuments) return fail(`${maxVerificationDocuments} documents au plus.`);
  let total = 0;
  const documents: { fileName: string; contentType: string; size: number; data: Buffer }[] = [];
  for (const file of files) {
    if (file.size > maxVerificationDocumentBytes) return fail(`« ${safeFileName(file.name)} » dépasse 4 Mo.`);
    total += file.size;
    if (total > maxVerificationTotalBytes) return fail("Vos documents sont trop lourds : 10 Mo au total au plus.");
    const data = Buffer.from(await file.arrayBuffer());
    const contentType = sniffContentType(data);
    if (!contentType) return fail(`« ${safeFileName(file.name)} » n’est ni un PDF ni une photo (JPG, PNG, WebP).`);
    documents.push({ fileName: safeFileName(file.name), contentType, size: data.length, data });
  }

  await prisma.storeVerification.create({
    data: {
      storeId: store.id,
      submittedById: session.user.id,
      legalName: fields.data.legalName,
      registrationNumber: fields.data.registrationNumber,
      message: fields.data.message,
      documents: { create: documents },
    },
  });
  revalidatePath("/dashboard/boutique/verification");
  revalidatePath("/admin/marketplace");
  return NextResponse.json({ ok: true });
}
