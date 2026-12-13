import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isPlatformAdmin } from "@/modules/admin/context";
import { auth } from "@/modules/auth/server";

export const runtime = "nodejs";

/** Document légal d'une demande « Vérifier ma boutique » : ouvert seulement par l'administration. */
export async function GET(_request: Request, { params }: { params: Promise<{ documentId: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || !(await isPlatformAdmin(session.user.id))) return new NextResponse("Introuvable.", { status: 404 });
  const { documentId } = await params;
  if (!/^[a-z0-9]{10,40}$/.test(documentId)) return new NextResponse("Introuvable.", { status: 404 });
  const document = await prisma.storeVerificationDocument.findUnique({ where: { id: documentId }, select: { fileName: true, contentType: true, data: true } });
  if (!document) return new NextResponse("Introuvable.", { status: 404 });
  return new NextResponse(new Uint8Array(document.data), {
    headers: {
      "Content-Type": document.contentType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(document.fileName)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      // Un PDF s'ouvre dans le lecteur du navigateur, sans script ni ressource externe.
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
