'use client';

import DOMPurify from 'dompurify';
import { useEffect, useMemo, useState } from 'react';

export function SafeRichText({ content, className }: { content: string; className: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const html = useMemo(() => mounted ? DOMPurify.sanitize(content, {
    ALLOWED_TAGS: ['p','div','span','b','strong','i','em','s','u','a','img','h2','h3','h4','h5','h6',
      'blockquote','ul','ol','li','hr','br','table','thead','tbody','tfoot','tr','td','th','pre','code','sub','sup'],
    ALLOWED_ATTR: ['href','src','alt','title','colspan','rowspan','width','height','loading'],
    ALLOW_DATA_ATTR: false,
  }) : null, [content, mounted]);

  // Render readable, escaped text during SSR and hydration.
  if (html === null) return <div className={className}>{content.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ')}</div>;
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
