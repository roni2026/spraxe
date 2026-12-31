'use client';

import type DOMPurify from 'dompurify';
import { useEffect, useMemo, useState } from 'react';

export function SafeRichText({ content, className }: { content: string; className: string }) {
  const [purifier, setPurifier] = useState<typeof DOMPurify | null>(null);
  useEffect(() => {
    let active = true;
    void import('dompurify').then(module => {
      if (active) setPurifier(() => module.default);
    }).catch(() => { /* Keep the escaped text if the sanitizer cannot load. */ });
    return () => { active = false; };
  }, []);
  const html = useMemo(() => purifier ? purifier.sanitize(content, {
    ALLOWED_TAGS: ['p','div','span','b','strong','i','em','s','u','a','img','h2','h3','h4','h5','h6',
      'blockquote','ul','ol','li','hr','br','table','thead','tbody','tfoot','tr','td','th','pre','code','sub','sup'],
    ALLOWED_ATTR: ['href','src','alt','title','colspan','rowspan','width','height','loading'],
    ALLOW_DATA_ATTR: false,
  }) : null, [content, purifier]);

  // Render readable, escaped text during SSR and hydration.
  if (html === null) return <div className={className}>{content.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ')}</div>;
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
