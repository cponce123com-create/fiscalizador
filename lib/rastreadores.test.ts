import { describe, expect, it } from 'vitest';
import { esRastreadorMasivo } from './rastreadores';

describe('rastreadores masivos', () => {
  it.each([
    'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
    'meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)',
    'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (compatible; bytespider; spider-feedback@bytedance.com)',
  ])('rechaza %s', agente => expect(esRastreadorMasivo(agente)).toBe(true));
  it.each([
    null,
    'Mozilla/5.0 (Linux; Android 14; SM-A156M) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36',
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'WhatsApp/2.23.20.0', 'Twitterbot/1.0', 'Render/1.0',
  ])('permite %s', agente => expect(esRastreadorMasivo(agente)).toBe(false));
});
