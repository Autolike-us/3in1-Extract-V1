/* Aurora Extract — Facebook extractors (public pages, groups you belong to, Marketplace). Selectors are
   deliberately semantic (role/aria/href patterns) because Facebook's class names are obfuscated. */
(function () {
  'use strict';
  const A = globalThis.AuroraX;
  if (!A) return;

  /* Video file addresses: captured from Facebook's own page data (fb-sniffer.js) and scanned from inline page JSON. */
  const VIDEOS = {};
  const RANK = { hd_src_no_ratelimit: 6, hd_src: 5, browser_native_hd_url: 5, playable_url_quality_hd: 4, sd_src_no_ratelimit: 3, browser_native_sd_url: 3, sd_src: 2, progressive_url: 2, playable_url: 1 };
  const addVideo = (id, url, q) => { if (id && url && (!VIDEOS[id] || VIDEOS[id].q < q)) VIDEOS[id] = { url, q }; };
  const TIMES = {}; // post id (pfbid / number) -> creation time (unix seconds), from Facebook's own page data
  document.addEventListener('aurora-fb-times', (e) => { try { Object.assign(TIMES, JSON.parse(e.detail)); } catch (_) {} });
  /** Same for the data inlined in the page when it first loaded (the first posts). */
  const timeScanned = new WeakSet();
  function scanTimes() {
    for (const sc of document.scripts) {
      if (timeScanned.has(sc)) continue; timeScanned.add(sc);
      const t = sc.textContent || ''; if (t.indexOf('creation_time') < 0) continue;
      const re = /"creation_time":(\d{10})/g; let m;
      while ((m = re.exec(t))) {
        const a = Math.max(0, m.index - 4000), win = t.slice(a, m.index + 4000);
        let best = null, bd = 1e9; const idRe = /(pfbid0\w{20,})|\\?\/posts\\?\/(\d{8,})|"post_id":"(\d{8,})"/g; let k;
        while ((k = idRe.exec(win))) { const d = Math.abs(a + k.index - m.index); if (d < bd) { bd = d; best = k[1] || k[2] || k[3]; } }
        if (best && !TIMES[best]) TIMES[best] = Number(m[1]);
      }
    }
  }
  document.addEventListener('aurora-fb-media', (e) => { try { for (const v of JSON.parse(e.detail)) addVideo(v.id, v.url, v.q); } catch (_) {} });
  document.dispatchEvent(new CustomEvent('aurora-fb-replay'));
  const scanned = new WeakSet();
  function scanScripts() {
    const re = /"(browser_native_hd_url|browser_native_sd_url|playable_url_quality_hd|playable_url|hd_src_no_ratelimit|hd_src|sd_src_no_ratelimit|sd_src|progressive_url)":"((?:[^"\\]|\\.)+)"/g;
    for (const sc of document.scripts) {
      if (scanned.has(sc)) continue; scanned.add(sc);
      const t = sc.textContent || '';
      if (t.indexOf('playable_url') < 0 && t.indexOf('browser_native') < 0 && t.indexOf('_src') < 0 && t.indexOf('progressive_url') < 0) continue;
      let m; re.lastIndex = 0;
      while ((m = re.exec(t))) {
        const ids = Array.from(t.slice(Math.max(0, m.index - 900), m.index).matchAll(/"(?:id|video_id)":"(\d{6,})"/g));
        if (!ids.length) continue;
        let url; try { url = JSON.parse('"' + m[2] + '"'); } catch (_) { url = m[2].replace(/\\\//g, '/'); }
        addVideo(ids[ids.length - 1][1], url, RANK[m[1]]);
      }
    }
  }
  /** Video file address(es) inside a page's HTML/JSON: [{id,url,q}] in order of appearance, best quality per video id. */
  function videosInText(text) {
    const re = /"(browser_native_hd_url|browser_native_sd_url|playable_url_quality_hd|playable_url|hd_src_no_ratelimit|hd_src|sd_src_no_ratelimit|sd_src|progressive_url)":"((?:[^"\\]|\\.)+)"/g;
    const best = new Map(); let m;
    while ((m = re.exec(text))) {
      const ids = Array.from(text.slice(Math.max(0, m.index - 900), m.index).matchAll(/"(?:id|video_id)":"(\d{6,})"/g));
      const id = ids.length ? ids[ids.length - 1][1] : '?';
      let url; try { url = JSON.parse('"' + m[2] + '"'); } catch (_) { url = m[2].replace(/\\\//g, '/'); }
      const q = RANK[m[1]];
      if (!best.has(id) || best.get(id).q < q) best.set(id, { id, url, q });
    }
    return Array.from(best.values());
  }
  /** Find a post's video file by trying, in order: the post page, Facebook's embed player page, the watch page. Returns the
   *  first video file found plus a trail of what each step saw (for the debug log). */
  async function videoFromPermalink(row, log) {
    const want = row.videoIds || [];
    const origin = location.origin;
    const steps = [{ label: 'post page', url: row.url }];
    steps.push({ label: 'embed player', url: `${origin}/plugins/video.php?href=${encodeURIComponent(row.url.split('?')[0])}&show_text=false&width=560` });
    for (const id of want.slice(0, 1)) {
      steps.push({ label: 'watch page', url: `${origin}/watch/?v=${id}` });
      steps.push({ label: 'embed by video id', url: `${origin}/plugins/video.php?href=${encodeURIComponent(`${origin}/reel/${id}/`)}&show_text=false&width=560` });
    }
    const trail = [];
    for (const st of steps) {
      try {
        const r = await fetch(st.url, { credentials: 'include' });
        if (!r.ok) { trail.push(`${st.label}: HTTP ${r.status}`); continue; }
        const html = await r.text();
        const list = videosInText(html);
        for (const v of list) if (v.id !== '?') addVideo(v.id, v.url, v.q);
        trail.push(`${st.label}: ${html.length}b, ${list.length} file(s)${/login|checkpoint/i.test(html.slice(0, 3000)) && !list.length ? ', login/checkpoint page?' : ''}`);
        const hit = list.find((v) => want.includes(v.id)) || list[0];
        if (hit) return { url: hit.url, via: st.label, trail };
      } catch (e) { trail.push(`${st.label}: ${e.message}`); }
    }
    return { url: null, trail };
  }
  const videoIdsIn = (card) => {
    const ids = new Set();
    for (const a of A.qa('a[href]', card)) { const h = a.getAttribute('href') || ''; const m = h.match(/\/(?:videos|reel)\/(\d+)/) || h.match(/[?&](?:v|video_id)=(\d+)/); if (m) ids.add(m[1]); }
    return Array.from(ids);
  };

  const RESERVED = /^(groups|marketplace|watch|events|pages|gaming|stories|reel|reels|friends|bookmarks|settings|help|login|profile\.php|photo|photos|share|hashtag|search|notifications|messages|ads|policies|privacy|about|public|story\.php|permalink\.php)$/i;
  const POST_HREF = /\/(posts|videos|reel|watch|photo|permalink)[/?]|story_fbid|\/photo\.php|\/groups\/[^/]+\/(posts|permalink)\//;

  const FB = 'https://www.facebook.com';
  const TABS = /^(about|friends|friends_all|friends_mutual|photos|photos_by|videos|posts|mentions|reels|more|following|followers|reviews|groups|map|sports|music|movies|tv|books|likes|check_ins|events|photo|search|settings|saved|notifications)$/i;
  const K = (id, label, goto) => ({ id, label, ...(goto ? { goto } : {}) });

  function detect(u) {
    const p = u.pathname.replace(/\/+$/, '');
    const seg = p.split('/').filter(Boolean);
    const sk = u.searchParams.get('sk') || '';
    if (/^\/marketplace\/item\/\d+/.test(p)) return { label: 'Marketplace listing', primary: 'marketplace_item', kinds: [K('marketplace_item', 'This listing (all photos)'), K('marketplace_seller', 'Seller details')] };
    if (/^\/marketplace/.test(p)) return { label: 'Marketplace results', primary: 'marketplace_list', kinds: [K('marketplace_list', 'All listings on screen')] };
    const g = p.match(/^\/groups\/([^/]+)/);
    if (g) {
      const base = `${FB}/groups/${g[1]}`;
      if (/^\/groups\/[^/]+\/(members|people)/.test(p)) return { label: 'Group members', primary: 'group_members', kinds: [K('group_members', 'Group members'), K('group_info', 'Group info'), K('posts', 'Group posts', base + '/')] };
      return { label: 'Group', primary: 'posts', kinds: [K('posts', 'Group posts'), K('group_members', 'Group members', base + '/members'), K('group_info', 'Group info'), K('comments', 'Comments (open a post first)')] };
    }
    if (/\/(posts|videos|reel)\/|story_fbid|permalink/.test(p + u.search)) return { label: 'Post', primary: 'comments', kinds: [K('comments', 'All comments'), K('commenters', 'People who commented'), K('reactors', 'People who reacted'), K('posts', 'This post (text + media)')] };
    if (seg.length && (!RESERVED.test(seg[0]) || seg[0] === 'profile.php')) {
      const isId = seg[0] === 'profile.php';
      const handle = isId ? '' : seg[0];
      const tab = isId ? sk : (seg[1] || '');
      const go = (t) => (isId ? `${FB}/profile.php?id=${u.searchParams.get('id')}&sk=${t}` : `${FB}/${handle}/${t}`);
      if (/^(friends|friends_all|friends_mutual|followers|following)$/i.test(tab)) return { label: `People · ${tab.replace('_all', '')}`, primary: 'people', kinds: [K('people', `List of ${tab.replace('_all', '')} (names + profile links)`), K('page_info', 'Profile / page details', isId ? `${FB}/profile.php?id=${u.searchParams.get('id')}` : `${FB}/${handle}`)] };
      if (/about/.test(tab)) return { label: 'Profile / page — About', primary: 'page_info', kinds: [K('page_info', 'Contact & About details')] };
      return { label: 'Profile / page', primary: 'page_info', kinds: [K('page_info', 'Profile & contact details'), K('posts', 'Posts'), K('people_friends', 'Friends list', go('friends')), K('people_followers', 'Followers list', go('followers')), K('people_following', 'Following list', go('following')), K('audit', '✦ Health check (Aurora Audit)')] };
    }
    return { label: 'Facebook', primary: null, kinds: [] };
  }

  /* ---------- helpers ---------- */
  /** A post the page pinned to the top, or one in its "Featured" box: kept, but marked, because it is not in feed order. */
  function isPinned(art) {
    if (A.qa('[aria-label]', art).some((e) => /^(pinned( post)?|featured)$/i.test((e.getAttribute('aria-label') || '').trim()))) return true;
    if ((art.innerText || '').split('\n').slice(0, 6).some((l) => /^(pinned post|pinned|featured)$/i.test(l.trim()))) return true;
    const box = art.closest('section, [role="region"], [aria-label]'); return !!(box && box !== art && /featured|pinned/i.test(box.getAttribute('aria-label') || ''));
  }
  const DATE_LIKE = /^((mon|tues|wednes|thurs|fri|satur|sun)day,? )?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}(,? \d{4})?( at \d{1,2}:\d{2}\s?[AP]M)?$|^\d{1,2}\/\d{1,2}\/\d{2,4}$/i;
  const TIME_RE = /^(\d+\s?(s|m|h|d|w|y|sec|min|mins|hr|hrs|hour|hours|day|days|week|weeks|wk|wks|yr|yrs|year|years)( ago)?|just now|yesterday|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}(, \d{4})?( at [\d:]+\s?[AP]M)?)$/i;
  /** A comment's own id from a link: reply_comment_id wins over comment_id (Facebook puts both on a reply). Base64 ids are decoded. */
  function commentIdOf(href) {
    let u; try { u = new URL(href, location.href); } catch (_) { return ''; }
    const v = u.searchParams.get('reply_comment_id') || u.searchParams.get('comment_id') || '';
    if (/^\d+$/.test(v)) return v;
    try { const d = atob(v); const m = d.match(/_(\d+)$/) || d.match(/(\d{6,})$/); return m ? m[1] : v; } catch (_) { return v; }
  }
  /** On a page or profile timeline the author of its own posts is the page itself. */
  const pageName = () => (/^\/(groups|watch|marketplace|search)\b/.test(location.pathname) ? '' : A.txt(A.q('[role="main"] h1')) || '');
  /** Post cards in the page's main column. Comments (articles inside a post, or labelled "Comment by …"), the notifications
   *  list, chat and side columns are never posts. Newer layouts mark feed posts with aria-posinset / TimelineFeedUnit instead. */
  const NOT_FEED = '[role="complementary"], [role="navigation"], [role="banner"], [aria-label*="otification" i], [data-pagelet*="otification" i]';
  function articleList() {
    const main = A.q('[role="main"]') || document;
    const cands = A.qa('[role="article"], [aria-posinset], [data-pagelet^="TimelineFeedUnit"], [data-pagelet^="FeedUnit"]', main);
    const out = [];
    for (const a of cands) {
      if (a.closest(NOT_FEED)) continue;
      if (/^comment|comment by|reply by/i.test(a.getAttribute('aria-label') || '')) continue;
      const up = a.parentElement && a.parentElement.closest('[role="article"], [aria-posinset], [data-pagelet^="TimelineFeedUnit"], [data-pagelet^="FeedUnit"]');
      if (up && main.contains(up)) continue; // inside another card: a comment, or the inner box of the same post
      out.push(a);
    }
    return out;
  }
  /** One key per post whatever link form we saw it under (pfbid, numeric id, story_fbid, video id). */
  function postKey(url) {
    const u = String(url || '');
    const m = u.match(/(pfbid\w+)/) || u.match(/\/(?:posts|videos|reel|permalink)\/(\d+)/) || u.match(/[?&](?:story_fbid|fbid|v)=(\d+)/);
    return m ? m[1] : u.split('?')[0];
  }
  const POST_LINK_RANK = (h) => (/comment_id|reply_comment|\/notifications/.test(h) ? -1 : /\/posts\/|\/permalink|story_fbid/.test(h) ? 3 : /\/videos\/|\/reel\/|\/watch/.test(h) ? 2 : 1);

  function parsePost(art) {
    A.expandText(art);
    // the post's own link (its date), not a photo inside it or a comment under it
    const link = A.qa('a[href]', art).filter((a) => POST_HREF.test(a.getAttribute('href')) && POST_LINK_RANK(a.getAttribute('href')) >= 0).sort((x, y) => POST_LINK_RANK(y.getAttribute('href')) - POST_LINK_RANK(x.getAttribute('href')))[0];
    const url = link ? A.abs(link.href.split('&__cft__')[0].split('?__cft__')[0]) : '';
    const authorEl = A.q('[data-ad-rendering-role="profile_name"] a, h2 a, h3 a, h4 a, strong a, h2 span a, [data-ad-rendering-role="profile_name"] [role="link"]', art) || A.qa('a[role="link"][href]', art).find((a) => profileOf(a.href) && A.txt(a).length > 1 && A.txt(a).length < 80);
    const msgEl = A.q('[data-ad-preview="message"], [data-ad-comet-preview="message"]', art);
    let text = A.txt(msgEl);
    if (!text) text = A.qa('div[dir="auto"]', art).map(A.txt).sort((a, b) => b.length - a.length)[0] || '';
    // the post's date: on its own link first; never a comment's date ("2h" under a comment links to ?comment_id=…)
    const inComment = (e) => { const c = e.closest('[role="article"]'); return (c && c !== art && art.contains(c)) || /comment_id/.test((e.closest('a') || e).getAttribute('href') || ''); };
    const times = [link, ...A.qa('a[href] , a[aria-label], a[role="link"] span', art)].filter((e) => e && !inComment(e) && (e.tagName !== 'A' || POST_HREF.test(e.getAttribute('href') || '') || e.hasAttribute('aria-label'))).map((e) => e.getAttribute('aria-label') || A.txt(e)).filter((t) => TIME_RE.test(String(t).trim()) || /^\d+ (sec|min|hour|day|week|month|year)s? ago$/i.test(String(t).trim()));
    const reactions = A.q('[aria-label*="reaction" i], [aria-label^="Like:" i], [aria-label*="like" i]', art);
    /* counts are often only in aria-labels ("1.2K comments", "345 shares", "All reactions: 4.5K") */
    const labels = A.qa('[aria-label]', art).map((e) => e.getAttribute('aria-label') || '').join('\n');
    const text2 = A.txt(art);
    /* newer layouts show the count as its own line ("All reactions:" / "1.2K") just before "34 comments" */
    const lines = (art.innerText || '').split('\n').map((l) => l.trim()).filter(Boolean);
    const reactLine = (() => {
      const k = lines.findIndex((l) => /^all reactions:?$/i.test(l)); if (k >= 0 && /^[\d.,]+\s?[KkMm]?$/.test(lines[k + 1] || '')) return lines[k + 1];
      const ci = lines.findIndex((l) => /^[\d.,]+\s?[KkMm]?\s+comments?$/i.test(l));
      for (let i = ci - 1; ci > 0 && i >= Math.max(0, ci - 3); i--) if (/^[\d.,]+\s?[KkMm]?$/.test(lines[i])) return lines[i];
      return '';
    })();
    const numAfter = (re) => { const m = text2.match(re) || labels.match(re); return m ? A.parseCount(m[1]) : null; };
    const media = A.dedupeMedia([
      ...A.mediaFromImgs(art, 200),
      ...A.qa('video', art).filter((v) => /^https?:/.test(v.currentSrc || v.src || '')).map((v) => ({ type: 'video', url: v.currentSrc || v.src })),
    ]);
    const c = A.contacts(text);
    const vids = videoIdsIn(art), hasVideoEl = !!A.q('video', art);
    let videoMissing = false;
    for (const id of vids) { if (VIDEOS[id]) media.unshift({ type: 'video', url: VIDEOS[id].url }); else videoMissing = true; }
    if (hasVideoEl && !vids.length) videoMissing = true;
    const diag = hasVideoEl || vids.length ? { hasVideoEl, ids: vids.length, known: vids.filter((i) => VIDEOS[i]).length, links: A.qa('a[href]', art).map((a) => a.getAttribute('href') || '').filter((h) => /video|reel|watch/i.test(h)).slice(0, 3).map((h) => h.replace(/\d{6,}/g, '<id>').replace(/pfbid\w+/g, 'pfbid').slice(0, 60)) } : null;
    return {
      _timeEl: link || null, _diag: diag,
      ...(isPinned(art) ? { pinned: true } : {}), id: url || undefined, url, ...(vids.length ? { videoIds: vids } : {}), ...(videoMissing ? { videoMissing: true } : {}),
      author: A.txt(authorEl) || pageName(), authorUrl: authorEl && authorEl.href ? A.abs(authorEl.href.split('?')[0]) : '',
      text, postedAt: (url && TIMES[postKey(url)] ? new Date(TIMES[postKey(url)] * 1000).toISOString() : '') || times[0] || '',
      reactions: (reactions ? A.parseCount(reactions.getAttribute('aria-label')) || A.parseCount(A.txt(reactions)) : null) || (reactLine ? A.parseCount(reactLine) : null) || numAfter(/all reactions:?\s*([\d.,]+\s?[KkMm]?)/i) || numAfter(/([\d.,]+\s?[KkMm]?)\s+reactions?/i),
      comments: numAfter(/([\d.,KkMm]+)\s+comments?/i), shares: numAfter(/([\d.,KkMm]+)\s+shares?/i),
      emailsInText: c.emails, phonesInText: c.phones, media,
    };
  }

  /** Fallback when a page doesn't mark posts with role="article": one card per distinct post permalink. */
  function permalinkCards() {
    const byId = new Map();
    for (const a of A.qa('a[href]')) {
      const h = a.getAttribute('href') || '';
      if (!POST_HREF.test(h) || /comment_id|reply_comment/.test(h)) continue;
      const id = (h.match(/\/(?:posts|videos|reel|permalink)\/([\w.-]+)/) || h.match(/(?:story_fbid|fbid|v)=([\w.-]+)/) || [])[1] || h.split('?')[0];
      if (!byId.has(id)) byId.set(id, a);
    }
    const anchors = Array.from(byId.values()), cards = [];
    for (const a of anchors) {
      let el = a;
      while (el.parentElement && el.parentElement !== document.body && !el.parentElement.matches('[role="main"],[role="feed"]')) {
        const p = el.parentElement;
        if (anchors.some((b) => b !== a && p.contains(b))) break;
        el = p;
      }
      cards.push(el);
    }
    return cards;
  }

  /** A short outline of a card (its lines, labels and link kinds, no ids), so a debug log shows how Facebook drew it. */
  function cardSketch(el) {
    const L = (el.innerText || '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 18).map((x) => x.slice(0, 40));
    const lab = Array.from(new Set(A.qa('[aria-label]', el).map((e) => (e.getAttribute('aria-label') || '').slice(0, 40)))).slice(0, 14);
    const links = Array.from(new Set(A.qa('a[href]', el).map((a) => (a.getAttribute('href') || '').replace(/^https?:\/\/[^/]+/, '').split('?')[0].replace(/\d{5,}/g, '#').replace(/pfbid\w+/g, 'pfbid').slice(0, 40)))).slice(0, 10);
    return JSON.stringify({ tag: el.tagName.toLowerCase(), role: el.getAttribute('role') || '', posinset: el.getAttribute('aria-posinset') || '', pagelet: el.getAttribute('data-pagelet') || '', lines: L, labels: lab, links });
  }

  /** Facebook scrambles the date text under a post, but shows the full date in a tooltip when you point at it. */
  /** Last resort for a post's date: its own page carries "creation_time" next to the post's id. */
  async function dateFromPage(url) {
    const r = await fetch(url, { credentials: 'include' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const html = await r.text();
    const key = postKey(url);
    const times = Array.from(html.matchAll(/"(?:creation_time|publish_time)":(\d{10})/g));
    if (!times.length) return { t: '', why: `no time in page (${html.length}b${/login|checkpoint/i.test(html.slice(0, 3000)) ? ', login page?' : ''})` };
    const at = key ? html.indexOf(key) : -1;
    if (at < 0) return { t: '', why: 'post id not in its page' }; // never guess with another post's time
    const best = times.reduce((b, m) => (Math.abs(m.index - at) < Math.abs(b.index - at) ? m : b));
    return { t: new Date(Number(best[1]) * 1000).toISOString(), why: 'next to the post id' };
  }
  async function hoverDate(a) {
    const opts = { bubbles: true, cancelable: true, view: window };
    const r = a.getBoundingClientRect(); const xy = { clientX: r.left + 3, clientY: r.top + 3 };
    const before = new Set(A.qa('[role="tooltip"]'));
    for (const t of ['pointerover', 'pointerenter', 'mouseover', 'mouseenter', 'pointermove', 'mousemove']) a.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, { ...opts, ...xy }));
    let txt = '';
    for (let i = 0; i < 10 && !txt; i++) {
      await A.sleep(150);
      const tip = A.qa('[role="tooltip"]').find((t) => !before.has(t) || A.txt(t)) || null;
      const v = tip ? A.txt(tip).replace(INVIS, '').trim() : '';
      if (v && /\d/.test(v) && v.length < 80) txt = v;
    }
    for (const t of ['pointerout', 'pointerleave', 'mouseout', 'mouseleave']) a.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, { ...opts, ...xy }));
    return txt;
  }

  async function posts(ctx) {
    const seen = new Set(), retry = {};
    let pull = 0, missing = 0, fails = 0;
    const dated = { data: 0, hover: 0, page: 0, fetched: 0, none: 0 }; let dateFails = 0;
    const wantDates = !!ctx.opts.dates;
    const log = (...a) => ctx.log && ctx.log(...a);
    const wantMedia = ctx.opts.media !== false;
    const slow = !!ctx.opts.slow;
    /** Every post currently on screen has drawn its content (not an empty placeholder). */
    const visibleReady = () => {
      const vis = articleList().filter((a) => { const r = a.getBoundingClientRect(); return r.bottom > 80 && r.top < innerHeight - 80; });
      return vis.length > 0 && vis.every((a) => (a.innerText || '').trim().length > 60);
    };
    const lastArticle = () => { const l = articleList(); return l[l.length - 1]; };
    scanScripts();
    log('info', `video addresses known at start: ${Object.keys(VIDEOS).length}`);
    await A.scrollCollect(ctx, () => {
      scanScripts(); scanTimes();
      let empty = 0, dup = 0, late = 0;
      const fresh = [];
      const arts = articleList();
      const cards = arts.length < 3 ? permalinkCards() : [];
      for (const art of arts.concat(cards)) {
        const row = parsePost(art);
        const key = row.url ? postKey(row.url) : (row.author + row.text.slice(0, 60));
        if (!row.url && !row.text && !row.media.length) { empty++; continue; }
        if (row.url) row.id = key;
        if (seen.has(key)) { dup++; continue; }
        // slow mode: a post that has not drawn its numbers yet gets two more looks before we accept it as it is
        if (slow && row.reactions == null && row.comments == null && (retry[key] = (retry[key] || 0) + 1) <= 2) { late++; continue; }
        seen.add(key);
        fresh.push(row);
      }
      pull++;
      if (pull === 1 && arts[0]) log('info', 'first post card (for diagnosis)', cardSketch(arts[0]));
      if (pull === 3) log('info', `post times known from page data: ${Object.keys(TIMES).length}; dated rows so far: ${fresh.filter((r) => r.postedAt).length}/${fresh.length}`);
      if (pull <= 3 || pull % 5 === 0 || !fresh.length) log('info', `pull ${pull}: hidden=${document.hidden} articles=${arts.length} permalinkCards=${cards.length} new=${fresh.length} empty=${empty} dup=${dup}${slow ? ' late=' + late : ''}`);
      return fresh;
    }, { async: true, process: async (fresh) => {
      let added = 0;
      for (const row of fresh) {
        if (ctx.stopped() || ctx.count() >= ctx.limit) break;
        if (row._diag) log('info', 'video post', JSON.stringify(row._diag));
        if (wantMedia && row.videoMissing && row.url && fails < 3) {
          try {
            const v = await videoFromPermalink(row, log);
            if (v.url) { row.media.unshift({ type: 'video', url: v.url }); delete row.videoMissing; log('info', 'video file found via ' + v.via, v.trail.join(' | ')); fails = 0; }
            else log('warn', 'no video file found', v.trail.join(' | '));
          } catch (e) { fails++; log('warn', 'could not open post page: ' + e.message, fails >= 3 ? 'giving up on page lookups for this run' : ''); }
          await ctx.pause();
        }
        // the slow ways to find a date (pointing at the date, opening the post's page) only when the person asked for dates
        if (wantDates && !row.postedAt && row._timeEl && row._timeEl.isConnected) {
          const t = await hoverDate(row._timeEl);
          if (t) { row.postedAt = t; dated.hover++; }
        } else if (row.postedAt) dated.data++;
        if (wantDates && !row.postedAt && row.url && dated.fetched < 40 && dateFails < 3) {
          dated.fetched++;
          try { const d = await dateFromPage(row.url); if (d.t) { row.postedAt = d.t; dated.page++; } if (dated.fetched <= 2) log('info', 'post date from its page: ' + (d.t ? 'found' : 'not found'), d.why); dateFails = 0; }
          catch (e) { dateFails++; log('warn', 'could not open post page for its date: ' + e.message, dateFails >= 3 ? 'giving up on dates for this run' : ''); }
          await ctx.pause();
        }
        if (!row.postedAt) dated.none++;
        delete row._timeEl;
        delete row._diag;
        if (row.videoMissing) missing++;
        added += ctx.emit(row);
      }
      ctx.progress(); return added;
    }, patience: slow ? 6 : 8, slow, hydrated: slow ? visibleReady : undefined, nudge: slow ? null : () => { const l = lastArticle(); if (l) l.scrollIntoView({ block: 'end' }); } });
    log('info', `post dates${wantDates ? '' : ' (slower date search is off)'}: ${dated.data} from page data, ${dated.hover} from the date tooltip, ${dated.page} from the post's page, ${dated.none} not found`, Object.keys(TIMES).slice(0, 3).map((k) => k.slice(0, 14)).join(' , '));
    if (ctx.setWarning && !wantDates && dated.none > dated.data) ctx.setWarning('Most post dates are blank: Facebook hides post dates on Pages, so Aurora cannot read them.');
    if (ctx.setWarning && missing) ctx.setWarning(`${missing} video post${missing > 1 ? 's' : ''} saved without the video file — Facebook didn't expose it. Reload the page, scroll down once so the videos load, then run again.`);
  }

  /** Comments the newer layout draws without role="article": find each comment by its "Reply" control and take the box around it
   *  that holds the commenter's link and the text. */
  function commentBoxes(scope) {
    const out = [];
    for (const b of A.qa('[role="button"], div[role="button"] span, span', scope)) {
      if (!/^(reply|responder|répondre|antworten|rispondi|responder a)$/i.test(A.txt(b))) continue;
      let el = b;
      for (let i = 0; i < 8 && el.parentElement && el.parentElement !== scope; i++) {
        el = el.parentElement;
        if (A.q('a[href]', el) && A.qa('div[dir="auto"], span[dir="auto"]', el).some((d) => A.txt(d).length > 0) && (el.innerText || '').split('\n').filter((x) => x.trim()).length >= 3) break;
      }
      if (!out.includes(el)) out.push(el);
    }
    return out.filter((el) => !out.some((o) => o !== el && el.contains(o))); // keep the smallest box per comment
  }
  async function comments(ctx) {
    const scope = A.q('[role="dialog"] [role="article"]')?.closest('[role="dialog"]') || A.q('[role="main"]') || document;
    const log = (...a) => ctx.log && ctx.log(...a);
    // the comments list may be closed under the post: open it once ("107 comments")
    if (!A.qa('[role="article"][aria-label*="omment" i]', scope).length) {
      const opener = A.qa('[role="button"], span[dir="auto"]', scope).find((e) => /^[\d.,]+\s?[KkMm]?\s+comments?$/i.test(A.txt(e)));
      if (opener) { log('info', 'comments: opening the comments list'); try { (opener.closest('[role="button"]') || opener).click(); } catch (_) {} await A.sleep(2000); }
    }
    /* Facebook shows "Most relevant" comments first (a short list). Switch the list to "All comments". */
    const SORT = /^(most relevant|newest|top comments|all comments|relevance|más relevantes|todos los comentarios)\b/i;
    const sortIn = (root) => A.qa('[role="button"], [aria-haspopup], span[dir="auto"], span, div', root).find((e) => A.txt(e).length < 40 && SORT.test(A.txt(e).replace(INVIS, '').trim()));
    const sorterText = sortIn(scope) || sortIn(document);
    const sorter = sorterText && (sorterText.closest('[role="button"], [aria-haspopup]') || sorterText);
    if (sorter && !/^all comments$/i.test(A.txt(sorter))) {
      try { sorter.click(); } catch (_) {}
      let item = null;
      for (let i = 0; i < 12 && !item; i++) { await A.sleep(300); item = A.qa('[role="menuitem"], [role="menuitemradio"], [role="option"], [role="menu"] [role="button"]').find((e) => /^all comments/i.test(A.txt(e))); }
      if (item) { try { (item.closest('[role="menuitem"], [role="menuitemradio"], [role="option"], [role="button"]') || item).click(); } catch (_) {} await A.sleep(2500); log('info', 'comments: switched the list to "All comments"'); }
      else { log('warn', 'comments: could not switch to "All comments" — reading the comments Facebook shows'); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }
    } else log('info', `comments: list order ${sorter ? '"' + A.txt(sorter) + '"' : 'control not found'}`, sorter ? '' : JSON.stringify(Array.from(new Set(A.qa('[role="button"], [aria-haspopup], span', document).filter((e) => /relevant|newest|comments|sort|filter|order/i.test(A.txt(e))).concat(A.qa('[role="button"], [aria-haspopup]', scope)).map((e) => A.txt(e).replace(INVIS, '').slice(0, 30)).filter((t) => t && t.length < 30))).slice(0, 25)));
    const clicked = new WeakMap(); let clicks = 0; // Facebook may reuse the same button for the next batch: press again after a few seconds
    const MORE = /^(view|see) (more|previous|all|\d+ more|\d+ previous)\b.*(comments?|repl(y|ies))|^view (all )?\d+ repl(y|ies)|^\d+ repl(y|ies)$|^(more|previous) comments|^.+ replied\b.*repl(y|ies)/i;
    const clickMore = () => {
      const c0 = clicks;
      for (const b of A.qa('[role="button"], span[dir="auto"]', scope)) {
        const t = A.txt(b);
        if (t.length > 60 || !MORE.test(t)) continue;
        const btn = b.closest('[role="button"]') || b;
        if (Date.now() - (clicked.get(btn) || 0) < 1500) continue; clicked.set(btn, Date.now()); clicks++;
        try { btn.click(); } catch (_) {}
      }
      return clicks > c0;
    };
    let pressed = false;
    const seen = new Set(), skip = { noAuthor: 0, noText: 0, dup: 0 };
    let pulls = 0;
    // on a post's own page the comments often scroll inside a box, not the page
    const boxScroller = () => { const b = A.qa('[role="article"][aria-label*="omment" i]', scope).pop(); for (let el = b && b.parentElement; el && el !== document.body; el = el.parentElement) { if (el.scrollHeight > el.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el; } return null; };
    await A.scrollCollect(ctx, () => {
      pressed = clickMore();
      let added = 0;
      let boxes = A.qa('[role="article"][aria-label*="omment" i], [role="article"] [role="article"]', scope);
      if (!boxes.length) boxes = commentBoxes(scope);
      if (pulls++ < 2) log('info', `comments pull: articles=${A.qa('[role="article"]', scope).length} boxes=${boxes.length} hidden=${document.hidden}`, boxes[0] ? cardSketch(boxes[0]) : '');
      for (const el of boxes) {
        // only this comment's own parts, not the replies nested inside it
        const own = (sel) => A.qa(sel, el).filter((x) => { const c = x.parentElement && x.parentElement.closest('[role="article"]'); return !c || c === el || !el.contains(c); });
        const links = own('a[href]');
        // the name link (Facebook adds ?comment_id=… to it, so that must not rule it out)
        const authorEl = links.find((a) => { const t = A.txt(a); return t.length > 1 && t.length < 80 && !TIME_RE.test(t) && profileOf(a.href); }) || links.find((a) => A.txt(a).length > 1 && A.txt(a).length < 80 && !TIME_RE.test(A.txt(a)));
        const author = A.txt(authorEl);
        const JUNK = /^(reply|like|see translation|edited|author|top fan|follow|share|·|\d+|hide|see more|most relevant|all comments|view (all )?\d* ?repl(y|ies)|.* replied)$/i;
        let body = own('div[dir="auto"], span[dir="auto"]').map(A.txt).filter((t) => t && t !== author && !TIME_RE.test(t) && !DATE_LIKE.test(t) && !JUNK.test(t)).sort((a, b) => b.length - a.length)[0] || '';
        if (!body) { // text not in a dir="auto" box: take this comment's own lines (its replies' lines left out)
          const nested = new Set(A.qa('[role="article"]', el).filter((x) => x !== el).flatMap((x) => (x.innerText || '').split('\n').map((l) => l.trim())));
          body = (el.innerText || '').split('\n').map((l) => l.replace(INVIS, '').trim()).filter((l) => l && !l.includes(author) && !nested.has(l) && !TIME_RE.test(l) && !DATE_LIKE.test(l) && !JUNK.test(l)).sort((a, b) => b.length - a.length)[0] || '';
        }
        // a comment that is only a photo, GIF or sticker has no text: keep it, marked
        let gif = /^giphy$/i.test(body); if (gif) body = '';
        const pic = gif || (!body && own('img, video, [role="img"], a[href*="/photo"]').some((m) => m.tagName === 'VIDEO' || m.tagName === 'A' || Math.max(m.width || 0, m.naturalWidth || 0, m.clientWidth || 0) > 60 || /giphy|sticker|gif/i.test((m.getAttribute('alt') || '') + (m.getAttribute('aria-label') || '') + (m.src || ''))));
        if (!author || (!body && !pic)) { skip[!author ? 'noAuthor' : 'noText']++; if (skip.noText === 1 && author && !body) log('info', 'comment without text (for diagnosis)', cardSketch(el)); continue; }
        const cid = links.map((a) => commentIdOf(a.href)).find(Boolean) || '';
        const key = cid || author + '|' + body.slice(0, 80);
        if (seen.has(key)) { skip.dup++; continue; } seen.add(key);
        const timeEl = links.find((a) => TIME_RE.test(A.txt(a))) || own('[aria-label]').find((e) => TIME_RE.test(e.getAttribute('aria-label') || ''));
        const t = timeEl ? (TIME_RE.test(A.txt(timeEl)) ? A.txt(timeEl) : timeEl.getAttribute('aria-label')) : '';
        const post = location.href.split('?')[0];
        added += ctx.emit({ id: key, author, authorUrl: authorEl ? ((profileOf(authorEl.href) || {}).url || A.abs(authorEl.href.split('?')[0])) : '', text: body || (gif ? '[GIF]' : '[photo / GIF]'), postedAt: t, url: cid ? post + '?comment_id=' + encodeURIComponent(cid) : post });
      }
      if (pulls <= 3 || pulls % 10 === 0) log('info', `comments read: ${added} new, skipped ${JSON.stringify(skip)}, "view more" pressed ${clicks}`, pulls === 2 ? JSON.stringify(A.qa('[role="button"]', scope).map(A.txt).filter((t) => t && t.length < 50 && /comment|repl|more|previous/i.test(t)).slice(0, 12)) : '');
      ctx.progress(); return added;
    }, { patience: 8, container: boxScroller, async: true, process: async (n) => { if (pressed) await A.sleep(1800); return n; } });
  }

  async function groupMembers(ctx) {
    const seen = new Set();
    await A.scrollCollect(ctx, () => {
      let added = 0;
      for (const a of A.qa('a[href*="/groups/"][href*="/user/"]', A.q('[role="main"]') || document)) {
        const m = a.href.match(/\/user\/(\d+)/);
        const name = A.txt(a);
        if (!m || !name || seen.has(m[1])) continue;
        const card = a.closest('[role="listitem"], [role="list"] > div, div[data-visualcompletion]') || a.parentElement;
        const lines = A.txt(card).replace(name, '').trim();
        seen.add(m[1]);
        added += ctx.emit({ id: m[1], name, profileUrl: 'https://www.facebook.com/' + m[1], about: lines.slice(0, 200), avatar: (A.q('img', card) || {}).src || '' });
      }
      ctx.progress(); return added;
    });
  }

  function lines(el) { return (el.innerText || '').split('\n').map((s) => s.trim()).filter(Boolean); }

  function parseListingCard(a) {
    const id = (a.href.match(/\/marketplace\/item\/(\d+)/) || [])[1];
    const L = lines(a);
    const price = L.find((x) => /(?:[$€£¥₹₦₱]|\b(?:USD|EUR|GBP|CAD|AUD)\b)\s?[\d.,]+|[\d.,]+\s?(?:[$€£]|USD|EUR)|^free$/i.test(x)) || '';
    const rest = L.filter((x) => x !== price);
    const img = A.q('img', a);
    return { id, url: `https://www.facebook.com/marketplace/item/${id}/`, title: rest[0] || '', price, location: rest[1] || '', image: img ? img.src : '', media: img ? [{ type: 'image', url: img.src }] : [] };
  }

  async function marketplaceList(ctx) {
    const seen = new Set();
    await A.scrollCollect(ctx, () => {
      let added = 0;
      for (const a of A.qa('a[href*="/marketplace/item/"]', A.q('[role="main"]') || document)) {
        const id = (a.href.match(/\/marketplace\/item\/(\d+)/) || [])[1];
        if (!id || seen.has(id)) continue; seen.add(id);
        added += ctx.emit(parseListingCard(a));
      }
      ctx.progress(); return added;
    });
  }

  async function marketplaceItem(ctx) {
    A.expandText(document);
    const ld = A.ldJSON().find((j) => /Product|Offer|Vehicle/i.test(j['@type'] || '')) || {};
    const id = (location.pathname.match(/item\/(\d+)/) || [])[1];
    const h1 = A.txt(A.q('h1'));
    const body = A.txt(A.q('[role="main"]') || document.body);
    const seller = A.q('a[href*="/marketplace/profile/"]') || A.q('a[href*="/marketplace/seller/"]');
    const price = (ld.offers && ld.offers.price && `${ld.offers.priceCurrency || ''} ${ld.offers.price}`.trim()) || (body.match(/(?:[$€£¥₹]|\b[A-Z]{3}\b)\s?[\d.,]+/) || [''])[0];
    const desc = ld.description || A.qa('div[dir="auto"], span[dir="auto"]').map(A.txt).sort((a, b) => b.length - a.length)[0] || '';
    const c = A.contacts(desc);
    const imgs = A.dedupeMedia(A.mediaFromImgs(document, 250));
    ctx.emit({
      id, url: location.href.split('?')[0], title: ld.name || h1, price, description: desc,
      location: (body.match(/Listed .*? in ([^·\n]+)/i) || [])[1] || '', seller: A.txt(seller), sellerUrl: seller ? A.abs(seller.href.split('?')[0]) : '',
      emailsInText: c.emails, phonesInText: c.phones, media: imgs,
    });
  }

  const INVIS = /[\u200b-\u200f\u2060\ufeff\u00ad]/g;
  const NOT_CATEGORY = /^(sign up|log in|create new account|forgot password|not now|follow|following|message|like|liked|see all|see more|more|share|search|links|contact info|·.*)$/i;
  /** The lines under "28M followers • 52 following" once Facebook has drawn them (it fills the Intro in a moment later). */
  async function introLines(ctx) {
    let L = [];
    for (let i = 0; i < 16; i++) {
      L = A.qa('[role="main"]').map((m) => m.innerText || '').join('\n').split('\n').map((x) => x.replace(INVIS, '').trim()).filter(Boolean);
      const f = L.findIndex((x) => /\bfollowers?\b/i.test(x) && x.length < 80);
      const after = f >= 0 ? L.slice(f + 1, f + 6) : [];
      if (after.some((x) => x.length > 12 && !/^·/.test(x) && !NOT_CATEGORY.test(x))) break;
      if (i === 0) ctx.log && ctx.log('info', 'page details: waiting for the Intro to draw');
      if (i === 3) { const el = document.scrollingElement || document.documentElement; el.scrollBy({ top: 400 }); }
      await A.sleep(500);
    }
    return L;
  }
  async function pageInfo(ctx) {
    A.expandText(document);
    const IL = await introLines(ctx);
    const NOT_NAME = /^(chats?|messenger|notifications|menu|facebook|home|friends|watch|marketplace|groups|search results?|create|contacts)$/i;
    const titleName = (A.meta('og:title') || document.title || '').replace(/^\(\d+\+?\)\s*/, '').replace(/\s*[|\-–]\s*Facebook\s*$/i, '').trim();
    const heads = [...A.qa('[role="main"] h1'), ...A.qa('h1')].map((h) => A.txt(h).replace(INVIS, '').trim()).filter((t) => t && !NOT_NAME.test(t));
    const goodTitle = NOT_NAME.test(titleName) ? '' : titleName;
    const fi = IL.findIndex((x) => /\bfollowers?\b/i.test(x) && x.length < 80);
    const above = fi > 0 ? IL.slice(Math.max(0, fi - 3), fi).reverse().find((x) => x.length > 1 && x.length < 100 && !NOT_NAME.test(x) && !NOT_CATEGORY.test(x) && !/^[·•]|\d+\s*(likes|following)/i.test(x)) : '';
    const name = (goodTitle && heads.find((t) => t === goodTitle)) || heads[0] || goodTitle || above || '';
    const main = A.q('[role="main"]') || document.body;
    const full = main.innerText || '';
    const c = A.contacts(full);
    const links = A.qa('a[href]', main).map((a) => a.href);
    // the page's own links only: not links inside its posts (a post can link anywhere)
    const inPost = (a) => !!a.closest('[role="article"], [aria-posinset], [data-pagelet^="TimelineFeedUnit"], [data-pagelet*="FeedUnit"]');
    const outU = (h) => { if (!/l\.facebook\.com\/l\.php/.test(h)) return null; try { return new URL(h).searchParams.get('u'); } catch (_) { return null; } };
    // the page's action button ("Sign up", "Shop now", "Book now"…) is not one of its websites: keep it in its own column
    const CTA = /^(sign up|shop now|book now|learn more|contact us|send email|call now|order now|get quote|apply now|donate|watch video|play game|use app|register|subscribe|start order|see menu|get tickets|buy tickets|install now|visit website|reserve|get directions)$/i;
    const own = A.qa('a[href]', main).filter((a) => !inPost(a) && outU(a.href));
    const isCta = (a) => CTA.test((A.txt(a) || a.getAttribute('aria-label') || '').replace(INVIS, '').trim()) || !!a.closest('[role="button"]') && CTA.test(A.txt(a.closest('[role="button"]')).trim());
    const ext = own.filter((a) => !isCta(a)).map((a) => outU(a.href));
    const actionLink = (own.find(isCta) && outU(own.find(isCta).href)) || '';
    const mails = A.qa('a[href^="mailto:"]', main).map((a) => a.getAttribute('href').slice(7).split('?')[0]);
    const tels = A.qa('a[href^="tel:"]', main).map((a) => a.getAttribute('href').slice(4));
    const followers = (full.match(/([\d.,]+[KkMm]?)\s+(followers|people follow this)/i) || [])[1];
    const likes = (full.match(/([\d.,]+[KkMm]?)\s+(likes|people like this)/i) || [])[1];
    const cover = A.q('img[data-imgperflogname="profileCoverPhoto"]');
    const avatar = A.q('svg[role="img"] image, a[aria-label*="profile" i] img');
    const address = A.txt(A.q('a[href*="google.com/maps"], a[href*="maps.google"]'));
    // Facebook may draw several main areas (header, timeline): read the Intro from all of them, and accept
    // "Page · Category" on one line or split over two or three lines
    const L = IL.length ? IL : full.split('\n').map((x) => x.replace(INVIS, '').trim()).filter(Boolean);
    const J = L.join('\n');
    const cm = J.match(/(?:^|\n)(?:Page|Profile|Página|Perfil)\s*(?:\n\s*)?[·•]\s*(?:\n\s*)?([^\n·•]{2,80})/i);
    let cat = cm && !NOT_CATEGORY.test(cm[1].trim()) ? cm[1] : '';
    const intro = L.findIndex((x) => /^(intro|presentación|présentation)$/i.test(x));
    let introBio = intro >= 0 && L[intro + 1] && !/^(Page|Profile|Página|Perfil)\b/i.test(L[intro + 1]) && !/^[·•]/.test(L[intro + 1]) && L[intro + 1].length > 3 ? L[intro + 1] : '';
    /* Newer page layout (seen on NASA): no "Intro" title and no "Page ·". Under "28M followers • 52 following" come the bio
       line(s), then the category on its own line, then "Links" / "Contact info". */
    if (!cat || !introBio) {
      const f = L.findIndex((x) => /\bfollowers?\b/i.test(x) && x.length < 80);
      // headings that end the Intro; buttons ("Sign up", "Follow", "Search") are skipped, not treated as an end
      const SECTION = /^(links|contact info|details|websites and social links|basic info|photos|videos|reels|posts|about|mentions|reviews|see all|page transparency|featured|events|intro|all|people)$/i;
      const BUTTON = /^(sign up|log in|follow|following|message|like|liked|search|more|share|see more|create new account|not now)$/i;
      const pageNm = (name || '').trim();
      if (f >= 0) {
        const block = []; let i = f + 1;
        for (; i < L.length && block.length < 6; i++) {
          if (SECTION.test(L[i])) break;
          if (BUTTON.test(L[i]) || /^·/.test(L[i]) || NOT_CATEGORY.test(L[i])) continue;
          if (pageNm && (L[i] === pageNm || L[i] === titleName)) continue; // the page's name repeated
          block.push(L[i]);
        }
        if (block.length) {
          // a category is short, a few words, with no sentence ending, link, email or number ("Government organization")
          const catLike = (x) => x.length <= 50 && x.split(/\s+/).length <= 5 && !/[.!?✨…]$/.test(x) && !/[\u{1F300}-\u{1FAFF}]/u.test(x) && !/https?:|@|\d{3}|\.(com|org|gov|net)\b/.test(x);
          const ci = block.findIndex(catLike);
          if (!cat && ci >= 0) cat = block[ci];
          if (!introBio) introBio = block.filter((x, k) => !(k === ci && cat === x)).join('\n');
        }
      }
    }
    if (!cat || !introBio) ctx.log && ctx.log('info', `page details: category ${cat ? 'found' : 'NOT found'}, bio ${introBio ? 'found' : 'NOT found'} (main areas: ${A.qa('[role="main"]').length})`, JSON.stringify((() => { const f = L.findIndex((x) => /\bfollowers?\b/i.test(x)); return (intro >= 0 ? L.slice(intro, intro + 12) : f >= 0 ? L.slice(f, f + 12) : L.slice(0, 12)).map((x) => x.slice(0, 50)); })()));
    ctx.emit({
      id: location.pathname + location.search, name, url: location.href.split('?')[0],
      category: cat.trim(), followers: A.parseCount(followers), likes: A.parseCount(likes),
      emails: Array.from(new Set([...mails, ...c.emails])), phones: Array.from(new Set([...tels, ...c.phones])),
      actionLink,
      websites: (() => { const m = new Map(); for (const u of ext) { let k = u; try { const x = new URL(u); ['fbclid', 'utm_source', 'utm_medium', 'utm_campaign'].forEach((q) => x.searchParams.delete(q)); k = x.href.replace(/\/$/, ''); } catch (_) {} if (!m.has(k.replace(/^https?:\/\/(www\.)?/, ''))) m.set(k.replace(/^https?:\/\/(www\.)?/, ''), k); } return Array.from(m.values()); })(), address,
      bio: (introBio || A.meta('og:description') || '').slice(0, 500),
      media: A.dedupeMedia([cover && { type: 'image', url: cover.src }, avatar && { type: 'image', url: avatar.getAttribute('href') || avatar.src }].filter(Boolean)),
    });
    ctx.progress('Tip: open the "About" tab for more contact details.');
  }

  /* ---------- people (friends / followers / following / reactors / commenters) ---------- */
  function profileOf(href) {
    let u; try { u = new URL(href, location.href); } catch (_) { return null; }
    if (!/(^|\.)facebook\.com$/.test(u.hostname)) return null;
    const seg = u.pathname.split('/').filter(Boolean);
    if (seg[0] === 'profile.php' && u.searchParams.get('id')) return { key: u.searchParams.get('id'), url: `${FB}/profile.php?id=${u.searchParams.get('id')}` };
    if (seg[0] === 'groups' && seg[2] === 'user' && seg[3]) return { key: seg[3], url: `${FB}/${seg[3]}` };
    if (seg.length === 1 && !RESERVED.test(seg[0]) && !TABS.test(seg[0])) return { key: seg[0], url: `${FB}/${seg[0]}` };
    return null;
  }
  function readPeople(root, seen, ctx, extra = {}) {
    let added = 0;
    for (const a of A.qa('a[href]', root)) {
      const pr = profileOf(a.href);
      const name = A.txt(a);
      if (!pr || !name || name.length > 80 || seen.has(pr.key)) continue;
      if (/^(see all|view|message|add friend|follow|following|friends|more)$/i.test(name)) continue;
      seen.add(pr.key);
      const card = a.closest('[role="listitem"], [role="article"]') || a.parentElement.parentElement || a;
      const lines = (card.innerText || '').split('\n').map((x) => x.trim()).filter((x) => x && x !== name && !/^(add friend|message|follow|following|friends|remove|confirm|delete)$/i.test(x));
      const img = A.q('img', card);
      added += ctx.emit({ id: pr.key, name, profileUrl: pr.url, about: lines.slice(0, 2).join(' · ').slice(0, 160), avatar: img ? img.src : '', ...extra });
    }
    return added;
  }

  async function people(ctx) {
    const seen = new Set();
    const list = (location.pathname + location.search).match(/friends_mutual|friends|followers|following/i);
    await A.scrollCollect(ctx, () => { const n = readPeople(A.q('[role="main"]') || document, seen, ctx, { list: list ? list[0].toLowerCase() : '' }); ctx.progress(); return n; }, { patience: 7 });
    if (ctx.count() === 0 && ctx.setWarning) ctx.setWarning('No people were found. Facebook only shows these lists when the profile owner allows it — check the list is visible to you.');
  }

  /** Open a dialog by clicking a control, wait for it, and return it. */
  async function openDialog(find, ctx, what) {
    const before = A.qa('[role="dialog"]').length;
    const btn = find();
    ctx.log('info', `${what}: control ${btn ? 'found' : 'NOT found'}`);
    if (btn) { btn.click(); for (let i = 0; i < 20; i++) { await A.sleep(300); const d = A.qa('[role="dialog"]'); if (d.length > before || (before && d.length)) return d[d.length - 1]; } }
    return A.qa('[role="dialog"]').pop() || null;
  }

  async function reactors(ctx) {
    const scope = A.q('[role="dialog"] [role="article"]') ? A.q('[role="dialog"]') : (A.q('[role="main"]') || document);
    const dlg = await openDialog(() => A.qa('[role="button"], a, span[role="button"]', scope).find((e) => /(see who reacted|people reacted|all reactions|reactions?:|^\d[\d.,KkMm]* (reactions?|likes?))/i.test(e.getAttribute('aria-label') || '')) || A.qa('[role="button"]', scope).find((e) => /^\d[\d.,KkMm]*$/.test(A.txt(e)) && e.querySelector('img,i,svg')), ctx, 'reactions');
    if (!dlg) throw new Error('Couldn\'t open the list of people who reacted. Click the reaction count under the post so the list pops up, then press Start again.');
    const box = A.qa('div', dlg).find((d) => d.scrollHeight > d.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(d).overflowY)) || undefined;
    const seen = new Set();
    await A.scrollCollect(ctx, () => { const n = readPeople(A.qa('[role="dialog"]').pop() || dlg, seen, ctx, { list: 'reactions', post: location.href.split('?')[0] }); ctx.progress(); return n; }, { container: box, patience: 6 });
  }

  async function commenters(ctx) { await A.commenters(ctx, comments); }

  async function groupInfo(ctx) {
    const main = A.q('[role="main"]') || document.body;
    const txt = main.innerText || '';
    const name = A.txt(A.q('h1')) || A.meta('og:title');
    const members = (txt.match(/([\d.,]+[KkMm]?)\s+(?:total\s+)?members?/i) || [])[1];
    const privacy = (txt.match(/\b(Public|Private|Visible|Hidden)\s+group/i) || [])[0] || '';
    const posts = (txt.match(/([\d.,]+[KkMm]?)\s+(?:new\s+)?posts?\s+(?:today|this week|in the last)/i) || [])[0] || '';
    ctx.emit({ id: location.pathname.split('/')[2], name, url: location.href.split('?')[0], members: A.parseCount(members), privacy, activity: posts, about: (A.meta('og:description') || '').slice(0, 600), media: A.meta('og:image') ? [{ type: 'image', url: A.meta('og:image') }] : [] });
  }

  async function audit(ctx) { await A.runAudit(ctx, { platform: 'facebook', profile: pageInfo, posts, nPosts: 20, media: false, slow: true, ready: () => { const m = A.q('[role="main"]') || document.body, t = m.innerText || ''; return !!A.q('h1') && t.length > 250 && /follower|like|people follow this|About|Posts/i.test(t); } }); }

  A.register('facebook', {
    name: 'Facebook', hosts: /(^|\.)facebook\.com$/, detect,
    kinds: ['page_info', 'posts', 'comments', 'commenters', 'reactors', 'people', 'people_friends', 'people_followers', 'people_following', 'group_info', 'group_members', 'marketplace_list', 'marketplace_item', 'audit'],
    tasks: { audit, page_info: pageInfo, posts, comments, commenters, reactors, people, people_friends: people, people_followers: people, people_following: people, group_info: groupInfo, group_members: groupMembers, marketplace_list: marketplaceList, marketplace_item: marketplaceItem, marketplace_seller: pageInfo },
    _test: { parsePost, parseListingCard, detect, articleList, postKey, commentBoxes },
  });
})();
