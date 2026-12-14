import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.ts';
type Config = { enabled: boolean; publisherId: string; placements: Record<string, { enabled: boolean; slotId: string; format: string }> };
let cached: Config | null = null;
export function AdSenseUnit({ placement }: { placement: string }) {
  const [config, setConfig] = useState<Config | null>(cached);
  useEffect(() => {
    let active = true;
    if (!cached) apiFetch<Config>('/api/public/ads').then(v => { cached = v; if (active) setConfig(v); }).catch(() => {});
    return () => { active = false; };
  }, []);
  const slot = config?.placements?.[placement];
  useEffect(() => {
    if (!config?.enabled || !slot?.enabled || !slot.slotId) return;
    if (!document.getElementById('workglobe-adsense-loader')) {
      const script = document.createElement('script');
      script.id = 'workglobe-adsense-loader';
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(config.publisherId);
      document.head.appendChild(script);
    }
    try {
      const w = window as Window & { adsbygoogle?: unknown[] };
      w.adsbygoogle = w.adsbygoogle || [];
      w.adsbygoogle.push({});
    } catch { /* Ad blockers are non-fatal. */ }
  }, [config, slot]);
  if (!config?.enabled || !slot?.enabled || !slot.slotId) return null;
  return <div className="my-8 flex min-h-[100px] items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50 p-3" aria-label="Advertisement">
    <ins className="adsbygoogle block w-full" style={{ display: 'block' }} data-ad-client={config.publisherId} data-ad-slot={slot.slotId} data-ad-format={slot.format === 'horizontal' ? 'horizontal' : slot.format === 'rectangle' ? 'rectangle' : 'auto'} data-full-width-responsive="true" />
  </div>;
}
