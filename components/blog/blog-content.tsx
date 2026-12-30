'use client';

import { SafeRichText } from '@/components/ui/safe-rich-text';

function looksLikeHtml(s: string) {
  return /<\/?(p|h\d|ul|ol|li|img|blockquote|pre|code|table|a|strong|em|span|div)\b/i.test(s);
}

function toParagraphs(content: string): string[] {
  return content
    .split(/\r?\n\r?\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function BlogContent({ content }: { content: string }) {
  if (looksLikeHtml(content || '')) {
    return <SafeRichText className="prose prose-gray max-w-none" content={content} />;
  }

  const paragraphs = toParagraphs(content || '');
  return (
    <div className="prose prose-gray max-w-none">
      {paragraphs.length ? paragraphs.map((p, i) => <p key={i}>{p}</p>) : <p>{content}</p>}
    </div>
  );
}
