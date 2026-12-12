import { pricingPlans, trialLabel } from "@/config/pricing";

/**
 * Contenu de la landing page : textes, liens, images et témoignages.
 * Modifiez ce fichier pour changer ce qui s'affiche, sans toucher aux composants ni au CSS.
 * Les images sont dans public/landing/ (screens, dashboard, people, logos, icons, emoji).
 */

export type NavLink = { label: string; href: string };

/**
 * Pages désactivées (adresse ajoutée ici) : elles renvoient « page introuvable » et leurs liens disparaissent
 * du menu et du pied de page. Aucun lien ne renvoie vers l'accueil à leur place.
 */
export const disabledPages: ReadonlySet<string> = new Set<string>([]);

const isEnabled = (link: NavLink) => !disabledPages.has(link.href.split("#")[0]);

export const navLinks: NavLink[] = [
  { label: "Accueil", href: "/" },
  { label: "Fonctionnalités", href: "/fonctionnalites" },
  { label: "Tarifs", href: "/tarifs" },
  { label: "À propos", href: "/a-propos" },
  { label: "Démo", href: "/demo" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
].filter(isEnabled);

export const authLinks = {
  login: { label: "Se connecter", href: "/connexion" },
  signup: { label: "Créer ma boutique", href: "/inscription" },
  /** Remplace les deux liens ci-dessus quand le vendeur est déjà connecté. */
  dashboard: { label: "Mon espace", href: "/dashboard" },
};

export const hero = {
  title: "Votre commerce mérite une vitrine à sa hauteur",
  subtitle:
    "Une boutique en ligne professionnelle, prête en 5 minutes depuis votre téléphone. Les commandes arrivent sur WhatsApp, le paiement se fait à la livraison.",
  primaryCta: { label: "Créer ma boutique", href: "/inscription" },
  secondaryCta: { label: "Voir la vidéo (2 min)", href: "#video" },
  phoneScreen: "/landing/screens/hero-boutique-v3.webp",
  /** Petites photos de la carte flottante à gauche du téléphone. */
  community: [
    "/landing/people/vendeur-1.webp",
    "/landing/people/vendeuse-2.webp",
    "/landing/people/vendeur-3.webp",
    "/landing/people/vendeuse-4.webp",
  ],
  quote: {
    name: "Linda",
    photo: "/landing/people/linda.webp",
    text: "J’ai enfin ma propre boutique en ligne, qui répond aux besoins de ma communauté\u00a0!",
  },
};

/**
 * Vidéo de démonstration ouverte par « Voir la démo » (fenêtre par-dessus la page).
 * Collez le lien : YouTube (watch, youtu.be, shorts), Vimeo, ou un fichier .mp4 / .webm.
 * Tant que url est vide, le bouton mène à la page Démo (/demo), qui regroupe les vidéos.
 */
export const demoVideo = {
  url: "",
  title: "Démonstration de PrestAfrik",
};

export type DemoVideo = {
  id: string;
  /** Libellé de l'onglet. */
  label: string;
  title: string;
  /** Lien YouTube, Vimeo ou fichier .mp4 / .webm. Vide : « Vidéo bientôt disponible ». */
  url: string;
  /** Image affichée avant la lecture (sinon la miniature YouTube). */
  poster?: string;
};

/** Page Démo : une vidéo par onglet « Choisissez ce que vous voulez apprendre ». */
export const demoPage = {
  title: "Découvrez PrestAfrik en vidéo",
  subtitle:
    "Créer votre boutique, ajouter vos produits, recevoir vos commandes sur WhatsApp : regardez comment tout fonctionne, à votre rythme. Quelques minutes suffisent pour tout comprendre.",
  chooseTitle: "Choisissez ce que vous voulez apprendre",
  videos: [
    { id: "decouvrir", label: "Découvrir PrestAfrik", title: "Votre boutique, en ligne en 2 minutes", url: "https://youtu.be/mqG-gLXfd5A", poster: "/landing/demo/decouvrir-prestafrik.webp" },
    { id: "commencer", label: "Commencer sa boutique", title: "Commencer sa boutique", url: "" },
    { id: "produits", label: "Gérer ses produits", title: "Gérer ses produits", url: "" },
    { id: "whatsapp", label: "Paramétrer WhatsApp", title: "Paramétrer WhatsApp", url: "" },
  ] satisfies DemoVideo[],
};

export const partners = {
  title: "Ces boutiques vendent déjà avec PrestAfrik",
  findCta: "Visitez notre marketplace",
  /** Nombre de boutiques qui défilent (les plus visitées). */
  count: 20,
};

/** Comparatif de l'accueil : vendre seulement dans les discussions, ou avec une boutique PrestAfrik. */
export const comparison = {
  title: "Vendre seulement sur WhatsApp ou Facebook, ou avec PrestAfrik ?",
  lead: "Vous gardez WhatsApp : PrestAfrik le rend plus simple, plus clair et plus professionnel.",
  beforeTitle: "Seulement WhatsApp / Facebook",
  afterTitle: "Avec PrestAfrik",
  rows: [
    { before: "Vos produits se perdent dans les statuts et les discussions", after: "Un catalogue clair, avec photos, prix et stock, toujours à jour" },
    { before: "Vous répétez les prix et calculez les totaux à la main", after: "Le client voit le total exact, livraison comprise, avant de commander" },
    { before: "Les commandes se mélangent avec les messages personnels", after: "Chaque commande arrive avec le détail : vous confirmez en un message" },
    { before: "Difficile de savoir ce que vous avez vendu ce mois-ci", after: "Commandes, argent reçu et clients fidèles suivis dans un tableau de bord" },
    { before: "Un simple numéro de téléphone pour vous présenter", after: "Un lien et un QR code de boutique à partager partout" },
  ],
};

/** Vidéo de présentation de l'accueil, juste après les boutiques : même vidéo que le premier onglet de la page Démo. */
export const homeVideo = {
  title: "Découvrez PrestAfrik en 2 min",
  subtitle: "Tout savoir sur PrestAfrik, le SaaS qui simplifie votre commerce au quotidien.",
  poster: "/landing/demo/miniature-accueil.webp",
};

export type DashboardFeature = { title: string; lead: string; text: string; image: string; width: number; height: number; alt: string };

/** Fonctionnalités du tableau de bord : une carte par fonction, qui s'empilent au défilement (images dans public/landing/fonctionnalites/). */
export const dashboard: { title: string; subtitle: string; features: DashboardFeature[] } = {
  title: "Tout ce dont votre boutique a besoin, réuni dans un seul tableau de bord",
  subtitle: "Fini le carnet et les captures d’écran : commandes, produits, clients et équipe se gèrent au même endroit, sur ordinateur comme sur téléphone.",
  features: [
    {
      title: "Tableau de bord",
      lead: "Tout ce qui compte, en un coup d’œil.",
      text: "Commandes à valider, argent encaissé, visites, produits épuisés : chaque matin, vous savez où en est votre boutique, sans rien calculer.",
      image: "/landing/fonctionnalites/tableau-de-bord.webp",
      width: 1892,
      height: 902,
      alt: "Page d’accueil du tableau de bord PrestAfrik : commandes, argent encaissé, visites et graphiques",
    },
    {
      title: "Vos produits et articles faciles à gérer",
      lead: "Une photo suffit, l’IA s’occupe du reste.",
      text: "Importez la photo de votre article : l’IA de PrestAfrik propose un nom vendeur, rédige la description et choisit la bonne catégorie. Vous relisez, vous publiez.",
      image: "/landing/fonctionnalites/produits.webp",
      width: 1516,
      height: 716,
      alt: "Formulaire « Ajouter un produit » avec photos et remplissage par l’IA",
    },
    {
      title: "Laissez vos clients parler de vos produits",
      lead: "Vos clients satisfaits vendent pour vous.",
      text: "Après chaque commande, vos clients notent vos articles. Les avis s’affichent sur votre boutique et rassurent les nouveaux acheteurs avant qu’ils commandent.",
      image: "/landing/fonctionnalites/avis-clients.webp",
      width: 1506,
      height: 672,
      alt: "Bloc des avis clients : note moyenne, répartition des notes et commentaire",
    },
    {
      title: "Gérez votre boutique en équipe",
      lead: "Vendez à plusieurs, gardez la main.",
      text: "Invitez vos collaborateurs et donnez à chacun le bon rôle : gestionnaire ou préparateur de commandes. Chacun voit ce dont il a besoin, vous restez propriétaire de tout.",
      image: "/landing/fonctionnalites/equipe.webp",
      width: 1420,
      height: 622,
      alt: "Tableau des droits : propriétaire, gestionnaire et préparateur de commandes",
    },
    {
      title: "Discutez directement avec votre client",
      lead: "Vos clients, en direct, sans intermédiaire.",
      text: "Chaque commande arrive sur votre WhatsApp avec le détail et le total. Vous confirmez en un message, le client paie à la livraison : zéro commission sur vos ventes.",
      image: "/landing/fonctionnalites/whatsapp.webp",
      width: 1575,
      height: 1080,
      alt: "",
    },
  ],
};

export const clientSide = {
  title: "Côté client : simple, rapide, adapté",
  subtitle:
    "Vos clients achètent depuis leur téléphone, et votre boutique est faite pour ça. Pas d’application à télécharger, pas de paiement en ligne : ils commandent simplement et paient à la livraison, en toute confiance.",
  steps: [
    // Écrans seuls (sans cadre) : le téléphone est dessiné en CSS autour.
    { label: "Votre boutique", image: "/landing/client/boutique.webp", width: 720, height: 1558 },
    { label: "Détail produit", image: "/landing/client/detail.webp", width: 720, height: 1558 },
    { label: "Commande en 1 minute", image: "/landing/client/commande.webp", width: 720, height: 1558 },
    { label: "Suivi rapide", image: "/landing/client/suivi.webp", width: 720, height: 1558 },
  ],
  cta: { label: "Créer ma boutique", href: "/inscription" },
};

export type Testimonial = { name: string; role: string; photo: string; text: string; rating: number };

/** Témoignages fictifs : remplacez les textes et les photos (public/landing/people/) par de vrais retours clients. */
export const testimonials: { title: string; items: Testimonial[] } = {
  title: "Des histoires vraies, issues de boutiques réelles",
  items: [
    {
      name: "Awa Mbarga",
      role: "Fondatrice, Mboa Style · Douala",
      photo: "/landing/people/vendeuse-4.webp",
      text: "Avant, je notais tout dans un cahier. Maintenant les commandes arrivent sur WhatsApp avec le bon montant, et je vois chaque soir ce que j’ai encaissé.",
      rating: 5,
    },
    {
      name: "Christian Tchoupo",
      role: "Gérant, BestShop · Yaoundé",
      photo: "/landing/people/vendeur-3.webp",
      text: "Mes clients commandent sans créer de compte et paient à la livraison. En un mois, j’ai reçu deux fois plus de commandes qu’avant.",
      rating: 5,
    },
    {
      name: "Linda Ngo Bassa",
      role: "Créatrice, Linda Beauty · Bafoussam",
      photo: "/landing/people/linda.webp",
      text: "J’ai créé ma boutique en une soirée, depuis mon téléphone. Mes clientes adorent suivre leur commande sans rien installer.",
      rating: 5,
    },
    {
      name: "Samuel Ekane",
      role: "Responsable, Ekane Électro · Limbé",
      photo: "/landing/people/vendeur-1.webp",
      text: "Mon équipe valide les commandes, le livreur voit ses courses : chacun a ses accès et je garde la main sur tout.",
      rating: 5,
    },
    {
      name: "Grâce Fouda",
      role: "Vendeuse, Mama Pagne · Kribi",
      photo: "/landing/people/vendeuse-2.webp",
      text: "Je partage le lien de ma boutique dans mes statuts WhatsApp et les commandes tombent toutes seules. C’est simple et professionnel.",
      rating: 5,
    },
  ],
};

const fcfa = (amount: number) => `${new Intl.NumberFormat("fr-FR").format(amount)} FCFA`;

export const faq = {
  title: "Questions fréquentes",
  items: [
    {
      question: "Qu’est-ce que PrestAfrik ?",
      answer:
        "PrestAfrik est une plateforme qui permet aux commerçants du Cameroun et de la zone CEMAC de créer leur boutique en ligne en quelques minutes. Vos clients choisissent leurs articles, commandent sans créer de compte, vous recevez la commande sur WhatsApp et ils paient à la livraison.",
    },
    {
      question: "Combien coûte PrestAfrik ?",
      // Montants lus dans config/pricing.ts : la FAQ suit toujours la page Tarifs.
      answer: `${trialLabel}. Ensuite : ${pricingPlans.map((plan) => `${plan.name} à ${fcfa(plan.monthlyXaf)} par mois (ou ${fcfa(plan.yearlyXaf)} par an)`).join(", ")}. Sans engagement. Pendant le lancement, PrestAfrik reste gratuit. Détail des offres sur la page Tarifs.`,
    },
    {
      question: "Faut-il des compétences techniques ?",
      answer:
        "Non. Si vous savez envoyer une photo sur WhatsApp, vous savez utiliser PrestAfrik. L’assistant vous guide pour créer la boutique, et l’IA vous aide à rédiger le nom et la description de vos produits.",
    },
    {
      question: "Puis-je tout gérer depuis mon téléphone ?",
      answer:
        "Oui. La boutique, les produits, les commandes et l’équipe se gèrent depuis votre téléphone comme depuis un ordinateur. Vous pouvez aussi installer PrestAfrik sur l’écran d’accueil de votre téléphone, comme une application.",
    },
    {
      question: "Mes clients doivent-ils créer un compte ?",
      answer:
        "Non. Vos clients commandent en quelques secondes avec leur nom, leur numéro WhatsApp et leur adresse de livraison. Aucun compte à créer, aucune application à télécharger.",
    },
    {
      question: "Comment mes clients paient-ils ?",
      answer:
        "Ils paient à la livraison, en espèces ou par mobile money, directement au livreur ou en boutique. Aucun paiement en ligne n’est demandé sur votre boutique.",
    },
    {
      question: "Comment fonctionnent les frais de livraison ?",
      answer:
        "Vous définissez vos zones de livraison et un tarif fixe pour chacune. Vos clients choisissent leur zone et voient le total exact avant de commander : pas de mauvaise surprise à la livraison. Le retrait en boutique reste possible.",
    },
    {
      question: "Quelle différence entre le lien wa.me et l’API WhatsApp ?",
      answer:
        "Avec le lien wa.me, aucun compte technique n’est nécessaire : le message est préparé et vous confirmez vous-même sur WhatsApp. Avec l’API WhatsApp, les messages partent automatiquement et leurs statuts sont suivis dans PrestAfrik.",
    },
    {
      question: "Puis-je inviter mon équipe ?",
      answer:
        "Oui. Invitez vos collaborateurs par e-mail et donnez à chacun les droits adaptés : gestionnaire (presque tout, sauf l’équipe et l’abonnement) ou préparateur de commandes (commandes et livraisons). Vous restez propriétaire et gardez la main sur tout.",
    },
  ],
};

export const finalCta = {
  kicker: "Aucun paiement requis",
  title: "Vos prochains clients vous attendent déjà !",
  subtitle: `${trialLabel} pendant le lancement, sans engagement, et vous n’avez besoin d’aucune compétence technique.`,
  primary: { label: "Créer ma boutique", href: "/inscription" },
  secondary: { label: "Réserver une démo", href: "/contact?sujet=demo" },
};

export const footer = {
  tagline: "La boutique en ligne pensée pour vous !",
  columns: [
    { title: "Liens rapides", links: navLinks },
    {
      title: "Ressources",
      links: [
        { label: "Centre d’aide", href: "/aide" },
        { label: "Tarifs", href: "/tarifs" },
        { label: "Marketplace", href: "/nos-boutiques" },
        { label: "Blog", href: "/blog" },
        { label: "Démo guidée", href: "/demo" },
        { label: "Fonctionnalités", href: "/fonctionnalites" },
        { label: "Témoignages", href: "/#temoignages" },
        { label: "Créer ma boutique", href: "/inscription" },
      ].filter(isEnabled),
    },
    {
      title: "Entreprise",
      links: [
        { label: "À propos", href: "/a-propos" },
        { label: "Mentions légales", href: "/legal/mentions-legales" },
        { label: "Contact", href: "/contact" },
        { label: "Confidentialité", href: "/legal/politique-de-confidentialite" },
        { label: "Conditions générales", href: "/legal/conditions-generales" },
        { label: "Conditions de vente", href: "/legal/conditions-de-vente" },
      ].filter(isEnabled),
    },
  ],
  socialTitle: "Réseaux sociaux",
  // Seulement les comptes qui existent (lien réel) ; ouverts dans un nouvel onglet.
  socials: [
    { label: "PrestAfrik sur TikTok", href: "https://www.tiktok.com/@prestafrik1", icon: "/landing/icons/tiktok.svg" },
    { label: "PrestAfrik sur Facebook", href: "https://www.facebook.com/share/19Wt8Ra1nd/", icon: "/landing/icons/facebook.svg" },
    { label: "PrestAfrik sur YouTube", href: "https://www.youtube.com/@prestafrik", icon: "/landing/icons/youtube.svg" },
    { label: "Chaîne WhatsApp « Club des 1000 »", href: "https://whatsapp.com/channel/0029Vb9M5ZPEwEjzoo7OsM3y", icon: "/landing/icons/whatsapp.svg" },
  ],
  copyright: "© 2026 PrestAfrik. Tous droits réservés.",
  madeBy: "Zalam",
  madeByHref: "https://zalam.fr",
};
