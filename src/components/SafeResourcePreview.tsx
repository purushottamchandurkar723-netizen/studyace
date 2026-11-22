/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { ExternalLink, FileWarning } from 'lucide-react';
import { isSafeResourceUrl } from '../utils/fileStorage';

interface SafeResourcePreviewProps {
  title: string;
  url?: string;
  fileData?: string;
  fileFormat?: string;
}

function isImageSource(src: string, format?: string): boolean {
  const lower = src.toLowerCase();
  if (lower.startsWith('data:image/png') || lower.startsWith('data:image/jpeg') || lower.startsWith('data:image/jpg') || lower.startsWith('data:image/webp') || lower.startsWith('data:image/gif')) {
    return true;
  }
  if (lower.startsWith('data:')) return false;
  return (
    /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(lower) ||
    ['PNG', 'JPG', 'JPEG', 'WEBP', 'GIF'].includes((format || '').toUpperCase())
  );
}

function isPdfDataUri(src: string): boolean {
  return src.toLowerCase().startsWith('data:application/pdf');
}

export default function SafeResourcePreview({
  title,
  url,
  fileData,
  fileFormat,
}: SafeResourcePreviewProps) {
  const rawSource = fileData || url || '';
  const isSafe = isSafeResourceUrl(rawSource);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    let createdUrl: string | null = null;
    if (isSafe && isPdfDataUri(rawSource)) {
      try {
        const commaIdx = rawSource.indexOf(',');
        if (commaIdx !== -1) {
          const b64 = rawSource.slice(commaIdx + 1);
          const binary = atob(b64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          const blob = new Blob([bytes], { type: 'application/pdf' });
          createdUrl = URL.createObjectURL(blob);
          setBlobUrl(createdUrl);
        }
      } catch {
        setBlobUrl(null);
      }
    } else {
      setBlobUrl(null);
    }

    return () => {
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [rawSource, isSafe]);

  if (!rawSource) return null;

  if (!isSafe) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-4 flex items-center gap-3 text-xs text-rose-600">
        <FileWarning className="w-5 h-5 shrink-0" />
        <span>Preview blocked: unsupported or potentially unsafe file format.</span>
      </div>
    );
  }

  if (isImageSource(rawSource, fileFormat)) {
    return (
      <div className="rounded-2xl border border-border overflow-hidden bg-black/5 p-2 flex items-center justify-center">
        <img
          src={rawSource}
          alt={title}
          className="max-h-[400px] max-w-full rounded-xl object-contain shadow-sm"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  }

  if (isPdfDataUri(rawSource) && blobUrl) {
    return (
      <div className="rounded-2xl border border-border overflow-hidden bg-black/5 p-2">
        <iframe
          src={blobUrl}
          className="w-full h-[420px] rounded-xl border-none bg-white"
          title={title}
          sandbox="allow-downloads"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  }

  if (rawSource.startsWith('http://') || rawSource.startsWith('https://')) {
    return (
      <div className="rounded-2xl border border-border bg-surface2/60 p-4 flex items-center justify-between gap-3">
        <div className="text-xs text-ink2">
          Verified external resource is ready to open safely in a new tab.
        </div>
        <a
          href={rawSource}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3.5 py-2 bg-ink text-surface rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Open Link
        </a>
      </div>
    );
  }

  return null;
}
