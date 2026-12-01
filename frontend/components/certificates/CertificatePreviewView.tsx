"use client";

import { useState } from "react";
import Image from "next/image";

type PreviewMode = "pdf" | "image" | "provider_preview" | "link";

export function CertificatePreviewView({
  title,
  sourceUrl,
  previewUrl,
  previewMode,
}: {
  title: string;
  sourceUrl: string;
  previewUrl: string | null;
  previewMode: PreviewMode;
}) {
  const [previewFailed, setPreviewFailed] = useState(false);
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const usablePreview = previewUrl && previewMode !== "link" && !previewFailed;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface-alt">
      {usablePreview && !previewLoaded && (
        <p role="status" className="px-4 py-3 text-xs text-ink-secondary">
          Loading the source preview…
        </p>
      )}
      {usablePreview && previewMode === "image" ? (
        <Image
          src={previewUrl}
          alt={`Certificate preview: ${title}`}
          width={1200}
          height={1600}
          unoptimized
          className="mx-auto h-auto max-h-[34rem] w-full object-contain"
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={() => setPreviewLoaded(true)}
          onError={() => setPreviewFailed(true)}
        />
      ) : null}
      {usablePreview && (previewMode === "pdf" || previewMode === "provider_preview") ? (
        <iframe
          src={previewUrl}
          title={`Certificate preview: ${title}`}
          className="h-[min(70vh,44rem)] min-h-80 w-full"
          sandbox={previewMode === "provider_preview" ? "allow-scripts allow-same-origin" : "allow-same-origin"}
          referrerPolicy="no-referrer"
          onLoad={() => setPreviewLoaded(true)}
          onError={() => setPreviewFailed(true)}
        />
      ) : null}
      {!usablePreview ? (
        <div className="p-6 text-sm text-ink-secondary">
          <p>
            {previewFailed
              ? "This source could not be previewed here."
              : "This provider does not offer a supported embedded preview."}
          </p>
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
            className="mt-3 inline-flex min-h-10 items-center rounded-pill bg-primary px-4 py-2 font-bold text-white hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Open original certificate
          </a>
        </div>
      ) : null}
      {usablePreview ? (
        <div className="border-t border-border px-4 py-3 text-xs text-ink-secondary">
          {previewLoaded && (
            <p role="status" className="mb-2">
              Preview frame loaded. IntervAi does not inspect or verify the source content.
            </p>
          )}
          If the preview is unavailable,{" "}
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
            className="font-bold text-primary underline"
          >
            open the original certificate
          </a>
          .
        </div>
      ) : null}
    </div>
  );
}
