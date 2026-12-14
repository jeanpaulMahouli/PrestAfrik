"use client";

import Link from "next/link";
import { MagicWand } from "@/components/ui/icons";
import { startTransition, useActionState, useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { PhotoManager, type ExistingPhoto, type PhotoSummary, type PhotoUploader } from "@/components/catalog/photo-manager";
import { AiRequestError, requestAiSuggestion, type AiCreditsInfo, type AiSuggestion } from "@/components/catalog/product-assistant";
import { ProductVariantsEditor, type VariantDraft } from "@/components/catalog/product-variants-editor";
import { ListingFields, productWording, type ListingValues } from "@/components/catalog/product-wording";
import type { ListingMode } from "@/modules/catalog/listing";
import { AiBadge } from "@/components/ui/ai-badge";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { useFormPersistence } from "@/components/ui/use-form-persistence";
import { SubmitButton } from "@/components/ui/submit-button";
import { saveProduct, type ActionResult } from "@/modules/catalog/actions";
import { formatFcfa } from "@/lib/format";
import { cleanAmountInput, discountPercent, validAmount } from "@/modules/catalog/product-notices";

export type ProductFormValues = {
  id?: string;
  updatedAt?: string;
  name: string;
  description: string;
  categoryId: string;
  priceXaf: string;
  promotionalPriceXaf: string;
  sku: string;
  availability: "AVAILABLE" | "SOLD_OUT" | "PREORDER";
  trackInventory: boolean;
  stockQuantity: string;
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  isFeatured: boolean;
  photos: ExistingPhoto[];
  optionName: string;
  variants: VariantDraft[];
  /** Univers Immobilier : vente ou location et caractéristiques du bien. */
  listing?: ListingValues;
};

type ProductFormProps = {
  values: ProductFormValues;
  categories: { id: string; name: string }[];
  /** Carte « Zone sensible » (archivage, suppression), affichée en modification. */
  sidePanel?: ReactNode;
  /** Assistant IA disponible (clé Claude configurée sur le serveur). */
  aiEnabled?: boolean;
  /** Crédits IA restants de la boutique (null si l'assistant n'est pas disponible). */
  aiCredits?: AiCreditsInfo | null;
  /** Biens immobiliers : « rent » (locations et réservations) ou « sale » (vente, dans le Shopping). */
  listingMode?: ListingMode | null;
};

const formId = "product-form";

/** Retire espaces, points et lettres pendant la saisie d'un montant (« 15 000 » devient « 15000 »). */
function cleanAmount(event: FormEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const cleaned = cleanAmountInput(input.value);
  if (cleaned !== input.value) input.value = cleaned;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <span className="v-field-error" id={id} role="alert">{message}</span> : null;
}

const plural = (count: number) => (count > 1 ? "s" : "");

/**
 * Formulaire produit (maquette « Ajout produit ») : quatre cartes et rien d'autre.
 * 1. Photos et bouton IA · 2. Nom, description, catégorie (carte rose de l'IA) ·
 * 3. Prix et variantes · 4. Stock et visibilité (publié ou brouillon).
 * La catégorie se tape librement : une catégorie existante est reprise, sinon elle est créée.
 */
export function ProductForm({ values, categories, sidePanel, aiEnabled = false, aiCredits = null, listingMode = null }: ProductFormProps) {
  const words = productWording;
  const listId = useId();
  const [credits, setCredits] = useState(aiCredits);
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveProduct, null);
  const [dirty, setDirty] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const categoryRef = useRef<HTMLInputElement>(null);

  const [trackInventory, setTrackInventory] = useState(values.trackInventory);
  const [status, setStatus] = useState<"ACTIVE" | "DRAFT">(values.status === "DRAFT" ? "DRAFT" : "ACTIVE");
  const [price, setPrice] = useState(values.priceXaf);
  const [promo, setPromo] = useState(values.promotionalPriceXaf);

  // Description remplie par l'IA : l'éditeur est remonté (key) avec la nouvelle valeur.
  const [descriptionValue, setDescriptionValue] = useState(values.description);
  const [descriptionKey, setDescriptionKey] = useState(0);
  const [photoSummary, setPhotoSummary] = useState<PhotoSummary>({ previewUrls: values.photos.map((photo) => photo.previewUrl), uploading: false, count: values.photos.length });
  // Photos envoyées seulement au clic sur « Publier / Enregistrer » ou sur le bouton IA (jamais avant).
  const uploaderRef = useRef<PhotoUploader>(null);
  const [sendingPhotos, setSendingPhotos] = useState(false);
  const [photoUploadError, setPhotoUploadError] = useState("");
  // Champs remplis par l'IA (baguette au bout du champ, retirée dès que le vendeur y touche).
  const [aiMarks, setAiMarks] = useState({ name: false, description: false });
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiFilled, setAiFilled] = useState(false);

  const onPhotosChange = useCallback((summary: PhotoSummary) => setPhotoSummary(summary), []);

  const outOfCredits = credits !== null && credits.total <= 0;
  const canAskAi = photoSummary.count > 0 && !photoSummary.uploading && !outOfCredits;

  /** Envoie les photos encore sur le téléphone. Renvoie la liste à enregistrer, ou null si un envoi a échoué. */
  async function sendPendingPhotos() {
    if (!uploaderRef.current) return { serialized: null, previewUrls: photoSummary.previewUrls };
    setSendingPhotos(true);
    setPhotoUploadError("");
    try {
      const result = await uploaderRef.current.uploadPending();
      if (!result.ok) {
        setPhotoUploadError("Une photo n’a pas pu être envoyée. Vérifiez votre connexion, puis réessayez.");
        document.getElementById("product-photos")?.scrollIntoView({ behavior: "smooth", block: "center" });
        return null;
      }
      return result;
    } finally {
      setSendingPhotos(false);
    }
  }
  const priceValue = validAmount(price);
  const promoValue = validAmount(promo);
  const discount = discountPercent(price, promo);
  const initialCategory = categories.find((category) => category.id === values.categoryId)?.name ?? "";
  const isEdit = Boolean(values.id);
  const archived = values.status === "ARCHIVED";

  // Un seul appel à l'IA, uniquement sur demande du vendeur (nom, description et catégorie).
  async function askAi() {
    if (!canAskAi || aiLoading) return;
    setAiLoading(true);
    setAiError("");
    setAiFilled(false);
    try {
      const sent = await sendPendingPhotos();
      if (!sent) return;
      const result = await requestAiSuggestion({ photos: sent.previewUrls, name: nameRef.current?.value ?? "" });
      if (result.credits) setCredits(result.credits);
      applySuggestion({ name: result.name, description: result.description, category: result.category });
    } catch (error) {
      if (error instanceof AiRequestError && error.credits) setCredits(error.credits);
      setAiError(error instanceof Error ? error.message : "L’IA n’a pas pu répondre. Réessayez.");
    } finally {
      setAiLoading(false);
    }
  }

  function applySuggestion(applied: AiSuggestion) {
    if (nameRef.current && applied.name) nameRef.current.value = applied.name;
    if (applied.description) {
      setDescriptionValue(applied.description);
      setDescriptionKey((key) => key + 1);
    }
    if (categoryRef.current && applied.category) categoryRef.current.value = applied.category;
    setAiMarks({ name: Boolean(applied.name), description: Boolean(applied.description) });
    setAiFilled(true);
    setDirty(true);
    nameRef.current?.focus({ preventScroll: true });
    document.getElementById("product-info")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  useFormPersistence(formRef, values.id ? `produit:${values.id}` : null);
  useEffect(() => {
    if (values.id) return;
    try {
      // Ancienne saisie d'un nouveau produit, gardée par les versions précédentes.
      sessionStorage.removeItem("prestafrik:formulaire:produit:nouveau");
    } catch {
      // Stockage indisponible : rien à effacer.
    }
  }, [values.id]);

  const errors = state && !state.ok ? state.error.fields ?? {} : {};
  const invalid = (name: string) => (errors[name] ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {});
  const categoryError = errors.categoryId ?? errors.newCategory;

  useEffect(() => {
    if (!state || state.ok) return;
    setDirty(true);
    // Après un refus du serveur, amène le vendeur sur le premier champ à corriger.
    const first = document.querySelector<HTMLElement>(`[form="${formId}"][aria-invalid="true"], #${formId} [aria-invalid="true"]`);
    first?.scrollIntoView({ behavior: "smooth", block: "center" });
    first?.focus({ preventScroll: true });
  }, [state]);

  useEffect(() => {
    if (!dirty || pending) return;
    // Évite la perte de saisie (brief §5.1).
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, pending]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    // Envoi manuel : contrairement à <form action>, la saisie n'est pas effacée en cas d'erreur.
    event.preventDefault();
    if (sendingPhotos || pending) return;
    const form = event.currentTarget;
    // Les photos partent maintenant, et seulement maintenant.
    const sent = await sendPendingPhotos();
    if (!sent) return;
    const data = new FormData(form);
    if (sent.serialized !== null) data.set("photos", sent.serialized);
    // Catégorie tapée : celle de la boutique qui porte ce nom, sinon une nouvelle catégorie.
    const typed = String(data.get("categoryName") ?? "").trim();
    const existing = categories.find((category) => category.name.localeCompare(typed, "fr", { sensitivity: "base" }) === 0);
    data.delete("categoryName");
    data.set("categoryId", existing?.id ?? "");
    data.set("newCategory", existing ? "" : typed);
    setDirty(false);
    startTransition(() => action(data));
  }

  const saveLabel = isEdit ? "Enregistrer" : status === "DRAFT" ? "Enregistrer le brouillon" : "Publier le produit";
  const actions = (className: string) => (
    <div className={className}>
      <Link className="btn btn-secondary" href="/dashboard/produits">Annuler</Link>
      <SubmitButton className="btn btn-primary" form={formId} loading={pending || sendingPhotos} pendingLabel={sendingPhotos ? "Envoi des photos…" : "Enregistrement…"}>
        {saveLabel}
      </SubmitButton>
    </div>
  );

  return (
    <div className="pe">
      <div className="pe-header">
        <h1 className="v-page-title pe-title">{isEdit ? values.name || "Modifier le produit" : words.newTitle}</h1>
      </div>

      {state && !state.ok && (
        <p className="v-banner v-banner-danger" role="alert">
          {state.error.message}
          {state.error.code === "CONFLICT" && (
            <>
              {" "}
              <a href="">Recharger la page</a>
            </>
          )}
        </p>
      )}

      <form className="pe-grid" id={formId} noValidate onChange={() => setDirty(true)} onSubmit={submit} ref={formRef}>
        {values.id && <input name="productId" type="hidden" value={values.id} />}
        {values.updatedAt && <input name="expectedUpdatedAt" type="hidden" value={values.updatedAt} />}

        {/* 1. Photos, puis le bouton IA. */}
        <section aria-label="Photos" className="pe-card" id="product-photos">
          <PhotoManager deferUpload error={photoUploadError || errors.photos} initialPhotos={values.photos} onPhotosChange={onPhotosChange} studio uploaderRef={uploaderRef}>
            {aiEnabled && (
              <div className="pe-ai">
                <button className={`btn-ai-gradient${aiLoading ? " is-loading" : ""}`} disabled={!canAskAi || aiLoading} onClick={askAi} type="button">
                  {aiLoading ? (
                    "L’IA regarde vos photos…"
                  ) : outOfCredits ? (
                    "Plus de crédits IA ce mois-ci"
                  ) : (
                    <>
                      Remplir la description avec l’IA
                      {credits && (
                        <small>
                          ({credits.total} crédit{plural(credits.total)} restant{plural(credits.total)})
                        </small>
                      )}
                    </>
                  )}
                </button>
                {aiError && <p className="v-field-error" role="alert">{aiError}</p>}
                {aiFilled && !aiError && (
                  <p className="pe-ai-done" role="status">
                    C’est rempli. Relisez et modifiez si besoin.
                  </p>
                )}
              </div>
            )}
          </PhotoManager>
        </section>

        {/* 2. Ce que le client lit : nom, description, catégorie (la carte de l'IA). */}
        <section aria-label="Informations du produit" className="pe-card pe-card-ai" id="product-info">
          <AiBadge className="pe-card-badge" size={40} />
          <label className="pe-field">
            <span className="pe-label">{words.nameLabel}</span>
            <span className={`field-with-adornment${aiMarks.name ? " has-adornment" : ""}`}>
              <input
                defaultValue={values.name}
                id="product-name"
                maxLength={120}
                name="name"
                onInput={() => aiMarks.name && setAiMarks((marks) => ({ ...marks, name: false }))}
                placeholder={words.namePlaceholder}
                ref={nameRef}
                required
                {...invalid("name")}
              />
              {aiMarks.name && (
                <span className="field-adornment" title="Écrit par l’IA">
                  <MagicWand aria-hidden="true" size={20} weight="fill" />
                  <span className="visually-hidden">Nom proposé par l’IA</span>
                </span>
              )}
            </span>
            <FieldError id="name-error" message={errors.name} />
          </label>
          <RichTextEditor
            adornment={
              aiMarks.description ? (
                <span title="Écrit par l’IA">
                  <MagicWand aria-hidden="true" size={20} weight="fill" />
                  <span className="visually-hidden">Description proposée par l’IA</span>
                </span>
              ) : null
            }
            defaultValue={descriptionValue}
            describedBy={errors.description ? "description-error" : undefined}
            invalid={Boolean(errors.description)}
            key={descriptionKey}
            label={words.descriptionLabel}
            name="description"
            onUserEdit={() => {
              setDirty(true);
              if (aiMarks.description) setAiMarks((marks) => ({ ...marks, description: false }));
            }}
            placeholder={words.descriptionPlaceholder}
          />
          <FieldError id="description-error" message={errors.description} />
          <label className="pe-field">
            <span className="pe-label">
              Catégorie <span className="pe-hint">(ex : smartphone, pagne, robe…)</span>
            </span>
            <input
              aria-describedby={categoryError ? "category-error" : undefined}
              aria-invalid={categoryError ? true : undefined}
              autoComplete="off"
              defaultValue={initialCategory}
              id="product-category"
              list={listId}
              maxLength={80}
              name="categoryName"
              ref={categoryRef}
            />
            <datalist id={listId}>
              {categories.map((category) => (
                <option key={category.id} value={category.name} />
              ))}
            </datalist>
            <FieldError id="category-error" message={categoryError} />
          </label>
        </section>

        {listingMode && (
          <div className="pe-wide">
            <ListingFields errors={errors} formId={formId} mode={listingMode} values={values.listing ?? { listingType: "", pricePeriod: "", details: null }} />
          </div>
        )}

        {/* 3. Prix et variantes. */}
        <section aria-label="Prix" className="pe-card">
          <div className="pe-row-3">
            <label className="pe-field">
              <span className="pe-label">{listingMode === "rent" ? "Loyer ou prix de la nuit (FCFA)" : "Prix (FCFA)"}</span>
              <input defaultValue={values.priceXaf} id="product-price" inputMode="numeric" name="priceXaf" onChange={(event) => setPrice(event.target.value)} onInput={cleanAmount} placeholder="15000" required {...invalid("priceXaf")} />
              <FieldError id="priceXaf-error" message={errors.priceXaf} />
            </label>
            <label className="pe-field">
              <span className="pe-label">Prix promotionnel (facultatif)</span>
              <input defaultValue={values.promotionalPriceXaf} inputMode="numeric" name="promotionalPriceXaf" onChange={(event) => setPromo(event.target.value)} onInput={cleanAmount} {...invalid("promotionalPriceXaf")} />
              <FieldError id="promotionalPriceXaf-error" message={errors.promotionalPriceXaf} />
            </label>
            <label className="pe-field">
              <span className="pe-label">Référence (facultative)</span>
              <input defaultValue={values.sku} maxLength={40} name="sku" {...invalid("sku")} />
              <FieldError id="sku-error" message={errors.sku} />
            </label>
          </div>
          {priceValue && discount !== null && promoValue && (
            <p aria-live="polite" className="pe-price-preview">
              Vos clients verront <strong>{formatFcfa(promoValue)}</strong> <s>{formatFcfa(priceValue)}</s> <span className="price-preview-badge">−{discount} %</span>
            </p>
          )}
          {words.showVariants && (
            <div className="pe-variants">
              <ProductVariantsEditor error={errors.variants} initialOptionName={values.optionName} initialVariants={values.variants} />
            </div>
          )}
        </section>

        {/* 4. Stock et visibilité. */}
        <section aria-label="Stock et visibilité" className="pe-card pe-side">
          <h2 className="pe-card-title">Stock</h2>
          {words.showStock && (
            <label className="pe-switch">
              <input checked={trackInventory} name="trackInventory" onChange={(event) => setTrackInventory(event.target.checked)} type="checkbox" />
              <span aria-hidden="true" className="pe-switch-track" />
              Je compte mon stock
            </label>
          )}
          {words.showStock && trackInventory ? (
            <label className="pe-field">
              <span className="pe-label">Quantité disponible</span>
              <input defaultValue={values.stockQuantity} inputMode="numeric" name="stockQuantity" placeholder="0" {...invalid("stockQuantity")} />
              <FieldError id="stockQuantity-error" message={errors.stockQuantity} />
              <span className="pe-hint">À 0, le produit s’affiche « Épuisé » tout seul.</span>
              {/* Avec le stock compté, la disponibilité suit la quantité (sauf commande à l'avance). */}
              <input name="availability" type="hidden" value={values.availability === "PREORDER" ? "PREORDER" : "AVAILABLE"} />
            </label>
          ) : (
            <fieldset className="pe-choices">
              <legend className="visually-hidden">Disponibilité</legend>
              {(
                [
                  ["AVAILABLE", words.availability[0]],
                  ["SOLD_OUT", words.availability[1]],
                  ["PREORDER", words.availability[2]],
                ] as const
              ).map(([value, label]) => (
                <label className="pe-chip" key={value}>
                  <input defaultChecked={values.availability === value} name="availability" type="radio" value={value} />
                  {label}
                </label>
              ))}
            </fieldset>
          )}

          <h2 className="pe-card-title">Visibilité</h2>
          {archived ? (
            <p className="pe-hint">Produit archivé : il est caché de votre boutique.</p>
          ) : (
            <fieldset className="pe-visibility">
              <legend className="visually-hidden">Visibilité du produit</legend>
              <label className={`pe-option${status === "ACTIVE" ? " is-checked" : ""}`}>
                <input checked={status === "ACTIVE"} name="status" onChange={() => setStatus("ACTIVE")} type="radio" value="ACTIVE" />
                <span>
                  <strong>Publié</strong>
                  Vos clients le voient dans la boutique.
                </span>
              </label>
              <label className={`pe-option${status === "DRAFT" ? " is-checked" : ""}`}>
                <input checked={status === "DRAFT"} name="status" onChange={() => setStatus("DRAFT")} type="radio" value="DRAFT" />
                <span>
                  <strong>Brouillon</strong>
                  Caché pour l’instant, à finir plus tard.
                </span>
              </label>
            </fieldset>
          )}
          <label className="pe-check">
            <input defaultChecked={values.isFeatured} name="isFeatured" type="checkbox" />
            Mettre en avant dans la boutique
          </label>
        </section>
      </form>

      {/* Hors du formulaire : la zone sensible a ses propres formulaires (archiver, supprimer). */}
      {sidePanel && <div className="pe-danger">{sidePanel}</div>}

      {actions("v-sticky-actions pe-bottom-actions")}
    </div>
  );
}
