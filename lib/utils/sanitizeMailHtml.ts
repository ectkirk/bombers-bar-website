import DOMPurify from 'dompurify';

// Convert EVE's killReport:id:hash link format to ESI + zkillboard URLs
function convertKillReportLinks(html: string): string {
  const externalLinkIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="mail-external-icon"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`;

  return html.replace(
    /<a\s+href="killReport:(\d+):([a-f0-9]+)"([^>]*)>(.*?)<\/a>/gi,
    (match, killmailId, hash, attrs, linkText) => {
      const esiUrl = `https://esi.evetech.net/v1/killmails/${killmailId}/${hash}/?datasource=tranquility`;
      const zkbUrl = `https://zkillboard.com/kill/${killmailId}/`;

      return `<a href="${esiUrl}" class="mail-esi-link"${attrs}>${linkText}</a> <a href="${zkbUrl}" target="_blank" rel="noopener noreferrer" class="mail-zkb-link" title="View on zKillboard">${externalLinkIcon}</a>`;
    }
  );
}

export function sanitizeMailHtml(html: string): string {
  if (!html) return '';

  // DOMPurify requires DOM -- return empty on server to prevent unsanitized HTML
  if (typeof window === 'undefined') {
    return '';
  }

  let sanitized = convertKillReportLinks(html);

  const config = {
    ALLOWED_TAGS: [
      'font',
      'br',
      'a',
      'b',
      'i',
      'u',
      'span',
      'div',
      'p',
      'svg',
      'path',
      'polyline',
      'line',
    ],
    ALLOWED_ATTR: [
      'class',
      'size',
      'color',
      'href',
      'target',
      'rel',
      'title',
      'xmlns',
      'width',
      'height',
      'viewBox',
      'fill',
      'stroke',
      'stroke-width',
      'stroke-linecap',
      'stroke-linejoin',
      'd',
      'points',
      'x1',
      'y1',
      'x2',
      'y2',
    ],
    ALLOW_DATA_ATTR: false,
  };

  sanitized = DOMPurify.sanitize(sanitized, config);

  sanitized = sanitized.replace(
    /<a href="https:\/\/esi\.evetech\.net/g,
    '<a target="_blank" rel="noopener noreferrer" href="https://esi.evetech.net'
  );

  return sanitized;
}
