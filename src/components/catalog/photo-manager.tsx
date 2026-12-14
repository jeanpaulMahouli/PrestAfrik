"use client";

import { ChevronLeft, ChevronRight, ImageIcon } from "@/components/ui/icons";
import { useEffect, useId, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import { useRestorableValue } from "@/components/ui/use-form-persistence";
import { shrinkImageForUpload } from "@/lib/client-image";
import { uuid } from "@/lib/uuid";

// Gestion des photos produit (brief §6.4) : 5 photos au maximum, réorganisation (glisser ou boutons),
// texte alternatif, suppression. Envoi immédiat de chaque fichier, ou, avec deferUpload, seulement quand le
// vendeur valide (bouton d'action) : la photo est affichée tout de suite depuis le téléphone, sans rien envoyer.
export type ExistingPhoto = { id: string; previewUrl: string; alt: string };

type PhotoItem = {
  uid: string;
  id?: string;
  key?: string;
  previewUrl?: string;
  alt: string;
  /** pending : choisie, affichée depuis le téléphone, pas encore envoyée (deferUpload). */
  status: "ready" | "pending" | "uploading" | "error";
  /** Fichier en attente d'envoi (deferUpload). */
  file?: File;
  progress: number;
  error?: string;
  fileName?: string;
};

const maxPhotos = 5;
const maxBytes = 5 * 1024 * 1024;
const acceptedTypes = ["image/jpeg", "image/jpg", "image/pjpeg", "image/png", "image/webp"];
const acceptedExtensions = /\.(?:jpe?g|jfif|png|webp)$/i;

/** Certains navigateurs (Windows sans codec WebP, fichiers venus d'une messagerie) ne donnent pas le type : on regarde alors l'extension. Le serveur vérifie le contenu réel. */
function isAcceptedImage(file: File) {
  return file.type ? acceptedTypes.includes(file.type.toLowerCase()) : acceptedExtensions.test(file.name);
}

function uploadPhoto(uploadUrl: string, file: File, onProgress: (value: number) => void) {
  return new Promise<{ key: string; previewUrl: string }>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", uploadUrl);
    request.responseType = "json";
    request.upload.onprogress = (event) => event.lengthComputable && onProgress(Math.round((event.loaded / event.total) * 100));
    request.onload = () => {
      const body = request.response as { key?: string; previewUrl?: string; error?: string } | null;
      if (request.status === 201 && body?.key && body.previewUrl) resolve({ key: body.key, previewUrl: body.previewUrl });
      else reject(new Error(body?.error ?? "L’envoi a échoué. Réessayez."));
    };
    request.onerror = () => reject(new Error("Connexion interrompue pendant l’envoi. Réessayez."));
    const data = new FormData();
    data.append("photo", file);
    request.send(data);
  });
}

/** uploadUrl : adresse d'envoi (par défaut, le catalogue de la boutique ; l'assistant de création en fournit une autre). */
export type PhotoSummary = { previewUrls: string[]; uploading: boolean; /** Photos choisies, envoyées ou non. */ count: number };

/** Envoi des photos en attente (deferUpload), appelé par le bouton d'action du formulaire. */
export type PhotoUploader = {
  /** Envoie les photos en attente, deux à la fois. Renvoie la liste à enregistrer, ou ok: false si un envoi a échoué. */
  uploadPending: () => Promise<{ ok: boolean; serialized: string; previewUrls: string[] }>;
};

type SerializedPhoto = { id?: string; key?: string; alt: string; previewUrl?: string };
const serialize = (items: PhotoItem[]) =>
  items.filter((photo) => photo.status === "ready").map((photo): SerializedPhoto => ({ id: photo.id, key: photo.key, alt: photo.alt.trim(), previewUrl: photo.previewUrl }));

/** Photo de téléphone (4 à 10 Mo) réduite avant l'envoi : le serveur n'en garde de toute façon que 1 600 px au plus. */
const shrinkForUpload = (file: File) => shrinkImageForUpload(file, { width: 1600, height: 1600 }, 0.88).catch(() => file);

/**
 * onPhotosChange : appelé à chaque changement (photos prêtes, dans l'ordre, et envoi en cours).
 * hero : la photo principale est affichée en grand au-dessus des autres.
 * studio : maquette « Ajout produit » : grande case principale à gauche, 4 cases « + » à droite,
 * consignes et bouton IA (children) dessous.
 */
