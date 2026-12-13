// Boutiques de confiance : règles de la demande « Vérifier ma boutique ».
// Le vendeur remplit un petit formulaire et joint ses documents légaux (PDF ou photo) ; l'équipe PrestAfrik
// les relit puis valide la boutique (badge « Boutique de confiance » sur tous ses produits) ou refuse avec un motif.
// Module sans dépendance serveur : utilisé par le formulaire, la route d'envoi et les tests.

import { z } from "zod";

export const maxVerificationDocuments = 4;
/** Taille d'un document après réduction des photos dans le navigateur. */
export const maxVerificationDocumentBytes = 4 * 1024 * 1024;
export const maxVerificationTotalBytes = 10 * 1024 * 1024;

export const verificationContentTypes = {
  "application/pdf": "PDF",
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/webp": "WebP",
} as const;

export type VerificationContentType = keyof typeof verificationContentTypes;

export const isVerificationContentType = (type: string): type is VerificationContentType => Object.hasOwn(verificationContentTypes, type);

/** Vérifie l'en-tête réel du fichier (et pas seulement son type annoncé). */
export function sniffContentType(bytes: Uint8Array): VerificationContentType | null {
  const starts = (...sig: number[]) => sig.every((value, index) => bytes[index] === value);
  if (starts(0x25, 0x50, 0x44, 0x46)) return "application/pdf"; // %PDF
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
  return null;
}

export const verificationFormSchema = z.object({
  legalName: z.string().trim().min(2, "Indiquez le nom du responsable ou de l’entreprise.").max(120, "120 caractères au plus."),
  registrationNumber: z.string().trim().max(60, "60 caractères au plus.").optional().transform((value) => value || null),
  message: z.string().trim().max(500, "500 caractères au plus.").optional().transform((value) => value || null),
});

/** Nom de fichier affichable et sans chemin. */
export const safeFileName = (name: string) =>
  name
    .replace(/[\\/]/g, "_")
    .replace(/[^\p{L}\p{N}._ -]/gu, "")
    .trim()
    .slice(0, 160) || "document";
