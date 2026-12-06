/* Page-specific behaviour. Each page sets <body data-page="...">. */
(function () {
  'use strict';
  const { b, bo, track, channel, toast, ph, fmt, parseDate, upgradePlaceholders } = window.Hub;
  const D = window.HUB_DATA;
  const page = document.body.dataset.page;

  const DAYS = {
    fi: ['sunnuntai', 'maanantai', 'tiistai', 'keskiviikko', 'torstai', 'perjantai', 'lauantai'],
    sv: ['söndag', 'måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag'],
    en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const EVENT_TYPES = {
    taster: { fi: 'Kokeilupäivä', sv: 'Provträningsdag', en: 'Taster day' },
    festival: { fi: 'Lasten festivaali', sv: 'Barnfestival', en: 'Kids’ festival' },
    junior: { fi: 'Junioriottelut', sv: 'Juniormatcher', en: 'Junior games' },
    national: { fi: 'Maajoukkue', sv: 'Landslaget', en: 'National team' }
  };

  /* ---------- Calendar (.ics) ---------- */
  function downloadIcs({ title, date, time, location, uid }) {
    const ymd = d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const m = (time || '').match(/(\d{1,2})\.(\d{2})(?:\s*–\s*(\d{1,2})\.(\d{2}))?/);
    let dtStart, dtEnd;
    if (m) {
      const hhmm = (h, mm) => `T${String(h).padStart(2, '0')}${mm}00`;
      dtStart = `DTSTART;TZID=Europe/Helsinki:${ymd(date)}${hhmm(m[1], m[2])}`;
      dtEnd = m[3] ? `DTEND;TZID=Europe/Helsinki:${ymd(date)}${hhmm(m[3], m[4])}`
                   : `DTEND;TZID=Europe/Helsinki:${ymd(date)}${hhmm(Number(m[1]) + 2, m[2])}`;
    } else {
      dtStart = `DTSTART;VALUE=DATE:${ymd(date)}`;
      dtEnd = '';
    }
    const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kasipalloperhe//Mockup//FI', 'BEGIN:VEVENT',
      `UID:${uid}@kasipalloperhe.example`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
      dtStart, dtEnd, `SUMMARY:${title}`, `LOCATION:${location}`, 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar' }));
    a.download = `${uid}.ics`;
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- Event card ---------- */
  function eventCard(ev, opts) {
    opts = opts || {};
    const d = parseDate(ev.date);
    const month = b(fmt(d, 'fi', { month: 'short' }).replace('.', ''), fmt(d, 'sv', { month: 'short' }).replace('.', ''), fmt(d, 'en', { month: 'short' }).replace('.', ''));
    const wd = b(fmt(d, 'fi', { weekday: 'short' }), fmt(d, 'sv', { weekday: 'short' }), fmt(d, 'en', { weekday: 'short' }));
    const tag = `<span class="badge type--${ev.type}">${bo(EVENT_TYPES[ev.type])}</span>`;
    const free = ev.free ? `<span class="badge badge--free">${b('Ilmainen', 'Gratis', 'Free')}</span>` : `<span class="badge">${b('Liput', 'Biljetter', 'Tickets')}</span>`;
    const actions = opts.compact ? '' : `
      <div class="event-actions">
        <button type="button" class="btn btn--white btn--sm" data-ics="${ev.id}">📅 ${b('Lisää kalenteriin', 'Lägg till i kalendern', 'Add to calendar')}</button>
        ${ev.type === 'taster' ? `<a class="btn btn--sm" href="find-group.html#results">${b('Löydä oma ryhmä', 'Hitta din grupp', 'Find your group')}</a>` : ''}
      </div>`;
    return `
      <article class="card event-card" data-type="${ev.type}">
        <div class="event-date" aria-hidden="true"><span class="m">${month}</span><span class="d">${d.getDate()}</span><span class="w">${wd}</span></div>
        <div class="event-body">
          <div class="event-tags">${tag}${free}</div>
          <h3>${bo(ev.title)}</h3>
          <div class="event-meta">
            <span class="visually-hidden">${b(fmt(d, 'fi', { dateStyle: 'full' }), fmt(d, 'sv', { dateStyle: 'full' }), fmt(d, 'en', { dateStyle: 'full' }))}, </span>
            🕑 ${ev.time} · 📍 ${bo(ev.place)}
          </div>
          ${opts.compact ? '' : `<p>${bo(ev.desc)}</p>`}
          ${actions}
        </div>
      </article>`;
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-ics]');
    if (!btn) return;
    const ev = D.events.find(x => x.id === btn.dataset.ics);
    const l = window.Hub.lang;
    downloadIcs({ title: ev.title[l], date: parseDate(ev.date), time: ev.time, location: ev.place[l], uid: ev.id });
    track('calendar_add', { event: ev.id });
  });

  const upcoming = () => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return D.events.filter(ev => parseDate(ev.date) >= today).sort((a, b2) => a.date.localeCompare(b2.date));
  };

  /* ============================================================
     HOME
     ============================================================ */
  if (page === 'home') {
    const list = document.getElementById('next-events');
    if (list) list.innerHTML = upcoming().slice(0, 3).map(ev => eventCard(ev, { compact: true })).join('');

    /* Crayon line that joins the step numbers: runs from the first number to the last */
    const steps = document.querySelector('.steps');
    const line = steps && steps.querySelector('.crayon--steps');
    if (line) {
      const fit = () => {
        const cards = steps.querySelectorAll('.step');
        const first = cards[0], last = cards[cards.length - 1];
        line.style.top = (first.offsetTop + 44) + 'px';
        const h = Math.max(0, last.offsetTop - first.offsetTop);
        line.style.height = h + 'px';
        // Spiral coil drawn to the real height, so the loops stay round
        const loops = Math.max(2, Math.round(h / 44)), n = loops * 32, pts = [];
        for (let i = 0; i <= n; i++) {
          const t = i / 32 * 2 * Math.PI;
          const x = 28 + 16 * Math.sin(t);
          const y = 4 + (h - 8) * (i / n) - 13 * Math.cos(t) + 13;
          pts.push(x.toFixed(1) + ' ' + Math.min(h, y).toFixed(1));
        }
        line.setAttribute('viewBox', '0 0 56 ' + Math.max(1, h));
        line.querySelectorAll('path').forEach(p => p.setAttribute('d', 'M' + pts.join(' L')));
      };
      fit();
      if ('ResizeObserver' in window) new ResizeObserver(fit).observe(steps);
      else window.addEventListener('resize', fit);
    }
  }

  /* Postcode search form (home) – goes to Find a group with the query */
  const quick = document.getElementById('quick-search');
  if (quick) {
    quick.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(quick);
      const q = new URLSearchParams();
      if (fd.get('postcode')) q.set('postcode', fd.get('postcode').trim());
      if (fd.get('age')) q.set('age', fd.get('age'));
      track('group_search', { from: 'home', postcode: fd.get('postcode') || '', age: fd.get('age') || '' });
      location.href = `find-group.html?${q.toString()}#results`;
    });
  }

  /* ============================================================
     FIND A GROUP
     ============================================================ */
  if (page === 'groups') {
    const form = document.getElementById('finder-form');
    const listEl = document.getElementById('group-list');
    const mapEl = document.getElementById('group-map');
    const countEl = document.getElementById('result-count');
    const params = new URLSearchParams(location.search);
    form.postcode.value = params.get('postcode') || '';
    form.age.value = params.get('age') || '';
    form.glang.value = params.get('glang') || '';

    const toRad = x => x * Math.PI / 180;
    const km = (a, b2) => {
      const dLat = toRad(b2[0] - a[0]), dLng = toRad(b2[1] - a[1]);
      const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b2[0])) * Math.sin(dLng / 2) ** 2;
      return 6371 * 2 * Math.asin(Math.sqrt(h));
    };
    const areaFor = pc => {
      if (!/^\d{2}/.test(pc)) return null;
      const key = pc.slice(0, 2);
      if (D.postcodeAreas[key]) return D.postcodeAreas[key];
      // nearest known prefix
      const keys = Object.keys(D.postcodeAreas).map(Number);
      const n = Number(key);
      const best = keys.reduce((p, c) => Math.abs(c - n) < Math.abs(p - n) ? c : p, keys[0]);
      return D.postcodeAreas[String(best).padStart(2, '0')];
    };

    /* Interactive map: OpenStreetMap tiles through Leaflet (no API key) */
    let map = null, markerLayer = null;
    if (window.L && mapEl) {
      map = L.map(mapEl, { scrollWheelZoom: false }).setView([61.2, 23.6], 6);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(map);
      markerLayer = L.layerGroup().addTo(map);
    } else if (mapEl) {
      mapEl.innerHTML = `<p class="map-fallback">${b('Karttaa ei voitu ladata.', 'Kartan kunde inte laddas.', 'The map could not be loaded.')}</p>`;
    }
    const pinIcon = cls => L.divIcon({ className: 'pin-icon', html: `<span class="pin ${cls}"></span>`, iconSize: [0, 0] });

    function highlightGroup(id, marker) {
      document.querySelectorAll('.pin.is-active, .group-card.is-active').forEach(el => el.classList.remove('is-active'));
      const pin = marker && marker.getElement() && marker.getElement().querySelector('.pin');
      if (pin) pin.classList.add('is-active');
      const card = document.getElementById('group-' + id);
      if (card) {
        card.classList.add('is-active');
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    const langBadge = l => l === 'fi'
      ? `<span class="badge badge--fi">${b('Suomeksi', 'På finska', 'In Finnish')}</span>`
      : `<span class="badge badge--sv">${b('Ruotsiksi', 'På svenska', 'In Swedish')}</span>`;

    function spotsBadge(n) {
      if (n === 0) return `<span class="badge badge--full">${b('Täynnä – jonoon voi liittyä', 'Fullt – du kan ställa dig i kö', 'Full – join the waiting list')}</span>`;
      if (n <= 3) return `<span class="badge badge--hot">🔥 ${b(`Vain ${n} paikkaa jäljellä`, `Bara ${n} platser kvar`, `Only ${n} spots left`)}</span>`;
      return `<span class="badge">${b(`${n} paikkaa vapaana`, `${n} lediga platser`, `${n} spots available`)}</span>`;
    }

    let current = [];
    function render() {
      const pc = form.postcode.value.trim();
      const age = Number(form.age.value) || null;
      const gl = form.glang.value;
      const origin = areaFor(pc);
      current = D.groups
        .filter(g => !age || (age >= g.ageMin && age <= g.ageMax))
        .filter(g => !gl || g.langs.includes(gl))
        .map(g => Object.assign({}, g, { dist: origin ? km(origin, [g.lat, g.lng]) : null }))
        .sort((a, c) => origin ? a.dist - c.dist : a.club.localeCompare(c.club));

      countEl.innerHTML = current.length
        ? b(`${current.length} ryhmää${origin ? ' lähimmästä alkaen' : ''}`, `${current.length} grupper${origin ? ', närmaste först' : ''}`, `${current.length} groups${origin ? ', nearest first' : ''}`)
        : '';

      listEl.innerHTML = current.length ? current.map((g, i) => {
        const full = g.spots === 0;
        return `
        <article class="card group-card" id="group-${g.id}">
          ${ph(esc(g.place.en), { cls: ['ph--wide', 'group-photo'], file: 'ruskeasuo.jpeg' })}
          <div class="group-top">
            <div>
              <h3>${esc(g.club)}</h3>
              <div class="where">📍 ${bo(g.place)}, ${bo(g.city)}${g.dist != null ? ` · ~${Math.max(1, Math.round(g.dist))} km` : ''}</div>
            </div>
          </div>
          <div class="group-badges">${g.langs.map(langBadge).join('')}${spotsBadge(g.spots)}</div>
          <dl class="group-facts">
            <div><dt>${b('Milloin', 'När', 'When')}</dt><dd>${b(cap(DAYS.fi[g.day]), cap(DAYS.sv[g.day]), DAYS.en[g.day])} ${g.start}–${g.end}</dd></div>
            <div><dt>${b('Ikä', 'Ålder', 'Age')}</dt><dd>${b(`${g.ageMin}–${g.ageMax} v.`, `${g.ageMin}–${g.ageMax} år`, `${g.ageMin}–${g.ageMax} yrs`)}</dd></div>
            <div><dt>${b('Hinta', 'Pris', 'Price')}</dt><dd>${b(`Kokeilu 0 €, sitten ${g.price} €/kk`, `Provträning 0 €, sedan ${g.price} €/mån`, `Taster 0 €, then ${g.price} €/month`)}</dd></div>
            <div><dt>${b('Kieli', 'Språk', 'Language')}</dt><dd>${g.langs.map(l => l === 'fi' ? b('suomi', 'finska', 'Finnish') : b('ruotsi', 'svenska', 'Swedish')).join(' + ')}</dd></div>
          </dl>
          <button type="button" class="btn ${full ? 'btn--white' : ''} btn--block" data-book="${g.id}">
            ${full ? b('Liity jonoon', 'Ställ dig i kö', 'Join the waiting list') : b('Varaa ilmainen kokeilu', 'Boka en gratis provträning', 'Book a free taster')}
          </button>
        </article>`;
      }).join('') : `
        <div class="card empty">
          <h3>${b('Ei ryhmiä näillä valinnoilla', 'Inga grupper med de här valen', 'No groups match these choices')}</h3>
          <p>${b('Kokeile toista ikää tai kieltä – tai jätä yhteystietosi, niin kerromme, kun lähellesi avataan ryhmä.',
                 'Prova en annan ålder eller ett annat språk – eller lämna dina kontaktuppgifter så hör vi av oss när en grupp öppnar nära dig.',
                 'Try a different age or language – or leave your contact details and we’ll let you know when a group opens near you.')}</p>
          <a class="btn btn--sun" href="mailto:perhe@example.fi">${b('Ilmoita minulle', 'Meddela mig', 'Notify me')}</a>
        </div>`;

      upgradePlaceholders(listEl);

      if (map) {
        markerLayer.clearLayers();
        const pts = [];
        current.forEach(g => {
          const m = L.marker([g.lat, g.lng], { icon: pinIcon(g.spots === 0 ? 'pin--full' : ''), title: g.club, alt: g.club })
            .bindPopup(`<strong>${esc(g.club)}</strong><br>${bo(g.place)}, ${bo(g.city)}`)
            .on('click', () => highlightGroup(g.id, m));
          markerLayer.addLayer(m);
          pts.push([g.lat, g.lng]);
        });
        if (origin) {
          L.marker(origin, { icon: pinIcon('pin--you'), title: ({ fi: 'Postinumerosi', sv: 'Ditt postnummer', en: 'Your postcode' })[window.Hub.lang] || 'Your postcode', keyboard: false, interactive: false }).addTo(markerLayer);
          pts.push(origin);
        }
        if (pts.length) map.fitBounds(pts, { padding: [36, 36], maxZoom: 11 });
      }
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = new URLSearchParams();
      ['postcode', 'age', 'glang'].forEach(k => { if (form[k].value) q.set(k, form[k].value.trim()); });
      history.replaceState(null, '', `${location.pathname}${q.toString() ? '?' + q : ''}#results`);
      track('group_search', { from: 'finder', postcode: form.postcode.value, age: form.age.value, glang: form.glang.value });
      render();
      document.getElementById('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    form.age.addEventListener('change', render);
    form.glang.addEventListener('change', render);

    listEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-book]');
      if (btn) openBooking(D.groups.find(g => g.id === btn.dataset.book));
    });

    render();

    /* ---------- Booking (steps 2 and 3 of the sign-up flow) ---------- */
    const dlg = document.getElementById('booking-dialog');

    function nextDates(weekday, n) {
      const out = []; const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 1);
      while (out.length < n) { if (d.getDay() === weekday) out.push(new Date(d)); d.setDate(d.getDate() + 1); }
      return out;
    }
    const progress = step => `
      <ol class="progress" aria-label="Progress">
        <li class="done">${b('Ryhmä', 'Grupp', 'Group')}</li>
        <li class="${step === 2 ? 'now' : 'done'}">${b('Tiedot', 'Uppgifter', 'Details')}</li>
        <li class="${step === 3 ? 'done' : ''}">${b('Valmis', 'Klart', 'Done')}</li>
      </ol>`;

    function openBooking(g) {
      const waitlist = g.spots === 0;
      const dates = nextDates(g.day, 3);
      const years = []; for (let y = 2021; y >= 2013; y--) years.push(y);
      const ch = channel();
      track('booking_open', { group: g.id });

      dlg.innerHTML = `
        <div class="dialog-head">
          <h2 id="booking-title">${waitlist ? b('Liity jonoon', 'Ställ dig i kö', 'Join the waiting list') : b('Varaa ilmainen kokeilu', 'Boka en gratis provträning', 'Book a free taster')}</h2>
          <button type="button" class="dialog-close" data-close aria-label="Close">×</button>
        </div>
        <form class="dialog-body" id="booking-form" novalidate>
          ${progress(2)}
          <div class="booking-summary">
            <strong>${esc(g.club)}</strong>
            ${b(cap(DAYS.fi[g.day]), cap(DAYS.sv[g.day]), DAYS.en[g.day])} ${g.start}–${g.end} · ${bo(g.place)}, ${bo(g.city)}
          </div>
          <div class="form-grid">
            ${waitlist ? '' : `
            <div class="field">
              <label for="bk-date">${b('Kokeilupäivä', 'Dag för provträning', 'Taster date')}</label>
              <select id="bk-date" name="date" required>
                ${dates.map(d => `<option value="${d.toISOString().slice(0, 10)}" data-text-fi="${cap(fmt(d, 'fi', { weekday: 'long', day: 'numeric', month: 'numeric' }))}" data-text-sv="${cap(fmt(d, 'sv', { weekday: 'long', day: 'numeric', month: 'numeric' }))}" data-text-en="${fmt(d, 'en', { weekday: 'long', day: 'numeric', month: 'long' })}"></option>`).join('')}
              </select>
            </div>`}
            <div class="two">
              <div class="field">
                <label for="bk-child">${b('Lapsen etunimi', 'Barnets förnamn', 'Child’s first name')}</label>
                <input id="bk-child" name="child" required autocomplete="off">
              </div>
              <div class="field">
                <label for="bk-year">${b('Syntymävuosi', 'Födelseår', 'Year of birth')}</label>
                <select id="bk-year" name="year" required>
                  <option value="" data-text-fi="Valitse" data-text-sv="Välj" data-text-en="Choose"></option>
                  ${years.map(y => `<option>${y}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="field">
              <label for="bk-parent">${b('Huoltajan nimi', 'Vårdnadshavarens namn', 'Parent’s or guardian’s name')}</label>
              <input id="bk-parent" name="parent" required autocomplete="name">
            </div>
            <div class="two">
              <div class="field">
                <label for="bk-email">${b('Sähköposti', 'E-post', 'Email')}</label>
                <input id="bk-email" name="email" type="email" required autocomplete="email">
              </div>
              <div class="field">
                <label for="bk-phone">${b('Puhelin', 'Telefon', 'Phone')}</label>
                <input id="bk-phone" name="phone" type="tel" required autocomplete="tel">
              </div>
            </div>
            <div class="field">
              <label for="bk-note">${b('Jotain, mitä ohjaajan on hyvä tietää? (vapaaehtoinen)', 'Något tränaren borde veta? (frivilligt)', 'Anything the coach should know? (optional)')}</label>
              <textarea id="bk-note" name="note" data-ph-fi="Esim. allergiat, ujous, kaveri tulee mukaan" data-ph-sv="T.ex. allergier, blyghet, en kompis kommer med" data-ph-en="E.g. allergies, shyness, a friend is coming too"></textarea>
            </div>
            <label class="check"><input type="checkbox" name="consent" required>
              <span>${b('Hyväksyn, että tiedot välitetään seuralle. <a href="#privacy" data-close>Tietosuojaseloste</a>', 'Jag godkänner att uppgifterna skickas till föreningen. <a href="#privacy" data-close>Dataskyddsbeskrivning</a>', 'I agree that my details are passed on to the club. <a href="#privacy" data-close>Privacy notice</a>')}</span></label>
            <label class="check"><input type="checkbox" name="keepInTouch" checked>
              <span>${b('Kertokaa minulle tapahtumista ja seuraavista kokeilupäivistä', 'Berätta för mig om evenemang och nästa provträningsdagar', 'Tell me about events and upcoming taster days')}</span></label>
            <input type="hidden" name="utm_source" value="${esc(ch.source)}">
            <input type="hidden" name="utm_campaign" value="${esc(ch.campaign)}">
            <p class="error small" id="bk-error" role="alert" style="color:var(--coral);font-weight:800;margin:0"></p>
            <button class="btn btn--block" type="submit">${waitlist ? b('Liity jonoon', 'Ställ dig i kö', 'Join the waiting list') : b('Varaa kokeilu', 'Boka provträningen', 'Book the taster')}</button>
            <p class="tag-note">${b('Mockup: ilmoittautuminen merkitään kanavalla', 'Mockup: anmälan märks med kanalen', 'Mockup: the sign-up is tagged with the channel')} <code>${esc(ch.source)}</code></p>
          </div>
        </form>`;
      refreshLangAttrs(dlg);
      dlg.showModal();
      dlg.querySelector('#bk-child').focus();

      dlg.querySelector('#booking-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const f = e.target;
        const err = dlg.querySelector('#bk-error');
        if (!f.checkValidity()) {
          err.innerHTML = b('Täytä kaikki pakolliset kentät ja hyväksy tietojen välitys.', 'Fyll i alla obligatoriska fält och godkänn att uppgifterna skickas.', 'Please fill in all required fields and agree to your details being passed on.');
          f.querySelector(':invalid').focus();
          return;
        }
        const data = Object.fromEntries(new FormData(f));
        track('signup', { group: g.id, club: g.club, waitlist, keepInTouch: !!data.keepInTouch });
        showSuccess(g, data, waitlist);
      });
    }

    function showSuccess(g, data, waitlist) {
      const d = data.date ? new Date(data.date + 'T00:00:00') : null;
      dlg.innerHTML = `
        <div class="dialog-head">
          <h2>${waitlist ? b('Olet jonossa!', 'Du står i kö!', 'You’re on the waiting list!') : b('Kokeilu varattu!', 'Provträningen är bokad!', 'Taster booked!')}</h2>
          <button type="button" class="dialog-close" data-close aria-label="Close">×</button>
        </div>
        <div class="dialog-body">
          ${progress(3)}
          <div class="success-icon" aria-hidden="true">🎉</div>
          <p style="margin:0;font-size:1.1rem"><strong>${esc(data.child)}</strong> ${waitlist
            ? b(`on nyt jonossa ryhmään ${esc(g.club)}. Seura ottaa yhteyttä, kun paikka vapautuu.`, `står nu i kö till ${esc(g.club)}. Föreningen hör av sig när en plats blir ledig.`, `is now on the waiting list for ${esc(g.club)}. The club will contact you when a spot opens up.`)
            : b(`on tervetullut kokeilemaan käsipalloa!`, `är välkommen att prova handboll!`, `is welcome to try handball!`)}</p>
          ${d ? `<div class="booking-summary">
            <strong>${esc(g.club)}</strong>
            ${b(cap(fmt(d, 'fi', { weekday: 'long', day: 'numeric', month: 'long' })), cap(fmt(d, 'sv', { weekday: 'long', day: 'numeric', month: 'long' })), fmt(d, 'en', { weekday: 'long', day: 'numeric', month: 'long' }))} · ${g.start}–${g.end}<br>
            📍 ${bo(g.place)}, ${bo(g.city)}
          </div>
          <div>
            <strong>${b('Ota mukaan', 'Ta med', 'Bring along')}</strong>
            <ul class="bring">
              <li>${b('Sisäkengät (puhtaat lenkkarit käyvät)', 'Inneskor (rena gymnastikskor duger)', 'Indoor shoes (clean trainers are fine)')}</li>
              <li>${b('Mukavat urheiluvaatteet', 'Bekväma träningskläder', 'Comfortable sportswear')}</li>
              <li>${b('Vesipullo', 'Vattenflaska', 'Water bottle')}</li>
            </ul>
          </div>` : ''}
          <p class="small muted" style="margin:0">${b(`Lähetimme vahvistuksen osoitteeseen ${esc(data.email)}. Seura ottaa yhteyttä ennen kokeilua.`, `Vi skickade en bekräftelse till ${esc(data.email)}. Föreningen kontaktar dig före provträningen.`, `We sent a confirmation to ${esc(data.email)}. The club will contact you before the taster.`)}</p>
          ${d ? `<button type="button" class="btn btn--sun btn--block" id="bk-ics">📅 ${b('Lisää kalenteriin', 'Lägg till i kalendern', 'Add to calendar')}</button>` : ''}
          <a class="btn btn--white btn--block" id="bk-share" href="#">${b('Vinkkaa kaverille WhatsAppissa', 'Tipsa en kompis på WhatsApp', 'Tell a friend on WhatsApp')}</a>
          <button type="button" class="btn btn--ghost btn--block" data-close>${b('Sulje', 'Stäng', 'Close')}</button>
        </div>`;
      const l = window.Hub.lang;
      const shareUrl = `${location.origin}${location.pathname.replace(/[^/]*$/, '')}index.html?utm_source=whatsapp-share`;
      const shareText = l === 'en'
        ? `We’re going to try handball! Come along – the first time is free: ${shareUrl}`
        : l === 'sv'
        ? `Vi ska prova handboll! Kom med – första gången är gratis: ${location.origin}${location.pathname.replace(/[^/]*$/, '')}index.html?utm_source=whatsapp-share`
        : `Me mennään kokeilemaan käsipalloa! Tule mukaan – eka kerta on ilmainen: ${location.origin}${location.pathname.replace(/[^/]*$/, '')}index.html?utm_source=whatsapp-share`;
      dlg.querySelector('#bk-share').href = 'https://wa.me/?text=' + encodeURIComponent(shareText);
      dlg.querySelector('#bk-share').target = '_blank';
      const icsBtn = dlg.querySelector('#bk-ics');
      if (icsBtn) icsBtn.addEventListener('click', () => downloadIcs({
        title: ({ fi: 'Käsipallokokeilu – ', sv: 'Provträning i handboll – ', en: 'Handball taster – ' }[l]) + g.club,
        date: d, time: `${g.start}–${g.end}`, location: `${g.place[l]}, ${g.city[l]}`, uid: `taster-${g.id}`
      }));
    }
  }

  /* Re-apply language attributes inside freshly rendered content */
  function refreshLangAttrs(scope) {
    const L = { fi: 'Fi', sv: 'Sv', en: 'En' }[window.Hub.lang] || 'Fi';
    scope.querySelectorAll('[data-ph-fi]').forEach(el => { el.placeholder = el.dataset['ph' + L]; });
    scope.querySelectorAll('[data-text-fi]').forEach(el => { el.textContent = el.dataset['text' + L]; });
  }
  window.Hub.onLang(() => document.querySelectorAll('dialog[open]').forEach(refreshLangAttrs));

  /* ============================================================
     EVENTS
     ============================================================ */
  if (page === 'events') {
    const list = document.getElementById('event-list');
    const chips = document.querySelectorAll('.chip[data-filter]');
    const items = upcoming();
    const render = (type) => {
      const shown = items.filter(ev => type === 'all' || ev.type === type);
      list.innerHTML = shown.map(ev => eventCard(ev)).join('') ||
        `<div class="card empty"><p>${b('Ei tulevia tapahtumia tässä luokassa juuri nyt.', 'Inga kommande evenemang i den här kategorin just nu.', 'No upcoming events in this category right now.')}</p></div>`;
    };
    chips.forEach(chip => chip.addEventListener('click', () => {
      chips.forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
      render(chip.dataset.filter);
    }));
    render('all');
  }

  /* ============================================================
     BENEFITS & PARTNERS
     ============================================================ */
  if (page === 'benefits') {
    document.getElementById('deals').innerHTML = D.discounts.map(dl => `
      <article class="card deal">
        <div class="deal-top">
          ${ph('Sponsor logo', { file: dl.logo, cls: ['ph--logo'], kind: 'Logo' })}
          <h3>${bo(dl.partner)}</h3>
        </div>
        <div class="offer">${bo(dl.offer)}</div>
        <p class="small muted" style="margin:0">${bo(dl.note)}</p>
        <div class="code-row">
          <span class="code">${dl.code}</span>
          <button type="button" class="btn btn--sun btn--sm" data-copy="${dl.code}" data-track="code_copy">${b('Kopioi', 'Kopiera', 'Copy')}</button>
        </div>
      </article>`).join('');

    document.getElementById('partners').innerHTML = D.partners.map(p => `
      <article class="card partner">
        ${ph(`Partner logo – ${p.name.fi}`, { file: p.logo, cls: ['ph--logo'], kind: 'Logo' })}
        <h3 style="margin:0;font-size:1.05rem">${bo(p.name)}</h3>
        <p>${bo(p.funds)}</p>
      </article>`).join('');
  }
})();
