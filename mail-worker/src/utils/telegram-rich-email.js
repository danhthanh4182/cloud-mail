import {parseHTML} from 'linkedom';

const OMIT = new Set(['head', 'style', 'script', 'noscript', 'template', 'iframe',
	'object', 'embed', 'svg', 'math', 'input', 'textarea', 'select', 'title']);
const BLOCK = /^(?:p|div|section|article|header|footer|main|aside|figure|figcaption|form|blockquote|pre|h[1-6]|ul|ol|li|table|thead|tbody|tfoot|tr|td|th)$/;
const INLINE = new Map([
	['b', 'b'], ['strong', 'b'], ['i', 'i'], ['em', 'i'], ['u', 'u'], ['ins', 'u'],
	['s', 's'], ['strike', 's'], ['del', 's'], ['code', 'code'],
]);
const MAX_BLOCKS = 140;
const MAX_IMAGES = 12;
const MAX_HTML = 24000;
// Padding colour matching the owner's Telegram dark bubble (#222e3a,
// sampled from his TEST-55 screenshot). Telegram flattens transparent
// padding in photo blocks to white, so pad with the bubble colour.
const PAD_BG = '222e3a';

export function escapeTelegramHtml(value) {
	return String(value ?? '').replace(/[&<>"\u0000]/g, ch => ({
		'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\u0000': '',
	})[ch]);
}

export function safeEmailUrl(value, image = false) {
	const input = value?.trim() || '';
	if (input.length > 2048) return null;
	try {
		const url = new URL(input.startsWith('//') ? `https:${input}` : input);
		if (url.username || url.password) return null;
		if (url.protocol === 'https:' || (!image && url.protocol === 'http:')) return url.href;
		if (!image && /^(mailto:|tel:)$/.test(url.protocol) && url.pathname) return url.href;
	} catch {
		// Missing or unsupported URL.
	}
	return null;
}

function hidden(node) {
	const style = node.getAttribute('style') || '';
	return node.hasAttribute('hidden') ||
		/(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden|mso-hide\s*:\s*all)\s*(?:!important\s*)?(?:;|$)/i.test(style);
}

