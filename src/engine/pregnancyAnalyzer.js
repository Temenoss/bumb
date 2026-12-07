/**
 * Moteur d'analyse grossesse bumb
 * Basé sur les recommandations de l'ANSES, Santé Publique France et la HAS.
 * Retourne un verdict clair : 'autorise' | 'precaution' | 'deconseille' | 'interdit'
 */

const SEVERITY_ORDER = {
  autorise: 0,
  precaution: 1,
  deconseille: 2,
  interdit: 3,
};

export const VERDICT_META = {
  autorise: {
    key: 'autorise',
    label: 'Autorisé',
    headline: 'Bon pour vous et bébé',
    shortDesc: 'Aucun ingrédient à risque identifié pour votre profil.',
    color: '#2E8B57',
    bg: '#EAF6EF',
    border: '#BFE4CE',
  },
  precaution: {
    key: 'precaution',
    label: 'Avec précaution',
    headline: 'Possible sous conditions',
    shortDesc: 'À consommer avec modération ou précautions d’hygiène/cuisson.',
    color: '#B45309',
    bg: '#FEF6E4',
    border: '#F6D99B',
  },
  deconseille: {
    key: 'deconseille',
    label: 'Déconseillé',
    headline: 'Mieux vaut l’éviter',
    shortDesc: 'Contient un élément déconseillé pendant la grossesse ou pour votre profil.',
    color: '#C2410C',
    bg: '#FFF0E6',
    border: '#FBC9A8',
  },
  interdit: {
    key: 'interdit',
    label: 'Interdit',
    headline: 'À éviter pendant la grossesse',
    shortDesc: 'Risque avéré pour le bébé (listériose, toxoplasmose, alcool, etc.).',
    color: '#DC2626',
    bg: '#FEECEC',
    border: '#F7BDBD',
  },
};

const HARD_COOKED_CHEESES = [
  'comte', 'comté', 'emmental', 'gruyere', 'gruyère', 'parmesan', 'parmigiano',
  'beaufort', 'abondance', 'appenzeller', 'cantal', 'gouda', 'cheddar', 'pâte pressée cuite', 'pate pressee cuite'
];

const SOFT_RISKY_CHEESES = [
  'camembert', 'brie', 'roquefort', 'reblochon', 'mont d\'or', 'munster', 'maroilles',
  'bleu d\'auvergne', 'gorgonzola', 'coulommiers', 'pont-l\'évêque', 'pont l\'eveque',
  'livarot', 'époisses', 'epoisses', 'saint-marcellin', 'saint-nectaire', 'bûche de chèvre',
  'fromage au lait cru', 'lait cru'
];