export function PhotoManager({
  initialPhotos,
  error,
  uploadUrl = "/api/dashboard/produits/photos",
  onPhotosChange,
  hero = false,
  studio = false,
  deferUpload = false,
  uploaderRef,
  children,
}: {
  initialPhotos: ExistingPhoto[];
  error?: string;
  uploadUrl?: string;
  onPhotosChange?: (summary: PhotoSummary) => void;
  hero?: boolean;
  studio?: boolean;
  /** Photos envoyées seulement à l'appel de uploaderRef.uploadPending() (bouton d'action du formulaire). */
  deferUpload?: boolean;
  uploaderRef?: Ref<PhotoUploader>;
  children?: ReactNode;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<PhotoItem[]>(
    initialPhotos.map((photo) => ({ uid: photo.id, id: photo.id, previewUrl: photo.previewUrl, alt: photo.alt, status: "ready", progress: 100 })),
  );
  const [dragging, setDragging] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const kept = photos.filter((photo) => photo.status !== "error");
  const remaining = maxPhotos - kept.length;
  // previewUrl n'est pas utilisé par le serveur : il sert à réafficher les photos après une actualisation.
  const serialized = JSON.stringify(serialize(photos));

  const uploading = photos.some((photo) => photo.status === "uploading");
  const photosRef = useRef(photos);
  photosRef.current = photos;
  // Aperçus locaux (blob) libérés quand le composant disparaît.
  useEffect(() => () => photosRef.current.forEach((photo) => photo.file && photo.previewUrl?.startsWith("blob:") && URL.revokeObjectURL(photo.previewUrl)), []);
  const onPhotosChangeRef = useRef(onPhotosChange);
  onPhotosChangeRef.current = onPhotosChange;
  useEffect(() => {
    const previewUrls = photos.filter((photo) => photo.status === "ready" && photo.previewUrl).map((photo) => photo.previewUrl!);
    onPhotosChangeRef.current?.({ previewUrls, uploading, count: photos.filter((photo) => photo.status !== "error").length });
  }, [serialized, uploading, photos]);

  // Saisie gardée (useFormPersistence) : on signale chaque changement de la liste, et on accepte la liste restaurée.
  const hiddenRef = useRef<HTMLInputElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    hiddenRef.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [serialized]);
  useRestorableValue(hiddenRef, (restored) => {
    try {
      const items = JSON.parse(restored) as { id?: string; key?: string; alt?: string; previewUrl?: string }[];
      setPhotos(
        items
          .filter((item) => item.previewUrl && (item.id || item.key))
          .slice(0, maxPhotos)
          .map((item) => ({ uid: item.id ?? item.key!, id: item.id, key: item.key, previewUrl: item.previewUrl, alt: item.alt ?? "", status: "ready", progress: 100 })),
      );
    } catch {
      // Valeur illisible : on garde la liste actuelle.
    }
  });

  const update = (uid: string, patch: Partial<PhotoItem>) =>
    setPhotos((current) => current.map((photo) => (photo.uid === uid ? { ...photo, ...patch } : photo)));

  function addFiles(files: FileList | File[]) {
    const list = [...files];
    if (!list.length) return;
    const slots = maxPhotos - photos.filter((photo) => photo.status !== "error").length;
    if (slots <= 0) {
      setNotice("Vous avez atteint la limite de 5 photos par produit.");
      return;
    }
    setNotice(list.length > slots ? `Seules ${slots} photo${slots > 1 ? "s ont" : " a"} été ajoutée${slots > 1 ? "s" : ""} : 5 photos au maximum par produit.` : "");
    for (const file of list.slice(0, slots)) {
      const uid = uuid();
      const item: PhotoItem = { uid, alt: "", status: "uploading", progress: 0, fileName: file.name };
      if (!isAcceptedImage(file)) {
        setPhotos((current) => [...current, { ...item, status: "error", error: "Format refusé : JPG, PNG ou WebP uniquement." }]);
        continue;
      }
      if (file.size > maxBytes) {
        setPhotos((current) => [...current, { ...item, status: "error", error: "Photo trop lourde : 5 Mo maximum." }]);
        continue;
      }
      if (deferUpload) {
        // Affichée tout de suite depuis le téléphone ; envoyée seulement au clic sur le bouton d'action.
        setPhotos((current) => [...current, { ...item, status: "pending", file, previewUrl: URL.createObjectURL(file) }]);
        continue;
      }
      setPhotos((current) => [...current, item]);
      uploadPhoto(uploadUrl, file, (progress) => update(uid, { progress }))
        .then(({ key, previewUrl }) => update(uid, { key, previewUrl, status: "ready", progress: 100 }))
        .catch((uploadError: Error) => update(uid, { status: "error", error: uploadError.message }));
    }
  }

  useImperativeHandle(uploaderRef, () => ({
    async uploadPending() {
      const snapshot = photosRef.current.filter((photo) => photo.status !== "error");
      const results = new Map<string, PhotoItem>();
      const queue = snapshot.filter((photo) => photo.status === "pending" && photo.file);
      // Deux envois à la fois au plus : le serveur n'est jamais submergé.
      const worker = async () => {
        for (let photo = queue.shift(); photo; photo = queue.shift()) {
          const current = photo;
          update(current.uid, { status: "uploading", progress: 0, error: undefined });
          try {
            const ready = await shrinkForUpload(current.file!);
            const { key, previewUrl } = await uploadPhoto(uploadUrl, ready, (progress) => update(current.uid, { progress }));
            if (current.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(current.previewUrl);
            const done: PhotoItem = { ...current, key, previewUrl, status: "ready", progress: 100, file: undefined };
            results.set(current.uid, done);
            update(current.uid, { key, previewUrl, status: "ready", progress: 100, file: undefined });
          } catch (uploadError) {
            // La photo reste affichée et en attente : un nouveau clic la renverra.
            update(current.uid, { status: "pending", progress: 0, error: uploadError instanceof Error ? uploadError.message : "L’envoi a échoué. Réessayez." });
            results.set(current.uid, { ...current, status: "pending" });
          }
        }
      };
      await Promise.all([worker(), worker()]);
      const final = snapshot.map((photo) => results.get(photo.uid) ?? photo);
      const list = serialize(final);
      return {
        ok: final.every((photo) => photo.status === "ready"),
        serialized: JSON.stringify(list),
        previewUrls: list.flatMap((photo) => (photo.previewUrl ? [photo.previewUrl] : [])),
      };
    },
  }));

  function move(from: number, to: number) {
    if (to < 0 || to >= photos.length || from === to) return;
    setPhotos((current) => {
      const next = [...current];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }

  /** Contenu d'une case photo : image, progression ou erreur, et bouton pour la retirer. */
  const tileBody = (photo: PhotoItem, index: number) => (
    <>
      {photo.previewUrl ? (
        <>
          {/* Aperçu servi par /media, ou local (blob) tant que la photo n'est pas envoyée. */}
          <img alt={photo.alt || `Photo ${index + 1}`} src={photo.previewUrl} />
          {photo.status === "uploading" && (
            <span className="photo-progress photo-progress--over">
              <span aria-label={`Envoi : ${photo.progress} %`} className="photo-progress-bar" role="progressbar" aria-valuemax={100} aria-valuemin={0} aria-valuenow={photo.progress}>
                <span style={{ width: `${photo.progress}%` }} />
              </span>
            </span>
          )}
          {photo.status === "pending" && photo.error && (
            <span className="photo-pending-error" role="alert">
              Non envoyée
            </span>
          )}
        </>
      ) : photo.status === "uploading" ? (
        <span className="photo-progress">
          <small>Envoi…</small>
          <span aria-label={`Envoi : ${photo.progress} %`} className="photo-progress-bar" role="progressbar" aria-valuemax={100} aria-valuemin={0} aria-valuenow={photo.progress}>
            <span style={{ width: `${photo.progress}%` }} />
          </span>
        </span>
      ) : (
        <span className="photo-error" role="alert">
          {photo.error}
        </span>
      )}
      {photo.status !== "uploading" && (
        <button
          aria-label={photo.status === "error" ? "Retirer ce fichier" : `Retirer la photo ${index + 1}`}
          className="photo-remove"
          onClick={() => (photo.status === "error" ? setPhotos((current) => current.filter((item) => item.uid !== photo.uid)) : setConfirmRemove(photo.uid))}
          type="button"
        >
          ✕
        </button>
      )}
      {index > 0 && (photo.status === "ready" || photo.status === "pending") && (
        <button className="photo-make-main" onClick={() => move(index, 0)} type="button">
          Principale
        </button>
      )}
      {confirmRemove === photo.uid && (
        <span className="photo-confirm">
          Retirer cette photo ?
          <span>
            <button className="btn btn-danger btn-sm" onClick={() => { setPhotos((current) => current.filter((item) => item.uid !== photo.uid)); setConfirmRemove(null); }} type="button">
              Retirer
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => setConfirmRemove(null)} type="button">
              Garder
            </button>
          </span>
        </span>
      )}
    </>
  );

  const dragProps = (index: number) => ({
    draggable: photos[index]?.status === "ready" || photos[index]?.status === "pending",
    onDragEnd: () => setDragIndex(null),
    onDragOver: (event: React.DragEvent) => {
      if (dragIndex !== null) event.preventDefault();
    },
    onDragStart: () => setDragIndex(index),
    onDrop: (event: React.DragEvent) => {
      if (dragIndex === null) return;
      event.preventDefault();
      event.stopPropagation();
      move(dragIndex, index);
      setDragIndex(null);
    },
  });

  if (studio) {
    const main = photos[0];
    return (
      <div
        className={`photo-studio${dragging ? " is-dragging" : ""}`}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
        }}
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes("Files")) {
            event.preventDefault();
            setDragging(true);
          }
        }}
        onDrop={(event) => {
          if (!event.dataTransfer.files.length) return;
          event.preventDefault();
          setDragging(false);
          addFiles(event.dataTransfer.files);
        }}
      >
        <input data-restorable="" name="photos" ref={hiddenRef} type="hidden" value={serialized} />
        <input
          accept="image/jpeg,image/png,image/webp"
          className="visually-hidden"
          id={inputId}
          multiple
          onChange={(event) => {
            addFiles(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
          }}
          ref={inputRef}
          tabIndex={-1}
          type="file"
        />
        {main ? (
          <div className={`photo-studio-main is-${main.status}${dragIndex === 0 ? " is-dragged" : ""}`} {...dragProps(0)}>
            {tileBody(main, 0)}
          </div>
        ) : (
          <button className="photo-studio-main photo-studio-drop" onClick={() => inputRef.current?.click()} type="button">
            <ImageIcon aria-hidden="true" size={96} />
            <span className="visually-hidden">Ajouter des photos</span>
          </button>
        )}
        <ol aria-label="Autres photos" className="photo-studio-side">
          {Array.from({ length: maxPhotos - 1 }, (_, slot) => {
            const index = slot + 1;
            const photo = photos[index];
            return (
              <li className={`photo-studio-slot${photo ? ` is-${photo.status}` : ""}${dragIndex === index ? " is-dragged" : ""}`} key={photo?.uid ?? `empty-${slot}`} {...(photo ? dragProps(index) : {})}>
                {photo ? (
                  tileBody(photo, index)
                ) : (
                  <button aria-label="Ajouter une photo" className="photo-studio-add" disabled={remaining <= 0} onClick={() => inputRef.current?.click()} type="button">
                    +
                  </button>
                )}
              </li>
            );
          })}
        </ol>
        <div className="photo-studio-foot">
          <p className="photo-studio-help">
            {kept.length ? "La première photo est la principale." : "Ajoutez une photo pour démarrer."}
            <br />
            Max. 5 photos (5 Mo chacune)
          </p>
          {(notice || error) && <p className="v-field-error" role="alert">{error ?? notice}</p>}
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className="photo-manager">
      <h2 className="v-card-title">
        Photos{" "}
        <span className="v-card-title-meta">
          · {kept.length} sur 5 · 5 photos au maximum
        </span>
      </h2>
      <input data-restorable="" name="photos" ref={hiddenRef} type="hidden" value={serialized} />
      {remaining > 0 && (
        <label
          className={`photo-dropzone ${dragging ? "is-dragging" : ""}`}
          htmlFor={inputId}
          onDragLeave={() => setDragging(false)}
          onDragOver={(event) => {
            if (event.dataTransfer.types.includes("Files")) {
              event.preventDefault();
              setDragging(true);
            }
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            addFiles(event.dataTransfer.files);
          }}
        >
          <strong>Glissez vos photos ici</strong>
          <span>
            ou <span className="v-link-inline">parcourez vos fichiers</span>
          </span>
          <input
            accept="image/jpeg,image/png,image/webp"
            className="visually-hidden"
            id={inputId}
            multiple
            onChange={(event) => {
              addFiles(event.currentTarget.files ?? []);
              event.currentTarget.value = "";
            }}
            ref={inputRef}
            type="file"
          />
        </label>
      )}

      <ol className={`photo-grid ${hero && photos.length ? "has-hero" : ""}`}>
        {photos.map((photo, index) => (
          <li
            className={`photo-tile is-${photo.status} ${dragIndex === index ? "is-dragged" : ""}`}
            draggable={photo.status === "ready"}
            key={photo.uid}
            onDragEnd={() => setDragIndex(null)}
            onDragOver={(event) => {
              if (dragIndex !== null) event.preventDefault();
            }}
            onDragStart={() => setDragIndex(index)}
            onDrop={(event) => {
              event.preventDefault();
              if (dragIndex !== null) move(dragIndex, index);
              setDragIndex(null);
            }}
          >
            <div className="photo-tile-image">
              {photo.previewUrl ? (
                // Aperçu servi par /media ; next/image n'apporte rien sur une miniature provisoire.
                <img alt={photo.alt || `Photo ${index + 1}`} src={photo.previewUrl} />
              ) : photo.status === "uploading" ? (
                <span className="photo-progress">
                  <small>Envoi en cours…</small>
                  <span aria-label={`Envoi : ${photo.progress} %`} className="photo-progress-bar" role="progressbar" aria-valuemax={100} aria-valuemin={0} aria-valuenow={photo.progress}>
                    <span style={{ width: `${photo.progress}%` }} />
                  </span>
                  <small>{photo.progress} %</small>
                </span>
              ) : (
                <span className="photo-error" role="alert">
                  <strong>{photo.fileName}</strong>
                  {photo.error}
                </span>
              )}
              {index === 0 && photo.status === "ready" && <span className="photo-main-badge">Principale</span>}
              {photo.status !== "uploading" && (
                <button
                  aria-label={photo.status === "error" ? "Retirer ce fichier" : `Retirer la photo ${index + 1}`}
                  className="photo-remove"
                  onClick={() => (photo.status === "error" ? setPhotos((current) => current.filter((item) => item.uid !== photo.uid)) : setConfirmRemove(photo.uid))}
                  type="button"
                >
                  ✕
                </button>
              )}
              {confirmRemove === photo.uid && (
                <span className="photo-confirm">
                  Retirer cette photo ?
                  <span>
                    <button className="btn btn-danger btn-sm" onClick={() => { setPhotos((current) => current.filter((item) => item.uid !== photo.uid)); setConfirmRemove(null); }} type="button">
                      Retirer
                    </button>
                    <button className="btn btn-secondary btn-sm" onClick={() => setConfirmRemove(null)} type="button">
                      Garder
                    </button>
                  </span>
                </span>
              )}
            </div>
            {photo.status === "ready" && (
              <div className="photo-tile-tools">
                <input
                  aria-label={`Texte alternatif de la photo ${index + 1}`}
                  maxLength={200}
                  onChange={(event) => update(photo.uid, { alt: event.target.value })}
                  placeholder="Description (facultatif)"
                  value={photo.alt}
                />
                <span>
                  <button aria-label={`Monter la photo ${index + 1}`} disabled={index === 0} onClick={() => move(index, index - 1)} type="button"><ChevronLeft aria-hidden="true" size={16} /></button>
                  <button aria-label={`Descendre la photo ${index + 1}`} disabled={index === photos.length - 1} onClick={() => move(index, index + 1)} type="button"><ChevronRight aria-hidden="true" size={16} /></button>
                </span>
              </div>
            )}
          </li>
        ))}
        {/* Les fichiers en erreur occupent une case : jamais plus de 5 cases au total. */}
        {Array.from({ length: Math.max(0, Math.min(remaining, maxPhotos - photos.length)) }, (_, index) => (
          <li className="photo-tile is-empty" key={`empty-${index}`}>
            <button aria-label="Ajouter une photo" className="photo-add" onClick={() => inputRef.current?.click()} type="button">
              +
            </button>
          </li>
        ))}
      </ol>
      {children}
      <p className="v-field-help">
        5 photos, 5 Mo max. La première est la principale.
      </p>
      {(notice || error) && <p className="v-field-error" role="alert">{error ?? notice}</p>}
    </div>
  );
}
