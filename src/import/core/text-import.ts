import { isHeading, joinHeadings } from '@/import/core/headings';
import type { ImportedPara } from '@/import/core/types';

/** Strips the Markdown syntax that would otherwise show up as stray characters. */
export function stripMarkdown(text: string): string {
  return text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[\s(])[*_](\S(?:.*?\S)?)[*_](?=[\s).,;:!?]|$)/gm, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '');
}

const ATX = /^#{1,6}\s+(.*?)\s*#*\s*$/;
const SETEXT = /^(.+)\n\s*(=+|-+)\s*$/;
const RULE_OR_FENCE = /^(?:[-*_]\s*){3,}$|^```|^~~~/;

/**
 * Parses TXT or Markdown: paragraphs are separated by blank lines, and
 * headings ("CHAPTER IV", short all-caps lines, or Markdown # headings) open
 * new sections.
 */
export function parsePlainText(source: string, markdown: boolean): ImportedPara[] {
  let text = source.replace(/\r\n?/g, '\n').replace(/^﻿/, '');
  if (markdown) text = text.replace(/^(#{1,6}\s.*)$/gm, '\n$1\n');
  const out: ImportedPara[] = [];
  let headings: string[] = [];

  for (const raw of text.split(/\n\s*\n/)) {
    let block = raw.trim();
    if (!block) continue;
    if (markdown) {
      if (RULE_OR_FENCE.test(block)) continue;
      const atx = ATX.exec(block);
      const setext = SETEXT.exec(block);
      if (atx || setext) {
        headings.push(stripMarkdown((atx ?? setext)![1]).trim());
        continue;
      }
      block = stripMarkdown(block);
    }
    const joined = block.replace(/\s*\n\s*/g, ' ').trim();
    if (!joined) continue;
    if (!block.includes('\n') && isHeading(joined)) {
      headings.push(joined);
      continue;
    }
    const para: ImportedPara = { text: joined };
    if (headings.length > 0) {
      para.section = { title: joinHeadings(headings) };
      headings = [];
    }
    out.push(para);
  }
  return out;
}
