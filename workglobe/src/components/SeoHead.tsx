import { useEffect } from 'react';
import type { Company, JobListing } from '../types/workglobe.ts';

interface SeoHeadProps {
  title: string;
  description: string;
  path?: string;
  noIndex?: boolean;
  jobPosting?: JobListing | null;
  companySchema?: Company | null;
  siteSchema?: boolean;
}

export function SeoHead({
  title,
  description,
  path,
  noIndex = false,
  jobPosting,
  companySchema,
  siteSchema = false,
}: SeoHeadProps) {
  useEffect(() => {
    const fullTitle = title.includes('WORKGLOBE') ? title : `${title} | WORKGLOBE`;
    document.title = fullTitle;

    const updateMeta = (selector: string, attrName: string, attrVal: string, content: string) => {
      let el = document.querySelector(selector) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrVal);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    updateMeta('meta[name="description"]', 'name', 'description', description);
    updateMeta('meta[name="robots"]', 'name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');
    updateMeta(
      'meta[name="googlebot"]',
      'name',
      'googlebot',
      noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'
    );
    updateMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle);
    updateMeta('meta[property="og:description"]', 'property', 'og:description', description);
    updateMeta('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle);
    updateMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);

    fetch('/api/public/site-config')
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((config) => {
        const settings = config?.homepage;
        if (!settings) return;
        if (!noIndex && settings.default_robots === 'noindex, nofollow') {
          updateMeta('meta[name="robots"]', 'name', 'robots', 'noindex, nofollow');
          updateMeta('meta[name="googlebot"]', 'name', 'googlebot', 'noindex, nofollow');
        }
        if (typeof settings.global_og_image === 'string' && settings.global_og_image.trim()) {
          const imageUrl = settings.global_og_image.startsWith('/')
            ? `${window.location.origin}${settings.global_og_image}`
            : settings.global_og_image;
          updateMeta('meta[property="og:image"]', 'property', 'og:image', imageUrl);
          updateMeta('meta[name="twitter:image"]', 'name', 'twitter:image', imageUrl);
        }
      })
      .catch(() => undefined);

    const origin = window.location.origin;
    const canonicalUrl = `${origin}${path || window.location.pathname}`;
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
    updateMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);

    const removeSchema = (key: string) => {
      const existing = document.querySelector(`script[data-workglobe-schema="${key}"]`);
      if (existing) existing.remove();
    };

    const injectSchema = (key: string, data: Record<string, unknown>) => {
      removeSchema(key);
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-workglobe-schema', key);
      script.textContent = JSON.stringify(data);
      document.head.appendChild(script);
    };

    removeSchema('job');
    removeSchema('company');
    removeSchema('site');

    if (siteSchema) {
      injectSchema('site', {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Organization',
            name: 'WORKGLOBE',
            url: origin,
            description:
              'International job marketplace connecting cross-border professionals with verified employers.',
          },
          {
            '@type': 'WebSite',
            name: 'WORKGLOBE',
            url: origin,
            potentialAction: {
              '@type': 'SearchAction',
              target: `${origin}/jobs?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          },
        ],
      });
    }

    if (companySchema && companySchema.status === 'active') {
      injectSchema('company', {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: companySchema.name,
        url: `${origin}/companies/${companySchema.slug || companySchema.id}`,
        ...(companySchema.website ? { sameAs: companySchema.website } : {}),
        ...(companySchema.description ? { description: companySchema.description } : {}),
        ...(companySchema.headquarters_country
          ? {
              address: {
                '@type': 'PostalAddress',
                addressLocality: companySchema.headquarters_city || undefined,
                addressCountry: companySchema.headquarters_country,
              },
            }
          : {}),
      });
    }

    // Only emit JobPosting JSON-LD for genuine approved listings from PostgreSQL
    if (
      jobPosting &&
      jobPosting.status === 'approved' &&
      jobPosting.id &&
      jobPosting.title &&
      jobPosting.description
    ) {
      const employmentMap: Record<string, string> = {
        'full-time': 'FULL_TIME',
        'part-time': 'PART_TIME',
        contract: 'CONTRACTOR',
        freelance: 'CONTRACTOR',
        internship: 'INTERN',
      };

      injectSchema('job', {
        '@context': 'https://schema.org',
        '@type': 'JobPosting',
        title: jobPosting.title,
        description: jobPosting.description,
        datePosted: jobPosting.created_at,
        employmentType: employmentMap[jobPosting.employment_type] || 'FULL_TIME',
        hiringOrganization: {
          '@type': 'Organization',
          name: jobPosting.company?.name || 'Verified Employer',
          ...(jobPosting.company?.website ? { sameAs: jobPosting.company.website } : {}),
        },
        jobLocation: {
          '@type': 'Place',
          address: {
            '@type': 'PostalAddress',
            addressLocality: jobPosting.city || undefined,
            addressCountry: jobPosting.country,
          },
        },
        ...(jobPosting.workplace_type === 'remote' ? { jobLocationType: 'TELECOMMUTE' } : {}),
        ...(jobPosting.expires_at ? { validThrough: jobPosting.expires_at } : {}),
        ...(jobPosting.salary_min || jobPosting.salary_max
          ? {
              baseSalary: {
                '@type': 'MonetaryAmount',
                currency: jobPosting.salary_currency || 'USD',
                value: {
                  '@type': 'QuantitativeValue',
                  minValue: jobPosting.salary_min || undefined,
                  maxValue: jobPosting.salary_max || undefined,
                  unitText:
                    jobPosting.salary_period === 'hour'
                      ? 'HOUR'
                      : jobPosting.salary_period === 'month'
                      ? 'MONTH'
                      : 'YEAR',
                },
              },
            }
          : {}),
      });
    }

    return () => {
      removeSchema('job');
      removeSchema('company');
      removeSchema('site');
    };
  }, [title, description, path, noIndex, jobPosting, companySchema, siteSchema]);

  return null;
}
