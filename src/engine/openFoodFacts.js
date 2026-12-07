import { DEMO_PRODUCTS } from '../data/demoProducts.js';

const OFF_PRODUCT_API = 'https://world.openfoodfacts.org/api/v2/product';
const OFF_SEARCH_API = 'https://fr.openfoodfacts.org/cgi/search.pl';

function mapOffProduct(raw, barcode) {
  return {
    barcode: String(raw.code || barcode),
    name: raw.product_name_fr || raw.product_name || 'Produit alimentaire',
    brand: raw.brands || 'Marque non renseignée',
    category:
      (raw.categories && raw.categories.split(',')[0]?.trim()) ||
      'Produit alimentaire',
    emoji: '🛒',
    image: raw.image_front_small_url || raw.image_url || null,
    quantity: raw.quantity || '',
    ingredients:
      raw.ingredients_text_fr ||
      raw.ingredients_text ||
      'Liste d’ingrédients non renseignée dans Open Food Facts.',
    categoriesTags: raw.categories_tags || [],
    allergensTags: raw.allergens_tags || [],
    additivesTags: raw.additives_tags || [],
    nutriments: {
      sugars_100g:
        typeof raw.nutriments?.sugars_100g === 'number'
          ? raw.nutriments.sugars_100g
          : null,
      salt_100g:
        typeof raw.nutriments?.salt_100g === 'number'
          ? raw.nutriments.salt_100g
          : null,
      proteins_100g:
        typeof raw.nutriments?.proteins_100g === 'number'
          ? raw.nutriments.proteins_100g
          : null,
      fiber_100g:
        typeof raw.nutriments?.fiber_100g === 'number'
          ? raw.nutriments.fiber_100g
          : null,
      calcium_100g:
        typeof raw.nutriments?.calcium_100g === 'number'
          ? raw.nutriments.calcium_100g
          : null,
    },
    source: 'Open Food Facts',
  };
}

/**
 * Recherche un produit par code-barres : vérifie d'abord la base locale bumb
 * (instantané hors-ligne), puis interroge l'API publique Open Food Facts.
 */
export async function fetchProductByBarcode(barcode) {
  const cleanCode = String(barcode).replace(/\D/g, '');
  if (!cleanCode) throw new Error('Code-barres invalide.');

  const localHit = DEMO_PRODUCTS.find((p) => p.barcode === cleanCode);
  if (localHit) return localHit;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7500);

  try {
    const res = await fetch(
      `${OFF_PRODUCT_API}/${encodeURIComponent(cleanCode)}.json?fields=code,product_name,product_name_fr,brands,categories,categories_tags,ingredients_text,ingredients_text_fr,allergens_tags,additives_tags,nutriments,quantity,image_front_small_url,image_url`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);
    if (!res.ok) throw new Error('Impossible de joindre Open Food Facts.');
    const data = await res.json();
    if (data.status !== 1 || !data.product) {
      return null;
    }
    return mapOffProduct(data.product, cleanCode);
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }
}

/**
 * Recherche textuelle dans la base locale + Open Food Facts France.
 */
export async function searchProductsByName(query) {
  const q = query.trim().toLowerCase();
  if (!q) return DEMO_PRODUCTS;

  const localMatches = DEMO_PRODUCTS.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.barcode.includes(q)
  );

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const url = `${OFF_SEARCH_API}?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=8&fields=code,product_name,product_name_fr,brands,categories,categories_tags,ingredients_text,ingredients_text_fr,allergens_tags,additives_tags,nutriments,quantity,image_front_small_url`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return localMatches;
    const data = await res.json();
    const remote = (data.products || [])
      .filter((p) => p.product_name_fr || p.product_name)
      .map((p) => mapOffProduct(p, p.code));

    const seen = new Set(localMatches.map((p) => p.barcode));
    return [...localMatches, ...remote.filter((r) => !seen.has(r.barcode))];
  } catch {
    return localMatches;
  }
}
