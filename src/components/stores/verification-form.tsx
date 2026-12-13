"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { FileText, Trash2, Upload } from "@/components/ui/icons";
import { shrinkImageForUpload } from "@/lib/client-image";
import { isVerificationContentType, maxVerificationDocumentBytes, maxVerificationDocuments } from "@/modules/stores/verification-rules";

const kb = (size: number) => (size >= 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(1).replace(".", ",")} Mo` : `${Math.max(1, Math.round(size / 1024))} Ko`);

/**
 * Formulaire « Vérifier ma boutique » : nom du responsable, numéro RCCM / NIU (facultatif), documents légaux
 * (PDF ou photos, réduites dans le navigateur avant l'envoi), puis un message facultatif.
 */
export function VerificationForm({ defaultLegalName = "" }: { defaultLegalName?: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function addFiles(list: FileList | null) {
    if (!list) return;
    setError(null);
    const next = [...files];
    for (const file of Array.from(list)) {
      if (next.length >= maxVerificationDocuments) {
        setError(`${maxVerificationDocuments} documents au plus.`);
        break;
      }
      if (!isVerificationContentType(file.type)) {
        setError(`« ${file.name} » : envoyez un PDF ou une photo (JPG, PNG, WebP).`);
        continue;
      }
      // Photo de téléphone : réduite avant l'envoi (le texte reste lisible).
      const ready = file.type.startsWith("image/") ? await shrinkImageForUpload(file, { width: 1800, height: 1800 }, 0.85) : file;
      if (ready.size > maxVerificationDocumentBytes) {
        setError(`« ${file.name} » dépasse 4 Mo.`);
        continue;
      }
      next.push(ready);
    }
    setFiles(next);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!files.length) {
      setError("Joignez au moins un document : pièce d’identité ou registre de commerce.");
      return;
    }
    const data = new FormData(event.currentTarget);
    data.delete("picker");
    for (const file of files) data.append("documents", file, file.name);
    setSending(true);
    setError(null);
    try {
      const response = await fetch("/api/dashboard/verification", { method: "POST", body: data });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "L’envoi a échoué. Réessayez.");
        return;
      }
      router.refresh();
    } catch {
      setError("Connexion interrompue. Vérifiez votre réseau, puis réessayez.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="verif-form" onSubmit={submit}>
      <label className="v-field">
        <span>Nom du responsable ou de l’entreprise</span>
        <input autoComplete="name" defaultValue={defaultLegalName} maxLength={120} minLength={2} name="legalName" required />
      </label>
      <label className="v-field">
        <span>
          Numéro RCCM ou NIU <span className="v-muted">(facultatif)</span>
        </span>
        <input maxLength={60} name="registrationNumber" placeholder="Ex. RC/DLA/2024/B/1234" />
      </label>

      <div className="v-field">
        <span>Documents légaux</span>
        <p className="v-field-help">Pièce d’identité du responsable (CNI ou passeport), et si vous l’avez, le registre de commerce. PDF ou photo, {maxVerificationDocuments} documents au plus.</p>
        {files.length > 0 && (
          <ul className="verif-files">
            {files.map((file, index) => (
              <li key={`${file.name}-${index}`}>
                <FileText aria-hidden="true" size={18} />
                <span>{file.name}</span>
                <small>{kb(file.size)}</small>
                <button aria-label={`Retirer ${file.name}`} className="icon-button" onClick={() => setFiles(files.filter((_, i) => i !== index))} type="button">
                  <Trash2 aria-hidden="true" size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {files.length < maxVerificationDocuments && (
          <button className="btn btn-secondary verif-add" onClick={() => inputRef.current?.click()} type="button">
            <Upload aria-hidden="true" size={18} /> {files.length ? "Ajouter un autre document" : "Importer un document"}
          </button>
        )}
        <input accept="application/pdf,image/jpeg,image/png,image/webp" hidden multiple name="picker" onChange={(event) => void addFiles(event.target.files)} ref={inputRef} type="file" />
      </div>

      <label className="v-field">
        <span>
          Message pour l’équipe <span className="v-muted">(facultatif)</span>
        </span>
        <textarea maxLength={500} name="message" rows={3} />
      </label>

      {error && (
        <p className="v-banner v-banner-danger" role="alert">
          {error}
        </p>
      )}
      <div className="verif-actions">
        <button className="btn btn-primary" disabled={sending} type="submit">
          {sending ? "Envoi…" : "Envoyer ma demande"}
        </button>
      </div>
    </form>
  );
}
