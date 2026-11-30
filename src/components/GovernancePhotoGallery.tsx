import React, { useState } from 'react';
import { ExternalLink, Info, ShieldCheck } from 'lucide-react';
import { AssetRegistry, type PhotographicAssetRecord } from '../services/AssetRegistry';

interface GovernancePhotoGalleryProps {
  assetFilename?: string;
  filterUsage?: string;
  className?: string;
  showLicenceBadge?: boolean;
}

export const GovernancePhotoGallery: React.FC<GovernancePhotoGalleryProps> = ({
  assetFilename,
  filterUsage,
  className = '',
  showLicenceBadge = true,
}) => {
  const [selectedAsset, setSelectedAsset] = useState<PhotographicAssetRecord | null>(null);

  const assets = assetFilename
    ? [AssetRegistry.getAsset(assetFilename)].filter(Boolean) as PhotographicAssetRecord[]
    : filterUsage
      ? AssetRegistry.getAssetsByUsage(filterUsage)
      : AssetRegistry.getAllAssets();

  if (assets.length === 0) return null;

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-2">
        {assets.map((asset) => (
          <figure
            key={asset.id}
            className="civic-card group relative overflow-hidden rounded-2xl border border-[#E5E0D5] bg-[#FAF8F3] transition-all hover:shadow-md dark:border-[#1E3B42] dark:bg-[#0D2126]"
          >
            <div className={`relative w-full overflow-hidden bg-[#EFECE3] dark:bg-[#081518] ${asset.aspectRatioClass}`}>
              {/* Fallback SVG / Canvas illustration representing authentic institutional photography when binary image not loaded */}
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-[#0F353A]/90 via-[#123B40]/85 to-[#081F23]/95 p-6 text-center text-white">
                <ShieldCheck className="mb-2 h-8 w-8 text-[#D9823B]" />
                <span className="font-display text-xs font-bold tracking-wide uppercase">
                  {asset.title}
                </span>
                <span className="mt-1 font-mono text-[10px] text-teal-200/75">
                  {asset.originalSource}
                </span>
              </div>

              {/* Actual WebP image tag with lazy loading */}
              <img
                src={`/images/${asset.filename}`}
                alt={asset.altText}
                loading="lazy"
                decoding="async"
                onError={(e) => {
                  // Graceful fallback: hide broken image element and keep institutional backdrop
                  (e.target as HTMLElement).style.display = 'none';
                }}
                className="absolute inset-0 h-full w-full object-cover opacity-85 transition-opacity duration-300 group-hover:opacity-100"
              />

              {showLicenceBadge && (
                <div className="absolute top-3 right-3 rounded-lg bg-black/60 px-2.5 py-1 font-mono text-[10px] font-semibold text-white backdrop-blur-md">
                  {asset.licence.split('/')[0]}
                </div>
              )}
            </div>

            <figcaption className="p-4.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-display text-sm font-bold text-[#0F353A] dark:text-white">
                    {asset.title}
                  </h4>
                  <p className="mt-1 text-xs text-[#5A6E72] dark:text-slate-400">
                    Usage: <span className="font-medium text-[#142A2E] dark:text-slate-200">{asset.intendedUsage}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAsset(asset)}
                  className="rounded-xl border border-[#DDD7C8] bg-white p-2 text-[#0F353A] hover:bg-[#F7F5EE] dark:border-[#24434A] dark:bg-[#0D2126] dark:text-teal-200"
                  title="View Transparency & Licensing Details"
                >
                  <Info className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[#EAE5D8] pt-2 text-[11px] font-mono text-[#5A6E72] dark:border-[#1E3B42] dark:text-slate-400">
                <span>Source: {asset.originalSource}</span>
                <span>Accessed: {asset.dateAccessed}</span>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>

      {/* Asset Transparency Modal */}
      {selectedAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="civic-card w-full max-w-lg rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EAE5D8] pb-3 dark:border-[#1E3B42]">
              <h3 className="font-display text-base font-bold text-[#0F353A] dark:text-white">
                Photographic Asset Transparency Record
              </h3>
              <button
                type="button"
                onClick={() => setSelectedAsset(null)}
                className="rounded-lg p-1 text-[#5A6E72] hover:bg-[#EFECE3] dark:text-slate-400 dark:hover:bg-white/10"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs text-[#142A2E] dark:text-slate-200">
              <div>
                <strong className="text-[#5A6E72]">Asset Title:</strong> {selectedAsset.title}
              </div>
              <div>
                <strong className="text-[#5A6E72]">Intended Usage:</strong> {selectedAsset.intendedUsage}
              </div>
              <div>
                <strong className="text-[#5A6E72]">Original Source:</strong> {selectedAsset.originalSource}
              </div>
              {selectedAsset.photographer && (
                <div>
                  <strong className="text-[#5A6E72]">Photographer:</strong> {selectedAsset.photographer}
                </div>
              )}
              <div>
                <strong className="text-[#5A6E72]">Licence &amp; Terms:</strong> {selectedAsset.licence}
              </div>
              <div>
                <strong className="text-[#5A6E72]">Date Accessed:</strong> {selectedAsset.dateAccessed}
              </div>
              <div>
                <strong className="text-[#5A6E72]">Source Reference URL:</strong>{' '}
                <a
                  href={selectedAsset.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[#1B6B46] hover:underline dark:text-emerald-300"
                >
                  <span>{selectedAsset.sourceUrl}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedAsset(null)}
                className="rounded-xl bg-[#0F353A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B6B46]"
              >
                Close Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
