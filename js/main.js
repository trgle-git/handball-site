/* Shared layout, language switch, channel tracking and helpers. */
(function () {
  'use strict';

  /* ---------- Storage (never throws) ---------- */
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
    },
    remove(key) {
      try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
    }
  };

  /* Both languages are rendered; CSS shows the active one. */
  const b = (fi, sv, en) => `<span lang="fi">${fi}</span><span lang="sv">${sv == null ? fi : sv}</span><span lang="en"${en == null ? ' data-missing-en' : ''}>${en == null ? fi : en}</span>`;
  const bo = (obj) => b(obj.fi, obj.sv, obj.en);
  const LANGS = ['fi', 'sv', 'en'];

  const page = document.body.dataset.page || '';

  /* ---------- Language ---------- */
  const params = new URLSearchParams(location.search);
  let lang = params.get('lang') || store.get('hub_lang', 'fi');
  if (!LANGS.includes(lang)) lang = 'fi';
  const langListeners = [];

  function applyLang(next) {
    lang = next;
    const root = document.documentElement;
    root.lang = lang;
    root.dataset.lang = lang;
    store.set('hub_lang', lang);
    // Attributes that can't hold <span>s
    document.querySelectorAll('[data-ph-fi]').forEach(el => { el.placeholder = el.dataset['ph' + cap(lang)]; });
    document.querySelectorAll('[data-aria-fi]').forEach(el => { el.setAttribute('aria-label', el.dataset['aria' + cap(lang)]); });
    document.querySelectorAll('[data-text-fi]').forEach(el => { el.textContent = el.dataset['text' + cap(lang)]; });
    const t = document.body.dataset['title' + cap(lang)];
    if (t) document.title = t;
    document.querySelectorAll('.lang-switch button').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang)));
    langListeners.forEach(fn => fn(lang));
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- Channel tracking ----------
     Every visit and sign-up is tagged with the channel that brought the family.
     Arrival links carry ?utm_source=...&utm_medium=...&utm_campaign=... (e.g. on the QR flyer). */
  const src = params.get('utm_source') || params.get('src');
  if (src) {
    store.set('hub_channel', {
      source: src,
      medium: params.get('utm_medium') || '',
      campaign: params.get('utm_campaign') || '',
      at: Date.now()
    });
  }
  const channel = () => store.get('hub_channel', null) || { source: 'direct', medium: '', campaign: '' };

  function track(type, data) {
    const log = store.get('hub_events', []);
    const ch = channel();
    log.push(Object.assign({ type, page, lang, channel: ch.source, campaign: ch.campaign, t: Date.now() }, data || {}));
    store.set('hub_events', log.slice(-1000));
  }

  /* ---------- Layout ---------- */
  const NAV = [
    ['home', 'index.html', 'Etusivu', 'Startsida', 'Home'],
    ['groups', 'find-group.html', 'Löydä ryhmä', 'Hitta en grupp', 'Find a group'],
    ['events', 'events.html', 'Tapahtumat ja ottelut', 'Evenemang och matcher', 'Events and games'],
    ['gallery', 'gallery.html', 'Galleria', 'Galleri', 'Gallery'],
    ['benefits', 'benefits.html', 'Perhe-edut ja kumppanit', 'Familjeförmåner och partner', 'Family benefits and partners'],
    ['faq', 'faq.html', 'Usein kysyttyä', 'Vanliga frågor', 'FAQ']
  ];

  const navLinks = NAV.map(([id, href, fi, sv, en]) =>
    `<li><a href="${href}"${id === page ? ' aria-current="page"' : ''}>${b(fi, sv, en)}</a></li>`).join('');

  const mockupBar = `
    <div class="mockup-bar" role="note">
      <span>${b('Mockup – esimerkkisisältöä', 'Mockup – exempelinnehåll', 'Mockup – sample content')}</span>
      <button type="button" id="open-tracking">${b('Kanava', 'Kanal', 'Channel')}: <span id="channel-label"></span> · ${b('Seuranta', 'Spårning', 'Tracking')}</button>
    </div>`;

  const header = `
    <div class="wrap header-inner">
      <a class="brand" href="index.html">
        <span class="brand-ball" aria-hidden="true"></span>
        <span class="brand-name">${b('Käsipallo<b>perhe</b>', 'Handbolls<b>familjen</b>', 'Handball<b>Family</b>')}
          <span class="brand-sub">${b('Suomen Käsipalloliitto', 'Finlands Handbollförbund', 'Finnish Handball Federation')}</span>
        </span>
      </a>
      <img class="fed-logo" src="Image/logo.png" alt="Suomen Käsipalloliitto – Finnish Handball Federation" width="2170" height="802">
      <div class="lang-switch" role="group" aria-label="Kieli / Språk / Language">
        <button type="button" data-lang="fi" aria-label="Suomeksi">FI</button>
        <button type="button" data-lang="sv" aria-label="På svenska">SV</button>
        <button type="button" data-lang="en" aria-label="In English">EN</button>
      </div>
      <button type="button" class="menu-toggle" aria-expanded="false" aria-controls="main-nav">
        <span class="bars" aria-hidden="true"><span></span></span><span class="menu-label">${b('Valikko', 'Meny', 'Menu')}</span>
      </button>
    </div>
    <nav class="main-nav" id="main-nav" aria-label="Main">
      <ul>${navLinks}</ul>
    </nav>`;

  const schoolLink = new URL('index.html?utm_source=school-newsletter&utm_medium=wilma&utm_campaign=pilot', location.href).href;

  const footer = `
    <svg class="crayon crayon--footer" viewBox="0 0 420 60" aria-hidden="true" focusable="false"><defs><filter id="crayon-footer" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="14" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.5" xChannelSelector="R" yChannelSelector="G" result="r"/><feTurbulence type="fractalNoise" baseFrequency="1.8" numOctaves="1" seed="21" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.6 0 0 0 2.05" result="m"/><feComposite in="r" in2="m" operator="in"/></filter></defs><g filter="url(#crayon-footer)" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 38 C30 14 56 10 82 26 C108 44 128 52 156 36 C186 18 208 12 236 30 C262 48 290 50 318 32 C346 14 372 12 416 22" stroke-width="4"/><path d="M4 38 C30 14 56 10 82 26 C108 44 128 52 156 36 C186 18 208 12 236 30 C262 48 290 50 318 32 C346 14 372 12 416 22" stroke-width="1.8" opacity=".55" transform="translate(1.2 -0.8)"/></g></svg>
    <div class="wrap">
      <div class="footer-grid">
        <div>
          <img class="fed-logo" src="Image/logo.png" alt="Suomen Käsipalloliitto – Finnish Handball Federation" width="2170" height="802">
          <p>${b('Käsipalloperhe on Suomen Käsipalloliiton sivusto lasten perheille. Kokeile käsipalloa ilmaiseksi – suomeksi tai ruotsiksi.',
                 'Handbollsfamiljen är Finlands Handbollförbunds webbplats för barnfamiljer. Prova handboll gratis – på svenska eller finska.',
                 'Handball Family is the Finnish Handball Federation’s website for families with children. Try handball for free – in Finnish or Swedish groups.')}</p>
          <div class="socials" aria-label="Social media">
            <a href="#" aria-label="Instagram"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.3" cy="6.7" r="1.3" fill="currentColor"/></svg></a>
            <a href="#" aria-label="TikTok"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16.6 2h-3.4v13.3a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9.1a6.3 6.3 0 1 0 5.4 6.2V8.6a7.9 7.9 0 0 0 4.4 1.4V6.6a4.5 4.5 0 0 1-4.4-4.6z"/></svg></a>
            <a href="#" aria-label="Facebook"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="M13.5 22v-8.2h2.8l.4-3.3h-3.2V8.4c0-.9.3-1.6 1.6-1.6h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.3h2.8V22h3.4z"/></svg></a>
            <a href="#" aria-label="YouTube"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="M22 8.2a3 3 0 0 0-2.1-2.1C18 5.6 12 5.6 12 5.6s-6 0-7.9.5A3 3 0 0 0 2 8.2 31 31 0 0 0 1.6 12 31 31 0 0 0 2 15.8a3 3 0 0 0 2.1 2.1c1.9.5 7.9.5 7.9.5s6 0 7.9-.5a3 3 0 0 0 2.1-2.1c.3-1.2.4-2.5.4-3.8s-.1-2.6-.4-3.8zM10 15.2V8.8l5.2 3.2-5.2 3.2z"/></svg></a>
          </div>
        </div>
        <div>
          <h3>${b('Sivut', 'Sidor', 'Pages')}</h3>
          <ul>${NAV.map(([, href, fi, sv, en]) => `<li><a href="${href}">${b(fi, sv, en)}</a></li>`).join('')}</ul>
        </div>
        <div>
          <h3>${b('Yhteystiedot', 'Kontakt', 'Contact')}</h3>
          <ul>
            <li><a href="mailto:perhe@example.fi">perhe@example.fi</a></li>
            <li><a href="tel:+358400000000">+358 40 000 0000</a></li>
            <li>${b('Arkisin klo 9–16', 'Vardagar kl. 9–16', 'Weekdays 9am–4pm')}</li>
            <li class="small" style="opacity:.75">${b('(paikkamerkkiyhteystiedot)', '(platshållarkontakt)', '(placeholder contact details)')}</li>
          </ul>
        </div>
        <div>
          <h3>${b('Kouluille ja seuroille', 'För skolor och föreningar', 'For schools and clubs')}</h3>
          <p class="small">${b('Jaa tämä linkki Wilmassa tai koulun tiedotteessa:', 'Dela den här länken i Wilma eller skolans nyhetsbrev:', 'Share this link in Wilma or your school newsletter:')}</p>
          <div class="copy-line">
            <input type="text" readonly value="${schoolLink}" aria-label="School link">
            <button type="button" class="btn btn--sun btn--sm" data-copy="${schoolLink}">${b('Kopioi', 'Kopiera', 'Copy')}</button>
          </div>
          <p class="small" style="margin-top:10px">${b('Seurat: <a href="mailto:perhe@example.fi">listaa lasten ryhmänne</a> – ilmoittautumiset tulevat suoraan teille.',
                                                       'Föreningar: <a href="mailto:perhe@example.fi">lista era barngrupper</a> – anmälningarna kommer direkt till er.',
                                                       'Clubs: <a href="mailto:perhe@example.fi">list your kids’ groups</a> – sign-ups come straight to you.')}</p>
        </div>
      </div>
      <div class="footer-bottom">
        <details class="privacy" id="privacy">
          <summary>${b('Tietosuojaseloste', 'Dataskyddsbeskrivning', 'Privacy notice')}</summary>
          <p>${b('Keräämme vain tiedot, joita seura tarvitsee kokeilukertaa varten: huoltajan nimen ja yhteystiedot sekä lapsen etunimen ja syntymävuoden. Tiedot välitetään valitsemallesi seuralle, eikä niitä myydä eteenpäin. Tallennamme myös, mistä kanavasta tulit sivulle (esim. flyerin QR-koodi), jotta voimme mitata markkinoinnin toimivuutta. Lasten kuvia julkaistaan vain huoltajan kirjallisella luvalla. Voit pyytää tietojesi poistamista osoitteesta perhe@example.fi.',
                 'Vi samlar bara in de uppgifter föreningen behöver för provträningen: vårdnadshavarens namn och kontaktuppgifter samt barnets förnamn och födelseår. Uppgifterna skickas till den förening du valt och säljs aldrig vidare. Vi sparar också från vilken kanal du kom till sidan (t.ex. QR-koden på flyern) för att kunna mäta hur marknadsföringen fungerar. Bilder på barn publiceras bara med vårdnadshavarens skriftliga samtycke. Du kan begära att dina uppgifter raderas via perhe@example.fi.',
                 'We only collect the details the club needs for the taster session: the parent’s or guardian’s name and contact details, and the child’s first name and year of birth. The details are passed on to the club you chose and are never sold. We also record which channel brought you to the site (e.g. the QR code on a flyer) so we can measure how well our marketing works. Photos of children are published only with a parent’s or guardian’s written consent. You can ask for your details to be deleted at perhe@example.fi.')}</p>
        </details>
        <p class="small" style="margin:0;opacity:.75">© 2026 ${b('Suomen Käsipalloliitto', 'Finlands Handbollförbund', 'Finnish Handball Federation')}</p>
      </div>
    </div>`;

  const sticky = `
    <a class="sticky-cta" href="find-group.html#results">
      <span aria-hidden="true">🤾</span>${b('Varaa ilmainen kokeilu', 'Boka en gratis provträning', 'Book a free taster')}
    </a>`;

  const trackingDialog = `
    <dialog id="tracking-dialog" aria-labelledby="tracking-title">
      <div class="dialog-head">
        <h2 id="tracking-title">${b('Kanavaseuranta (mockup)', 'Kanalspårning (mockup)', 'Channel tracking (mockup)')}</h2>
        <button type="button" class="dialog-close" data-close aria-label="Close">×</button>
      </div>
      <div class="dialog-body">
        <p class="small" style="margin:0">${b('Jokainen käynti ja ilmoittautuminen merkitään kanavalla, joka toi perheen sivulle. Tässä mockupissa tiedot tallentuvat vain tähän selaimeen.',
                                              'Varje besök och anmälan märks med kanalen som förde familjen till sidan. I den här mockupen sparas uppgifterna bara i den här webbläsaren.',
                                              'Every visit and sign-up is tagged with the channel that brought the family to the site. In this mockup, the data is stored only in this browser.')}</p>
        <div><strong>${b('Nykyinen kanava', 'Nuvarande kanal', 'Current channel')}:</strong> <code id="current-channel"></code></div>
        <div>
          <div class="field"><span class="label">${b('Simuloi saapumista kanavasta', 'Simulera ankomst från kanal', 'Simulate arriving from a channel')}</span></div>
          <div class="sim-links" id="sim-links"></div>
        </div>
        <div style="overflow-x:auto"><table class="track-table" id="track-table"></table></div>
        <button type="button" class="btn btn--white btn--sm" id="reset-tracking">${b('Tyhjennä seurantadata', 'Rensa spårningsdata', 'Clear tracking data')}</button>
      </div>
    </dialog>`;

  function mount(id, html) { const el = document.getElementById(id); if (el) el.innerHTML = html; }
  mount('mockup-bar', mockupBar);
  const headerEl = document.getElementById('site-header');
  if (headerEl) { headerEl.className = 'site-header'; headerEl.innerHTML = header; }
  const footerEl = document.getElementById('site-footer');
  if (footerEl) { footerEl.className = 'site-footer'; footerEl.innerHTML = footer; }
  document.body.insertAdjacentHTML('beforeend', sticky + trackingDialog + '<div class="toast" id="toast" role="status" aria-live="polite"></div>');

  /* Menu */
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.getElementById('main-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }

  /* Language buttons */
  document.querySelectorAll('.lang-switch button').forEach(btn => {
    btn.addEventListener('click', () => { applyLang(btn.dataset.lang); track('lang_switch', { to: btn.dataset.lang }); });
  });

  /* Toast */
  let toastTimer;
  function toast(fi, sv, en) {
    const el = document.getElementById('toast');
    el.innerHTML = b(fi, sv, en);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  /* Copy buttons (delegated) */
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (err) { /* ignore */ }
      ta.remove(); return ok;
    }
  }
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-copy]');
    if (!btn) return;
    await copyText(btn.dataset.copy);
    toast('Kopioitu!', 'Kopierat!', 'Copied!');
    if (btn.dataset.track) track(btn.dataset.track, { code: btn.dataset.copy });
  });

  /* Dialog close buttons + backdrop click */
  document.addEventListener('click', (e) => {
    if (e.target.matches('[data-close]')) e.target.closest('dialog').close();
    if (e.target.tagName === 'DIALOG') e.target.close();
  });

  /* ---------- Tracking panel ---------- */
  const SIM = [
    ['qr-flyer', 'print', 'QR flyer'],
    ['school-newsletter', 'wilma', 'Wilma / school'],
    ['facebook-parents', 'social', 'FB parent group'],
    ['instagram', 'social', 'Instagram'],
    ['tiktok', 'social', 'TikTok']
  ];
  function renderChannelLabel() {
    const el = document.getElementById('channel-label');
    if (el) el.textContent = channel().source;
  }
  function renderTracking() {
    const ch = channel();
    document.getElementById('current-channel').textContent =
      `utm_source=${ch.source}` + (ch.medium ? ` · utm_medium=${ch.medium}` : '') + (ch.campaign ? ` · utm_campaign=${ch.campaign}` : '');
    document.getElementById('sim-links').innerHTML = SIM.map(([s, m, label]) => {
      const u = new URL(location.href);
      u.search = ''; u.hash = '';
      u.searchParams.set('utm_source', s); u.searchParams.set('utm_medium', m); u.searchParams.set('utm_campaign', 'pilot');
      return `<a class="btn btn--white btn--sm" href="${u.pathname.split('/').pop() || 'index.html'}${u.search}">${label}</a>`;
    }).join('');
    const log = store.get('hub_events', []);
    const rows = {};
    log.forEach(ev => {
      const r = rows[ev.channel] || (rows[ev.channel] = { views: 0, searches: 0, signups: 0, codes: 0 });
      if (ev.type === 'page_view') r.views++;
      if (ev.type === 'group_search') r.searches++;
      if (ev.type === 'signup') r.signups++;
      if (ev.type === 'code_copy') r.codes++;
    });
    const head = `<tr><th>${b('Kanava', 'Kanal', 'Channel')}</th><th class="num">${b('Sivukäynnit', 'Sidvisningar', 'Page views')}</th><th class="num">${b('Haut', 'Sökningar', 'Searches')}</th><th class="num">${b('Ilmoittautumiset', 'Anmälningar', 'Sign-ups')}</th><th class="num">${b('Koodit', 'Koder', 'Codes')}</th></tr>`;
    const body = Object.keys(rows).sort().map(k => {
      const r = rows[k];
      return `<tr><td>${k}</td><td class="num">${r.views}</td><td class="num">${r.searches}</td><td class="num">${r.signups}</td><td class="num">${r.codes}</td></tr>`;
    }).join('') || `<tr><td colspan="5">${b('Ei dataa vielä', 'Inga data ännu', 'No data yet')}</td></tr>`;
    document.getElementById('track-table').innerHTML = head + body;
  }
  document.getElementById('open-tracking')?.addEventListener('click', () => {
    renderTracking();
    document.getElementById('tracking-dialog').showModal();
  });
  document.getElementById('reset-tracking')?.addEventListener('click', () => {
    store.remove('hub_events'); store.remove('hub_channel');
    renderTracking(); renderChannelLabel();
  });

  /* ---------- Image placeholders ----------
     <div class="ph" data-src="Image/name.jpg"> is swapped for the real image once that file exists. */
  function upgradePlaceholders(scope) {
    (scope || document).querySelectorAll('.ph[data-src]').forEach(ph => {
      const img = new Image();
      img.onload = () => {
        if (ph.classList.contains('ph--video')) {
          // Video clips keep their play button: the image becomes the thumbnail behind it
          ph.style.backgroundImage = `url("${img.src}")`;
          ph.classList.add('ph--filled');
          return;
        }
        img.alt = ph.getAttribute('aria-label') || '';
        img.className = ph.classList.contains('ph--logo') ? 'ph-img ph-img--logo' : 'ph-img';
        img.style.aspectRatio = getComputedStyle(ph).aspectRatio;
        ph.replaceWith(img);
      };
      img.src = ph.dataset.src;
    });
  }

  /* Placeholder markup helper for JS-rendered content */
  function ph(label, opts) {
    opts = opts || {};
    const cls = ['ph'].concat(opts.cls || []).join(' ');
    const kind = opts.kind || 'Image';
    const src = opts.file ? ` data-src="Image/${opts.file}"` : '';
    return `<div class="${cls}" role="img" aria-label="${label}"${src}><span><b>${kind} placeholder</b>${label}${opts.file ? `<code>Image/${opts.file}</code>` : ''}</span></div>`;
  }

  /* ---------- Date helpers ---------- */
  const LOCALES = { fi: 'fi-FI', sv: 'sv-FI', en: 'en-GB' };
  const fmt = (date, l, o) => new Intl.DateTimeFormat(LOCALES[l] || 'fi-FI', o).format(date);
  const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

  /* ---------- Public API ---------- */
  window.Hub = { LANGS, b, bo, store, track, channel, toast, ph, fmt, parseDate, upgradePlaceholders, onLang: fn => langListeners.push(fn), get lang() { return lang; }, copyText };

  applyLang(lang);
  renderChannelLabel();
  track('page_view');
  document.addEventListener('DOMContentLoaded', () => upgradePlaceholders());
})();
