import orm from '../entity/orm';
import email from '../entity/email';
import settingService from './setting-service';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
dayjs.extend(utc);
dayjs.extend(timezone);
import { eq } from 'drizzle-orm';
import jwtUtils from '../utils/jwt-utils';
import emailMsgTemplate from '../template/email-msg';
import emailTextTemplate from '../template/email-text';
import emailHtmlTemplate from '../template/email-html';
import verifyUtils from '../utils/verify-utils';
import domainUtils from '../utils/domain-uitls';
import {richEmailBody, safeEmailUrl} from '../utils/telegram-rich-email';

const telegramService = {

	async getEmailContent(c, params) {

		const { token } = params

		const result = await jwtUtils.verifyToken(c, token);

		if (!result || result.aud !== 'tg-view') {
			return emailTextTemplate('Access denied')
		}

		const emailRow = await orm(c).select().from(email).where(eq(email.emailId, result.emailId)).get();

		if (emailRow) {

			if (emailRow.content) {
				const { r2Domain } = await settingService.query(c);
				return emailHtmlTemplate(emailRow.content || '', r2Domain)
			} else {
				return emailTextTemplate(emailRow.text || '')
			}

		} else {
			return emailTextTemplate('The email does not exist')
		}

	},

	async sendEmailToBot(c, email) {

		const { tgBotToken, tgChatId, customDomain, tgMsgTo, tgMsgFrom, tgMsgText } = await settingService.query(c);

		const tgChatIds = tgChatId.split(',').map(id => id.trim()).filter(Boolean);
		const origin = safeEmailUrl(domainUtils.toOssDomain(customDomain), true)?.replace(/\/$/, '');
		const viewerUrl = origin
			? `${origin}/api/telegram/getEmail/${await jwtUtils.generateToken(c, {emailId: email.emailId, aud: 'tg-view'}, 7 * 24 * 3600)}`
			: null;
		let body = '';
		// Diagnostic record (no token/content) so preview failures can be
		// verified from system evidence instead of screenshots alone.
		const diag = {ts: new Date().toISOString(), emailId: email.emailId,
			subject: (email.subject || '').slice(0, 120), tgMsgText,
			bodyLen: 0, imgHosts: [], validator: [], attempts: [], error: null};
		if (tgMsgText === 'show' || tgMsgText === 'show-images') {
			try {
				body = richEmailBody(email.content, {showImages: tgMsgText === 'show-images'});
				// Telegram rejects the whole rich message when one img URL
				// is broken, so validate each image first and drop only
				// definitively broken/non-image URLs. A 403 is kept:
				// bot-blocking is not a broken image, and Telegram fetches
				// with its own User-Agent.
				for (const m of [...body.matchAll(/<img src="([^"]+)"\/>/g)]) {
					const url = m[1].replace(/&amp;/g, '&');
					// Keep the image unless it is definitively broken.
					// A validator fetch failure (timeout, egress block,
					// 403/5xx) must not strip a good logo/icon row:
					// Telegram fetches media itself, and a 400 from
					// Telegram still triggers the strip-and-retry below.
					let ok = true;
					try {
						// The icon-row composite is generated on first fetch and
						// cached by the render service: fetch it fully with a
						// longer budget so Telegram's own fetch hits the cache
						// instead of timing out and rejecting the whole message.
						const isRow = url.startsWith('https://render.mail.danhthanh.dev/row');
						const res = await fetch(url, {
							headers: {
								...(isRow ? {} : {Range: 'bytes=0-1023'}),
								'User-Agent': 'Mozilla/5.0 (compatible; CloudMailPreview/1.0; +https://mail.danhthanh.dev)',
							},
							signal: AbortSignal.timeout(isRow ? 15000 : 4000),
						});
						ok = ![400, 404, 410].includes(res.status) &&
							!((res.status === 200 || res.status === 206) &&
								!(res.headers.get('content-type') || '').startsWith('image/'));
						diag.validator.push({host: new URL(url).host, status: res.status,
							type: res.headers.get('content-type'), kept: ok});
						if (!ok) console.error('Telegram preview image dropped', res.status, new URL(url).host);
						if (res.body) {
							try { await res.body.cancel(); } catch { /* already closed */ }
						}
					} catch (e) {
						diag.validator.push({host: (() => { try { return new URL(url).host; } catch { return '?'; } })(),
							status: 'fetch-error', error: String(e && e.message || e).slice(0, 160), kept: true});
					}
					if (!ok) body = body.split(m[0]).join('');
				}
			} catch (e) {
				diag.error = 'rich-format: ' + String(e && e.stack || e).slice(0, 500);
				console.error('Could not format Telegram rich notification', diag.error);
			}
		}
		diag.bodyLen = body.length;
		diag.imgHosts = [...body.matchAll(/<img src="([^"]+)"\/>/g)]
			.map(m => { try { return new URL(m[1].replace(/&amp;/g, '&')).host; } catch { return '?'; } });
		diag.hasTable = body.includes('<table');
		const notification = {...email, subject: email.subject || '(No subject)'};
		const header = emailMsgTemplate(notification, tgMsgTo, tgMsgFrom, 'hide').trim();
		const plain = emailMsgTemplate(notification, tgMsgTo, tgMsgFrom, tgMsgText, {omitImages: true});

		async function send(method, payload) {
			const response = await fetch(`https://api.telegram.org/bot${tgBotToken}/${method}`, {
				method: 'POST',
				headers: {'Content-Type': 'application/json'},
				body: JSON.stringify(payload),
			});
			const detail = await response.text().catch(() => '');
			diag.attempts.push({method, status: response.status, detail: detail.slice(0, 400)});
			if (response.status >= 300) {
				console.error('Telegram API rejected', method, response.status, detail.slice(0, 300));
			}
			return response.status;
		}

		await Promise.all(tgChatIds.map(async chatId => {
			const inlineKeyboard = [];
			if (viewerUrl) {
				const view = {text: 'View original email'};
				// Telegram Mini App buttons are available only in private bot chats.
				if (/^\d+$/.test(chatId)) view.web_app = {url: viewerUrl};
				else view.url = viewerUrl;
				inlineKeyboard.push([view]);
			}
			if (email.code) {
				inlineKeyboard.push([{text: email.code, copy_text: {text: email.code}}]);
			}
			const common = {
				chat_id: chatId,
				...(inlineKeyboard.length && {reply_markup: {inline_keyboard: inlineKeyboard}}),
			};
			try {
				if (body) {
					let status = await send('sendRichMessage', {
						...common,
						rich_message: {html: `<p>${header.replace(/\r?\n/g, '<br>')}</p>\n${body}`},
					});
					if (status >= 200 && status < 300) return;
					// One rejected media URL must not lose the whole preview:
					// retry rich without the generated icon-row image, keeping
					// logo, text and tables, before plain-text fallback.
					if (status === 400 && body.includes('render.mail.danhthanh.dev/row')) {
						const stripped = body.replace(/<img src="https:\/\/render\.mail\.danhthanh\.dev\/row[^"]*"\/>/g, '');
						status = await send('sendRichMessage', {
							...common,
							rich_message: {html: `<p>${header.replace(/\r?\n/g, '<br>')}</p>\n${stripped}`},
						});
						if (status >= 200 && status < 300) return;
					}
					if (status === 400 && body.includes('<img ')) {
						// Last rich retry without any image keeps text and
						// tables in one bubble instead of plain fallback.
						const stripped = body.replace(/<img src="[^"]*"\/>/g, '');
						status = await send('sendRichMessage', {
							...common,
							rich_message: {html: `<p>${header.replace(/\r?\n/g, '<br>')}</p>\n${stripped}`},
						});
						if (status >= 200 && status < 300) return;
					}
					// Only retry a different format if Telegram rejected the request.
					if (![400, 403, 404].includes(status)) {
						console.error('Telegram rich notification failed', status);
						return;
					}
				}
				const status = await send('sendMessage', {
					...common,
					parse_mode: 'HTML',
					text: plain.trim() || 'New email',
					link_preview_options: {is_disabled: true},
				});
				if (status >= 300) console.error('Telegram notification failed', status);
			} catch (e) {
				// A network error can occur after delivery. Avoid a duplicate message.
				diag.attempts.push({method: 'exception', error: String(e && e.stack || e).slice(0, 400)});
				console.error('Telegram notification delivery status is unknown');
			}
		}));
		console.log('Telegram preview diag', JSON.stringify(diag));
		try {
			const kv = c.env && c.env.kv;
			if (kv) {
				await kv.put('tg-preview-diag:last', JSON.stringify(diag), {expirationTtl: 86400});
				await kv.put(`tg-preview-diag:${email.emailId}`, JSON.stringify(diag), {expirationTtl: 86400});
			}
		} catch { /* diagnostic only */ }

	}

}

export default telegramService
