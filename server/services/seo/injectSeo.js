// Single-pass injection: every SSR substitution (title, canonical, meta
// description, Open Graph tags, JSON-LD, noindex, crawler body) is applied in
// one scan of the template instead of one regex pass per tag. Tags missing
// from the template are left untouched, like the previous sequential replaces.
const SSR_TARGET_PATTERN = new RegExp([
    '(?<title><title>[^<]*</title>)',
    '(?<canonical><link rel="canonical" href="[^"]*">)',
    '(?<description><meta name="description" content="[^"]*">)',
    '(?<ogTitle><meta property="og:title" content="[^"]*">)',
    '(?<ogDescription><meta property="og:description" content="[^"]*">)',
    '(?<ogType><meta property="og:type" content="[^"]*">)',
    '(?<ogImage><meta property="og:image" content="[^"]*">)',
    '(?<ogUrl><meta property="og:url" content="[^"]*">)',
    '(?<headEnd></head>)',
    '(?<rootDiv><div id="root"></div>)'
].join('|'), 'g');

export function injectSeoIntoHtml(templateHtml, { metadata, crawlerHtml, jsonLd }) {
    const { safeTitle, safeDesc, safeCurrentUrl, safeHost, noIndex } = metadata;
    const safeJsonLdString = JSON.stringify(jsonLd).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
    const jsonLdScript = `<script type="application/ld+json">${safeJsonLdString}</script>`;
    const headEndContent = `${noIndex ? '    <meta name="robots" content="noindex, follow" />\n' : ''}${jsonLdScript}\n`;

    // Named groups also count as positional groups, so read the groups object
    // from the last callback argument instead of a fixed parameter list.
    return templateHtml.replace(SSR_TARGET_PATTERN, (...args) => {
        const groups = args[args.length - 1];
        if (groups.title) return `<title>${safeTitle}</title>`;
        if (groups.canonical) return `<link rel="canonical" href="${safeCurrentUrl}">`;
        if (groups.description) return `<meta name="description" content="${safeDesc}">`;
        if (groups.ogTitle) return `<meta property="og:title" content="${safeTitle}">`;
        if (groups.ogDescription) return `<meta property="og:description" content="${safeDesc}">`;
        if (groups.ogType) return `<meta property="og:type" content="website">`;
        if (groups.ogImage) return `<meta property="og:image" content="${safeHost}/assets/img/icon-512.png">`;
        if (groups.ogUrl) return `<meta property="og:url" content="${safeCurrentUrl}">`;
        if (groups.headEnd) return `${headEndContent}</head>`;
        /* v8 ignore next */
        if (groups.rootDiv) return `<div id="root">${crawlerHtml}</div>`;
        /* v8 ignore next */
        return args[0];
    });
}
