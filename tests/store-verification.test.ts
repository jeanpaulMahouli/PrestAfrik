import { describe, expect, it } from "vitest";
import { safeFileName, sniffContentType, verificationFormSchema } from "../src/modules/stores/verification-rules";

const bytes = (...values: number[]) => new Uint8Array([...values, ...new Array(16).fill(0)]);

describe("vérification des boutiques", () => {
  it("reconnaît un PDF ou une photo d'après le contenu réel du fichier", () => {
    expect(sniffContentType(bytes(0x25, 0x50, 0x44, 0x46, 0x2d))).toBe("application/pdf");
    expect(sniffContentType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(sniffContentType(bytes(0x89, 0x50, 0x4e, 0x47))).toBe("image/png");
    expect(sniffContentType(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50))).toBe("image/webp");
    // Un fichier HTML renommé en .pdf est refusé.
    expect(sniffContentType(new TextEncoder().encode("<html><script>alert(1)</script>"))).toBeNull();
  });

  it("exige le nom du responsable ; le numéro et le message sont facultatifs", () => {
    expect(verificationFormSchema.safeParse({ legalName: " ", registrationNumber: "", message: "" }).success).toBe(false);
    const ok = verificationFormSchema.parse({ legalName: "  Awa Mbarga ", registrationNumber: "", message: "" });
    expect(ok).toEqual({ legalName: "Awa Mbarga", registrationNumber: null, message: null });
  });

  it("nettoie les noms de fichiers", () => {
    expect(safeFileName("../../etc/passwd")).toBe(".._.._etc_passwd");
    expect(safeFileName("CNI recto.jpg")).toBe("CNI recto.jpg");
    expect(safeFileName("<>")).toBe("document");
  });
});