function tinyImage(node) {
	const style = node.getAttribute('style') || '';
	return ['width', 'height'].some(name => {
		const size = node.getAttribute(name);
		const dimension = new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*(?:0|1)(?:\\.0+)?px\\s*(?:!important\\s*)?(?:;|$)`, 'i');
		return (size?.trim() && /^(?:0|1)(?:px)?$/i.test(size.trim())) || dimension.test(style);
	});
}

function dataRows(table) {
	if (['presentation', 'none'].includes(table.getAttribute('role')?.toLowerCase()) ||
		table.querySelector('table, img, pre, ul, ol, blockquote, h1, h2, h3, h4, h5, h6')) {
		return null;
	}
	const rows = Array.from(table.querySelectorAll('tr')).filter(row => !hidden(row));
	const cells = rows.map(row => Array.from(row.children)
		.filter(cell => /^(td|th)$/.test(cell.localName) && !hidden(cell)));
	const span = cell => Math.max(1, parseInt(cell.getAttribute('colspan') || '1', 10) || 1);
	const columns = cells[0]?.reduce((n, cell) => n + span(cell), 0);
	// Plain td-only data tables (common in transactional mail) count too:
	// at least 2x2 with short cell text. Layout tables are already excluded
	// above by role=presentation or nested table/img/block content.
	const tdData = rows.length >= 2 && columns >= 2 &&
		cells.every(row => row.every(cell => cell.textContent.trim().length <= 80));
	return columns && columns <= 20 &&
		cells.every(row => row.reduce((n, cell) => n + span(cell), 0) <= columns) &&
		(cells[0].some(cell => cell.localName === 'th') || table.getAttribute('role') === 'table' || tdData)
		? cells : null;
}

export function richEmailBody(source, {showImages = false} = {}) {
	if (!source || source.length > 256 * 1024) return '';
	const {document} = parseHTML(/<body(?:\s|>)/i.test(source)
		? source : `<html><body>${source}</body></html>`);
	const out = [];
	const images = new Set();
	let pending = '';
	let blocks = 0;
	let size = 0;

	function emit(html, count = 1) {
		out.push(html);
		blocks += count;
		size += html.length;
	}

	// Consecutive small icons/logos (declared width <= 130px) are grouped
	// into one horizontal row image at their declared sizes, instead of
	// stacking full-width. Telegram rich <img> has no size/alignment
	// attributes, so the row is composited by the render service.
	const collage = [];
	function flushCollage() {
		if (!collage.length) return;
		const items = collage.splice(0, collage.length);
		if (items.length === 1) {
			emit(`<img src="${escapeTelegramHtml(items[0].padded)}"/>`);
			return;
		}
		// Base64url via TextEncoder: unescape() is not available in the
		// Workers runtime and throwing here used to lose the whole rich
		// body, falling back to plain text without logo/icons/table.
		const bytes = new TextEncoder().encode(JSON.stringify(
			items.map(it => ({src: it.src, w: it.w, align: it.align}))));
		let binary = '';
		for (let i = 0; i < bytes.length; i += 32768) {
			binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
		}
		const data = btoa(binary)
			.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
		emit(`<img src="https://render.mail.danhthanh.dev/row?d=${data}&v=4&bg=${PAD_BG}"/>`);
	}

	function flush() {
		flushCollage();
		if (pending.trim()) emit(`<p>${pending.trim()}</p>`);
		pending = '';
	}

	function flushText() {
		if (pending.trim()) emit(`<p>${pending.trim()}</p>`);
		pending = '';
	}

	function inline(node, depth = 0) {
		if (depth >= 12) return '';
		if (node.nodeType === 3) return escapeTelegramHtml(node.nodeValue.replace(/\s+/g, ' '));
		if (node.nodeType !== 1 || OMIT.has(node.localName) || hidden(node)) return '';
		if (node.localName === 'br') return '<br>';
		if (node.localName === 'img') return '';
		const content = Array.from(node.childNodes, child => inline(child, depth + 1)).join('');
		const href = node.localName === 'a' && safeEmailUrl(node.getAttribute('href'));
		if (href && content.trim()) return `<a href="${escapeTelegramHtml(href)}">${content}</a>`;
		const tag = INLINE.get(node.localName);
		if (tag && content.trim()) return `<${tag}>${content}</${tag}>`;
		return BLOCK.test(node.localName) ? ` ${content} ` : content;
	}

	function visit(node, depth = 0, imageLink = null) {
		if (depth >= 24 || blocks >= MAX_BLOCKS || size + pending.length > MAX_HTML) return;
		if (node.nodeType !== 1) {
			pending += inline(node);
			return;
		}
		const tag = node.localName;
		if (OMIT.has(tag) || hidden(node)) return;
		if (tag === 'br') {
			if (pending.trim()) pending += '<br>';
			return;
		}
		if (tag === 'img') {
			if (tinyImage(node)) return;
			const alt0 = (node.getAttribute('alt') || '').trim();
			const src0 = node.getAttribute('src') || node.getAttribute('data-src') || '';
			const style0 = node.getAttribute('style') || '';
			// Only tracking pixels/spacers are dropped; social icons and
			// logos are kept and sized by their declared dimensions.
			if (/tracking|pixel|spacer/i.test(`${alt0} ${src0}`)) return;
			const dim = (attr, prop) => {
				const m = new RegExp(`${prop}\\s*:\\s*(\\d+(?:\\.\\d+)?)(px|%)`, 'i').exec(style0);
				if (m) return {v: parseFloat(m[1]), pct: m[2] === '%'};
				const a = (node.getAttribute(attr) || '').trim();
				const m2 = /^(\d+(?:\.\d+)?)(px|%)?$/.exec(a);
				return m2 ? {v: parseFloat(m2[1]), pct: m2[2] === '%'} : null;
			};
			const dw = dim('width', 'width') || dim('width', 'max-width');
			const dh = dim('height', 'height');
			const isLogo = /logo|brand/i.test(`${alt0} ${src0}`);
			let align = 'left';
			if (/margin[^;]*auto/i.test(style0) && !/margin-left\s*:\s*0/i.test(style0)) align = 'center';
			if (/float\s*:\s*right/i.test(style0)) align = 'right';
			for (let p = node.parentNode, d = 0; p && d < 6; p = p.parentNode, d++) {
				if (!p.getAttribute) continue;
				const pa = (p.getAttribute('align') || '').toLowerCase();
				const ps = p.getAttribute('style') || '';
				const ta = (/text-align\s*:\s*(left|center|right)/i.exec(ps) || [])[1];
				if (ta) { align = ta.toLowerCase(); break; }
				if (['center', 'right', 'left'].includes(pa)) { align = pa; break; }
				if (/margin\s*:\s*[^;]*auto/i.test(ps)) { align = 'center'; break; }
			}
			const alt = alt0.slice(0, 160);
			if (showImages) {
				let src = safeEmailUrl(node.getAttribute('src'), true) || safeEmailUrl(node.getAttribute('data-src'), true);
				if (src && images.size < MAX_IMAGES && !images.has(src)) {
					images.add(src);
					// One rich-message bubble in mail order. Telegram rich
					// <img> ignores CSS size and stretches full bubble
					// width, so images declared smaller than the 600px
					// mail width are padded onto a 1200px dark canvas
					// via wsrv.nl: the image occupies declaredWidth/600
					// of the bubble, aligned as in the mail. The canvas
					// aspect is capped at 4.6:1 so Telegram does not
					// letterbox it with blurred bars.
					let f = null;
					if (dw && dw.v > 0) f = dw.pct ? dw.v / 100 : dw.v / 600;
					else if (isLogo) f = 0.35;
					if (f !== null && f < 0.93) {
						const aspect = (dw && !dw.pct && dh && !dh.pct && dw.v > 0 && dh.v > 0)
							? dh.v / dw.v : (isLogo ? 0.34 : 0.56);
						f = Math.max(0.06, Math.min(0.92, f));
						const ch = Math.max(Math.round(1200 / 4.6), Math.round(1200 * f * aspect));
						// Two-step wsrv: first resize to the declared size on the
						// 1200px canvas scale, then embed without enlargement
						// (we) on a dark canvas. A single fit=contain
						// step upscales to fill the canvas height, making a
						// 272px logo occupy ~64% of the bubble instead of 45%.
						const tw = Math.round(1200 * f);
						const th = Math.max(1, Math.round(tw * aspect));
						const inner = 'wsrv.nl/?url=' +
							encodeURIComponent(src.replace(/^https?:\/\//, '')) +
							`&w=${tw}&h=${th}&output=png`;
						const padded = 'https://wsrv.nl/?url=' + encodeURIComponent(inner) +
							`&w=1200&h=${ch}&fit=contain&a=${align}&bg=${PAD_BG}&output=png&we&v=dark2`;
						if (dw && !dw.pct && dw.v <= 130) {
							flushText();
							collage.push({src, padded, w: dw.v, align});
							if (collage.length >= 10) flushCollage();
							return;
						}
						src = padded;
					}
					flush();
					emit(`<img src="${escapeTelegramHtml(src)}"/>`);
					return;
				}
			}
			if (!showImages && alt && !/^(image|photo|banner)$/i.test(alt)) {
				pending += imageLink
					? ` <a href="${escapeTelegramHtml(imageLink)}">${escapeTelegramHtml(alt)}</a> `
					: ` ${escapeTelegramHtml(alt)} `;
			}
			return;
		}
		if (tag === 'table') {
			const rows = dataRows(node);
			if (rows && rows.length < 35) {
				flush();
				const caption = node.querySelector('caption');
				if (caption) emit(`<p>${inline(caption).trim()}</p>`);
				const body = rows.map(row => `<tr>${row.map(cell => {
					const cs = parseInt(cell.getAttribute('colspan') || '1', 10) || 1;
					const rs = parseInt(cell.getAttribute('rowspan') || '1', 10) || 1;
					const al = (cell.getAttribute('align') ||
						(/text-align\s*:\s*(left|center|right)/i.exec(cell.getAttribute('style') || '') || [])[1] || '').toLowerCase();
					const attrs = (cs > 1 ? ` colspan="${cs}"` : '') + (rs > 1 ? ` rowspan="${rs}"` : '') +
						(/^(left|center|right)$/.test(al) ? ` align="${al}"` : '');
					return `<${cell.localName}${attrs}>${inline(cell).trim()}</${cell.localName}>`;
				}).join('')}</tr>`).join('');
				emit(`<table bordered striped>${body}</table>`, rows.length + 1);
				return;
			}
		}
		if ((tag === 'a' || INLINE.has(tag)) && !node.querySelector('img')) {
			pending += inline(node);
			return;
		}
		if (/^h[1-6]$/.test(tag) && !node.querySelector('img')) {
			flush();
			const heading = inline(node).trim();
			if (heading) emit(`<${tag}>${heading}</${tag}>`);
			return;
		}
		if (tag === 'pre') {
			flush();
			emit(`<pre>${escapeTelegramHtml(node.textContent.trim())}</pre>`);
			return;
		}
		if (tag === 'hr') {
			flush();
			emit('<hr>');
			return;
		}
		const block = BLOCK.test(tag);
		if (block) flush();
		if (tag === 'li') pending = '• ';
		const link = tag === 'a' ? safeEmailUrl(node.getAttribute('href')) : imageLink;
		for (const child of node.childNodes) visit(child, depth + 1, link);
		if (block) flush();
	}

	for (const child of document.body.childNodes) visit(child);
	flush();
	return blocks < MAX_BLOCKS && size <= MAX_HTML ? out.join('\n') : '';
}
