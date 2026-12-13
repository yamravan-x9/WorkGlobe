import { useEffect, useState } from 'react';
import { GLOBAL_COUNTRIES_REFERENCE, JOB_CATEGORIES_TAXONOMY } from '../data/taxonomy.ts';
import type { CountryItem, JobCategory } from '../types/workglobe.ts';

interface TaxonomyCache {
  categories: JobCategory[];
  countries: CountryItem[];
  fetchedAt: number;
}

let cachedTaxonomy: TaxonomyCache | null = null;
let inFlightPromise: Promise<TaxonomyCache> | null = null;

async function fetchLiveTaxonomy(): Promise<TaxonomyCache> {
  if (inFlightPromise) return inFlightPromise;
  inFlightPromise = Promise.all([
    fetch('/api/categories').then((r) => (r.ok ? r.json() : { categories: [] })),
    fetch('/api/countries').then((r) => (r.ok ? r.json() : { countries: [] })),
  ])
    .then(([catRes, countryRes]) => {
      const categories =
        Array.isArray(catRes?.categories) && catRes.categories.length > 0
          ? (catRes.categories as JobCategory[])
          : JOB_CATEGORIES_TAXONOMY;
      const countries =
        Array.isArray(countryRes?.countries) && countryRes.countries.length > 0
          ? (countryRes.countries as CountryItem[])
          : GLOBAL_COUNTRIES_REFERENCE;
      const next: TaxonomyCache = {
        categories,
        countries,
        fetchedAt: Date.now(),
      };
      cachedTaxonomy = next;
      return next;
    })
    .catch(() => {
      const fallback: TaxonomyCache = {
        categories: JOB_CATEGORIES_TAXONOMY,
        countries: GLOBAL_COUNTRIES_REFERENCE,
        fetchedAt: Date.now(),
      };
      return fallback;
    })
    .finally(() => {
      inFlightPromise = null;
    });

  return inFlightPromise;
}

export function invalidateMarketplaceTaxonomyCache(): void {
  cachedTaxonomy = null;
}

export function useMarketplaceTaxonomy(): {
  categories: JobCategory[];
  countries: CountryItem[];
  loading: boolean;
} {
  const [categories, setCategories] = useState<JobCategory[]>(
    () => cachedTaxonomy?.categories ?? JOB_CATEGORIES_TAXONOMY
  );
  const [countries, setCountries] = useState<CountryItem[]>(
    () => cachedTaxonomy?.countries ?? GLOBAL_COUNTRIES_REFERENCE
  );
  const [loading, setLoading] = useState<boolean>(!cachedTaxonomy);

  useEffect(() => {
    let active = true;
    const stale = !cachedTaxonomy || Date.now() - cachedTaxonomy.fetchedAt > 60_000;
    if (!stale && cachedTaxonomy) {
      setCategories(cachedTaxonomy.categories);
      setCountries(cachedTaxonomy.countries);
      setLoading(false);
      return;
    }

    fetchLiveTaxonomy().then((data) => {
      if (!active) return;
      setCategories(data.categories);
      setCountries(data.countries);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  return { categories, countries, loading };
}