function normalize(str = '') {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function hasAny(haystack, keywords) {
  return keywords.some((kw) => haystack.includes(normalize(kw)));
}

/**
 * Analyse un produit alimentaire selon le profil grossesse de l'utilisatrice.
 * @param {object} product
 * @param {object} profile
 */
export function analyzeForPregnancy(product, profile) {
  const safeProfile = {
    toxoImmune: false,
    gestationalDiabetes: false,
    trimester: 2,
    allergies: [],
    ...profile,
  };

  const fullText = normalize(
    [
      product.name || '',
      product.category || '',
      product.ingredients || '',
      ...(product.categoriesTags || []),
    ].join(' ')
  );
  const ingredientsText = normalize(product.ingredients || '');
  const allergens = (product.allergensTags || []).map(normalize);
  const additives = (product.additivesTags || []).map(normalize);
  const nutriments = product.nutriments || {};

  const alerts = [];
  const positives = [];
  const tips = [];
  const alternatives = [];

  const addAlert = (severity, title, reason, icon) => {
    alerts.push({ severity, title, reason, icon });
  };

  // 1. ALCOOL (en excluant vinaigre d'alcool et 0.0% sans alcool)
  const cleanedForAlcohol = fullText
    .replace(/vinaigre d['’]alcool/g, '')
    .replace(/sans alcool/g, '')
    .replace(/0[.,]0\s*%/g, '');
  if (
    hasAny(cleanedForAlcohol, [
      'alcool', 'vin rouge', 'vin blanc', 'vin de marsala', 'marsala', 'rhum',
      'kirsch', 'cognac', 'whisky', 'vodka', 'liqueur', 'grand marnier', 'armagnac',
      'champagne', 'cidre', 'biere', 'bière', 'calvados'
    ])
  ) {
    addAlert(
      'interdit',
      'Présence d’alcool',
      'Zéro alcool pendant toute la grossesse : même en petite quantité (desserts, sauces), l’alcool traverse la barrière placentaire.',
      '🍷'
    );
    alternatives.push('Dessert fruité pasteurisé (compote, salade de fruits lavés)', 'Boisson 0,0 % certifiée sans alcool');
  }

  // 2. FROMAGES AU LAIT CRU & PÂTES MOLLES
  const isHardCookedCheese = hasAny(fullText, HARD_COOKED_CHEESES);
  const isPasteurized = hasAny(fullText, ['lait pasteurise', 'pasteurise']);
  const isRawMilk = hasAny(fullText, ['lait cru', 'raw-milk-cheeses']);
  const isSoftCheese = hasAny(fullText, SOFT_RISKY_CHEESES) || hasAny(fullText, ['soft-cheeses', 'pate molle', 'croute fleurie', 'persille']);

  if (isHardCookedCheese) {
    positives.push('Fromage à pâte pressée cuite : la cuisson du caillé et l’affinage éliminent le risque de listériose.');
    tips.push('Retirez systématiquement la croûte avant de déguster.');
  } else if (isRawMilk || (isSoftCheese && !isPasteurized)) {
    addAlert(
      'interdit',
      'Fromage au lait cru ou pâte molle à risque',
      'Risque élevé de listériose (bactérie Listeria monocytogenes), dangereuse pour le fœtus.',
      '🧀'
    );
    alternatives.push('Comté, Emmental, Gruyère ou Parmesan (pâte pressée cuite, sans croûte)', 'Fromage frais pasteurisé industriel (St Môret, Philadelphia, mozzarella pasteurisée)');
  } else if (isSoftCheese && isPasteurized) {
    addAlert(
      'precaution',
      'Fromage à pâte molle (même pasteurisé)',
      'Même au lait pasteurisé, les pâtes molles à croûte fleurie restent plus sensibles à la listériose : privilégiez les fromages cuits au four (> 70 °C) ou à pâte dure.',
      '🧀'
    );
  }

  // 3. POISSONS CRUS, FUMÉS, COQUILLAGES CRUS
  if (
    hasAny(fullText, [
      'saumon fume', 'truite fumee', 'poisson fume', 'smoked-fishes', 'smoked-salmons',
      'sushi', 'sashimi', 'maki', 'tarama', 'huitre', 'coquillage cru', 'carpaccio de poisson', 'ceviche'
    ])
  ) {
    addAlert(
      'interdit',
      'Poisson cru ou fumé',
      'Les poissons crus ou fumés à froid peuvent héberger la bactérie Listeria ou des parasites.',
      '🍣'
    );
    alternatives.push('Saumon ou maquereau bien cuit à cœur au four (excellent apport en Oméga-3 DHA)', 'Sardines en conserve cuites');
  }

  // 4. POISSONS PRÉDATEURS (MERCURE)
  if (hasAny(fullText, ['espadon', 'requin', 'marlin', 'siki', 'lamproie'])) {
    addAlert(
      'interdit',
      'Poisson prédateur très riche en mercure',
      'L’ANSES recommande d’éviter totalement l’espadon, le marlin, le siki et le requin pendant la grossesse (méthylmercure).',
      '🦈'
    );
    alternatives.push('Saumon cuit, sardines, maquereau ou colin (faible teneur en mercure)');
  } else if (hasAny(fullText, ['thon', 'tunas', 'bonite', 'lotte', 'raie', 'dorade'])) {
    addAlert(
      'precaution',
      'Poisson à limiter (mercure)',
      'Le thon peut accumuler du méthylmercure : limitez sa consommation à 1 portion (≈ 150 g) par semaine maximum.',
      '🐟'
    );
    positives.push('Bonne source de protéines et d’Oméga-3 si consommé occasionnellement.');
  }

  // 5. CHARCUTERIES, RILLETTES, PÂTÉS, VIANDES CRUES
  if (
    hasAny(fullText, [
      'saucisson', 'jambon cru', 'chorizo', 'coppa', 'pancetta', 'viande des grisons',
      'rillettes', 'pate de campagne', 'pate en croute', 'foie gras', 'tartare', 'carpaccio',
      'boudin', 'rosette', 'cured-sausages'
    ])
  ) {
    const toxoNote = safeProfile.toxoImmune
      ? 'Risque de listériose (même si vous êtes immunisée contre la toxoplasmose).'
      : 'Double risque : listériose ET toxoplasmose (vous êtes indiquée non immunisée).';
    addAlert(
      'interdit',
      'Charcuterie crue, rillettes ou pâté',
      toxoNote,
      '🥩'
    );
    alternatives.push('Jambon blanc cuit pré-emballé sans nitrites (consommé rapidement après ouverture)', 'Blanc de poulet ou de dinde bien cuit à cœur');
  }

  // 6. ŒUFS CRUS
  if (
    hasAny(fullText, [
      'oeuf cru', 'oeufs crus', 'oeufs frais crus', 'jaune d\'oeuf cru',
      'tiramisu', 'mayonnaise maison', 'mousse au chocolat artisanale', 'oeuf a la coque'
    ])
  ) {
    addAlert(
      'interdit',
      'Présence d’œuf cru ou peu cuit',
      'Risque de salmonellose. Consommez uniquement des préparations à base d’œufs pasteurisés ou bien cuits.',
      '🥚'
    );
    alternatives.push('Crème dessert ou flan industriel pasteurisé', 'Mayonnaise industrielle en tube/bocal (œufs pasteurisés)');
  }

  // 7. FOIE / EXCÈS DE VITAMINE A
  if (hasAny(fullText, ['foie de veau', 'foie de volaille', 'foie de porc', 'foie de morue', 'mousse de foie'])) {
    addAlert(
      'interdit',
      'Teneur très élevée en vitamine A (rétinol)',
      'L’excès de vitamine A d’origine animale présente un risque pour le développement embryonnaire.',
      '⚠️'
    );
    alternatives.push('Viande rouge ou volaille bien cuite à cœur pour l’apport en fer');
  }

  // 8. BOISSONS ÉNERGISANTES & CAFÉINE
  if (hasAny(fullText, ['energy-drinks', 'boisson energisante', 'taurine', 'red bull', 'monster energy', 'guarana'])) {
    addAlert(
      'interdit',
      'Boisson énergisante (caféine + taurine)',
      'Formellement déconseillée pendant la grossesse par l’ANSES (effets cardiovasculaires et excitants pour le fœtus).',
      '⚡'
    );
    alternatives.push('Eau pétillante au citron frais', 'Infusion rooibos (sans théine) ou jus 100 % fruits dilué');
  } else if (hasAny(fullText, ['cafeine', 'cafe expresso', 'cafe', 'cola', 'matcha', 'the noir', 'the vert'])) {
    addAlert(
      'precaution',
      'Contient de la caféine / théine',
      'Ne dépassez pas 200 mg de caféine par jour au total (environ 2 tasses de café ou 3 tasses de thé).',
      '☕'
    );
  }

  // 9. RÉGLISSE
  if (hasAny(fullText, ['reglisse', 'licorice', 'glycyrrhizine'])) {
    addAlert(
      'deconseille',
      'Extrait de réglisse (glycyrrhizine)',
      'La glycyrrhizine peut favoriser l’hypertension maternelle et perturber le développement fœtal : à éviter.',
      '🍬'
    );
    alternatives.push('Bonbons aux fruits sans réglisse', 'Infusion verveine, camomille ou menthe douce');
  }

  // 10. SOJA / PHYTOESTROGÈNES
  if (
    hasAny(fullText, ['soy-milks', 'jus de soja', 'boisson au soja', 'tofu', 'steak de soja', 'yaourt au soja']) ||
    (hasAny(fullText, ['soja']) && !hasAny(ingredientsText, ['lecithine de soja', 'lecithines (soja)']))
  ) {
    addAlert(
      'precaution',
      'Soja (phytoestrogènes)',
      'L’ANSES recommande de limiter les aliments à base de soja à 1 portion maximum par jour pendant la grossesse.',
      '🌱'
    );
  }

  // 11. CRUDITÉS / SALADES EN SACHET (DYNAMIQUE SELON TOXOPLASMOSE)
  if (hasAny(fullText, ['salads', 'crudites', 'mache', 'salade en sachet', 'jeunes pousses', 'fresh-vegetables'])) {
    if (!safeProfile.toxoImmune) {
      addAlert(
        'precaution',
        'Vigilance Toxoplasmose (Non immunisée)',
        'Même « lavée et prête à l’emploi », relavez soigneusement cette salade à grande eau claire (ou avec un filet de vinaigre blanc) avant consommation.',
        '🥗'
      );
    } else {
      positives.push('Vous êtes immunisée toxoplasmose : un rinçage classique à l’eau claire suffit pour éliminer terre et pesticides.');
    }
    positives.push('Riche en folates (vitamine B9) et fibres, précieux pendant la grossesse.');
  }

  // 12. NITRITES & ADDITIFS CONTROVERSÉS
  const hasNitrites = additives.some((a) => /e249|e250|e251|e252/.test(a)) || hasAny(ingredientsText, ['e250', 'e252', 'nitrite', 'nitrate']);
  if (hasNitrites) {
    addAlert(
      'deconseille',
      'Additifs nitrités (E249–E252)',
      'Conservateurs controversés à limiter fortement, en particulier pendant la grossesse.',
      '🧪'
    );
  }
  const hasSweeteners = additives.some((a) => /e950|e951|e952|e954|e955/.test(a)) || hasAny(ingredientsText, ['aspartame', 'acesulfame', 'sucralose']);
  if (hasSweeteners) {
    addAlert(
      'precaution',
      'Édulcorants intenses',
      'Aucun bénéfice nutritionnel démontré pendant la grossesse : à consommer avec modération.',
      '🧪'
    );
  }

  // 13. SUCRES & DIABÈTE GESTATIONNEL (DYNAMIQUE SELON PROFIL)
  const sugars = typeof nutriments.sugars_100g === 'number' ? nutriments.sugars_100g : null;
  if (sugars !== null) {
    if (safeProfile.gestationalDiabetes && sugars >= 15) {
      addAlert(
        'deconseille',
        `Très riche en sucres (${sugars.toFixed(1)} g / 100 g)`,
        'Votre profil indique un diabète gestationnel : ce produit risque de provoquer un pic glycémique important.',
        '🩸'
      );
      alternatives.push('Yaourt nature entier avec quelques amandes ou framboises', 'Flocons d’avoine complets ou pain complet');
    } else if (safeProfile.gestationalDiabetes && sugars >= 8) {
      addAlert(
        'precaution',
        `Teneur en sucres à surveiller (${sugars.toFixed(1)} g / 100 g)`,
        'Avec un diabète gestationnel, associez ce produit à des fibres/protéines et contrôlez la portion.',
        '🩸'
      );
    } else if (sugars >= 28) {
      addAlert(
        'precaution',
        `Produit très sucré (${sugars.toFixed(1)} g / 100 g)`,
        'Sans danger infectieux pour bébé, mais à savourer en petite quantité pour limiter les pics glycémiques.',
        '🍬'
      );
    }
  }

  // 14. ALLERGIES PERSONNELLES DU PROFIL
  const allergyMap = {
    gluten: { label: 'Gluten', tags: ['gluten', 'wheat', 'ble', 'avoine', 'orge', 'seigle'] },
    lactose: { label: 'Lait / Lactose', tags: ['milk', 'lait', 'lactose', 'creme', 'mascarpone', 'beurre'] },
    nuts: { label: 'Fruits à coque', tags: ['nuts', 'noisette', 'amande', 'noix', 'pistache', 'cajou'] },
    peanuts: { label: 'Arachides', tags: ['peanuts', 'arachide', 'cacahuete'] },
    eggs: { label: 'Œufs', tags: ['eggs', 'oeuf'] },
  };

  for (const allergyKey of safeProfile.allergies || []) {
    const def = allergyMap[allergyKey];
    if (!def) continue;
    const matchedTag = allergens.some((a) => def.tags.some((t) => a.includes(t)));
    const matchedIng = hasAny(ingredientsText, def.tags);
    if (matchedTag || matchedIng) {
      addAlert(
        'interdit',
        `Allergène détecté : ${def.label}`,
        `Ce produit contient ou peut contenir « ${def.label} », renseigné dans vos allergies personnelles.`,
        '🚨'
      );
    }
  }

  // 15. POINTS POSITIFS NUTRITIONNELS GROSSESSE
  if (typeof nutriments.calcium_100g === 'number' && nutriments.calcium_100g >= 0.12) {
    positives.push('Bonne source de calcium : essentiel pour la construction osseuse de bébé.');
  }
  if (typeof nutriments.fiber_100g === 'number' && nutriments.fiber_100g >= 2) {
    positives.push('Apport intéressant en fibres : aide à prévenir la constipation de grossesse.');
  }
  if (typeof nutriments.proteins_100g === 'number' && nutriments.proteins_100g >= 10) {
    positives.push('Riche en protéines, utiles à la croissance tissulaire du fœtus.');
  }
  if (isPasteurized && !alerts.some((a) => a.severity === 'interdit')) {
    positives.push('Produit pasteurisé : sécurité microbiologique adaptée à la grossesse.');
  }

  // Conseil personnalisé selon le trimestre
  if (safeProfile.trimester === 1) {
    tips.push('1er trimestre : privilégiez les aliments riches en vitamine B9 (légumes verts bien lavés, légumineuses) et bien hydratés.');
  } else if (safeProfile.trimester === 2) {
    tips.push('2e trimestre : pensez au duo fer + vitamine C ainsi qu’au calcium (3 produits laitiers pasteurisés/jour).');
  } else {
    tips.push('3e trimestre : les Oméga-3 DHA (poissons gras bien cuits) soutiennent le développement cérébral de bébé.');
  }

  // Détermination du verdict global (pire sévérité)
  let worst = 'autorise';
  for (const a of alerts) {
    if (SEVERITY_ORDER[a.severity] > SEVERITY_ORDER[worst]) {
      worst = a.severity;
    }
  }

  // Calcul d'un score lisible sur 100 (style Yuka, orienté sécurité grossesse)
  let score = 96;
  if (worst === 'interdit') {
    score = Math.max(5, 18 - (alerts.length - 1) * 5);
  } else if (worst === 'deconseille') {
    score = Math.max(28, 42 - (alerts.length - 1) * 6);
  } else if (worst === 'precaution') {
    score = Math.max(55, 72 - (alerts.length - 1) * 7);
  } else {
    if (positives.length >= 2) score = 95;
    else if (positives.length === 1) score = 90;
    else score = 86;
  }

  // Déduplication des alternatives
  const uniqueAlternatives = [...new Set(alternatives)];

  return {
    verdict: VERDICT_META[worst],
    score,
    alerts,
    positives,
    tips,
    alternatives: uniqueAlternatives,
    profileSnapshot: safeProfile,
  };
}
