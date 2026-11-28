// URL確認と環境確認(DOMに依存しない純粋な関数)。値は config.js から引数で受け取る。

// ---- URL確認 ----
// pid と order が正しければ { ok: true, pid, order, debug }、そうでなければ { ok: false }
export function parseParams(search, config) {
  const params = new URLSearchParams(search);
  const pid = params.get('pid');
  const orderText = params.get('order');
  const debug = params.get('debug') === '1';

  if (pid === null || !config.pidPattern.test(pid)) return { ok: false };
  if (orderText === null || !/^\d+$/.test(orderText)) return { ok: false };
  const order = Number(orderText);
  if (order < config.orderMin || order > config.orderMax) return { ok: false };

  return { ok: true, pid, order, debug };
}

// ---- 環境確認 ----
// 問題がなければ { ok: true }、あれば { ok: false, reason: 'mobile' | 'browser' | 'screen' }
export function checkEnvironment(nav, scr, config) {
  const ua = nav.userAgent || '';
  const uaData = nav.userAgentData;

  const isMobile =
    (uaData && uaData.mobile === true) ||
    config.mobileTokens.some((token) => ua.includes(token));
  if (isMobile) return { ok: false, reason: 'mobile' };

  let isAllowedBrowser;
  if (uaData && Array.isArray(uaData.brands) && uaData.brands.length > 0) {
    isAllowedBrowser = uaData.brands.some((b) => config.allowedBrandNames.includes(b.brand));
  } else {
    const isEdge = ua.includes('Edg/');
    const isChrome =
      ua.includes('Chrome/') && !config.excludedChromiumTokens.some((t) => ua.includes(t));
    isAllowedBrowser = isEdge || isChrome;
  }
  if (!isAllowedBrowser) return { ok: false, reason: 'browser' };

  if (scr.width < config.minScreenWidth) return { ok: false, reason: 'screen' };

  return { ok: true };
}
