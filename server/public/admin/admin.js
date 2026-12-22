'use strict';

(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const view = $('#view');
  const state = { tab: 'dashboard', stores: null, offerFilter: 'live', sharedFilter: 'pending', csvRows: [] };

  // ---------- helpers ----------
  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else if (value === true) node.setAttribute(key, '');
      else node.setAttribute(key, value);
    }
    for (const child of children.flat()) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return node;
  };

  let toastTimer;
  const toast = (message, bad = false) => {
    const box = $('#toast');
    box.textContent = message;
    box.className = bad ? 'toast bad' : 'toast';
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (box.hidden = true), 3200);
  };

  const api = async (path, options = {}) => {
    const response = await fetch(path, {
      method: options.method || 'GET',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        // Marks requests as coming from this page; the server requires it for changes.
        'x-couponify-admin': '1'
      },
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    let data = null;
    try {
      data = await response.json();
    } catch (_) {
      data = null;
    }
    if (response.status === 401 && !path.startsWith('/api/admin/session')) {
      showLock('Your session ended. Enter your passcode again.');
      throw new Error('Signed out');
    }
    if (!response.ok) {
      throw new Error((data && data.error) || `Request failed (${response.status})`);
    }
    return data;
  };

  const todayIso = () => new Date().toISOString();
  const isExpired = (expiresAt) => Boolean(expiresAt) && expiresAt < todayIso();
  const shortDate = (iso) => {
    if (!iso) return 'No end date';
    const date = new Date(iso);
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const loadStores = async () => {
    if (state.stores) return state.stores;
    try {
      const data = await api('/api/stores');
      state.stores = data.stores.map((store) => store.name).sort((a, b) => a.localeCompare(b));
    } catch (_) {
      state.stores = [];
    }
    return state.stores;
  };

  const storeList = async () => {
    const names = await loadStores();
    return el('datalist', { id: 'store-names' }, names.map((name) => el('option', { value: name })));
  };

  // ---------- lock screen ----------
  const showLock = (note) => {
    $('#app').hidden = true;
    $('#lock').hidden = false;
    $('#lock-note').textContent = note || 'Enter your passcode.';
    $('#login-error').textContent = '';
    $('#passcode').value = '';
  };

  const showApp = () => {
    $('#lock').hidden = true;
    $('#app').hidden = false;
    go(state.tab);
  };

  $('#login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = $('#login-form button');
    button.disabled = true;
    $('#login-error').textContent = '';
    try {
      await api('/api/admin/session', { method: 'POST', body: { passcode: $('#passcode').value } });
      $('#passcode').value = '';
      showApp();
    } catch (error) {
      $('#login-error').textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });

  $('#logout').addEventListener('click', async () => {
    try {
      await api('/api/admin/session', { method: 'DELETE' });
    } catch (_) {
      /* already signed out */
    }
    showLock('Locked.');
  });

  // ---------- navigation ----------
  const titles = { dashboard: 'Dashboard', shared: 'Shared coupons', offers: 'Offers', reported: 'Reported deals', add: 'Add offers' };
  const screens = {};

  const go = async (tab) => {
    state.tab = tab;
    document.querySelectorAll('.tabs button').forEach((button) => button.classList.toggle('active', button.dataset.tab === tab));
    $('#screen-title').textContent = titles[tab];
    view.replaceChildren(el('p', { class: 'muted' }, 'Loading…'));
    try {
      await screens[tab]();
    } catch (error) {
      if (error.message !== 'Signed out') {
        view.replaceChildren(el('p', { class: 'error' }, error.message));
      }
    }
    window.scrollTo(0, 0);
  };

  document.querySelectorAll('.tabs button').forEach((button) => button.addEventListener('click', () => go(button.dataset.tab)));

  const setBadge = (id, count) => {
    const badge = $(id);
    badge.textContent = String(count);
    badge.hidden = !count;
  };

  // ---------- dashboard ----------
  screens.dashboard = async () => {
    const [overview, stats] = await Promise.all([api('/api/admin/overview'), api('/api/admin/stats').catch(() => null)]);
    setBadge('#badge-shared', overview.pendingSubmissions);
    setBadge('#badge-reported', overview.reported);

    const tile = (num, label, tab) =>
      tab
        ? el('button', { class: 'stat', onclick: () => go(tab) }, el('span', { class: 'num' }, num), el('span', { class: 'lbl' }, label))
        : el('div', { class: 'stat' }, el('span', { class: 'num' }, num), el('span', { class: 'lbl' }, label));

    const parts = [
      el(
        'div',
        { class: 'stats' },
        tile(overview.liveOffers, 'Live offers', 'offers'),
        tile(overview.stores, 'Stores with offers'),
        tile(overview.pendingSubmissions, 'Shared coupons to review', 'shared'),
        tile(overview.reported, 'Reported by shoppers', 'reported'),
        tile(overview.expiringSoon, 'Ending in 14 days', 'offers'),
        tile(overview.removed, 'Removed offers')
      )
    ];

    if (stats && stats.topStores && stats.topStores.length) {
      parts.push(
        el('h2', {}, 'Stores with the most offers'),
        el('ul', { class: 'list-plain' }, stats.topStores.slice(0, 8).map((row) => el('li', {}, el('span', {}, row.store || row.storeId), el('span', { class: 'muted' }, row.count ?? row.total ?? ''))))
      );
    }
    parts.push(el('p', { class: 'muted' }, 'Expired offers drop out of the app on their own. Nothing here is shown to shoppers.'));
    view.replaceChildren(...parts);
  };

  // ---------- offer editor ----------
  const offerFields = (values = {}) => {
    const field = (name, label, attrs = {}) =>
      el('div', {}, el('label', { for: `f-${name}` }, label), el('input', { id: `f-${name}`, name, value: values[name] ?? '', ...attrs }));
    return el(
      'div',
      {},
      field('store', 'Store', { list: 'store-names', required: true, autocomplete: 'off' }),
      field('title', 'Offer title (what shoppers see)', { required: true, maxlength: 140, placeholder: '20% off your first order' }),
      el(
        'div',
        { class: 'row2' },
        field('code', 'Code (leave empty if none)', { maxlength: 64, autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false' }),
        field('discount', 'Short label', { maxlength: 40, placeholder: '20% off' })
      ),
      field('url', 'Official store link (https://)', { type: 'url', required: true, placeholder: 'https://' }),
      el('div', { class: 'row2' }, field('expires', 'Ends on', { type: 'date' }), field('category', 'Category', { maxlength: 40 })),
      el('div', {}, el('label', { for: 'f-details' }, 'Details and fine print'), el('textarea', { id: 'f-details', name: 'details', maxlength: 600 }, values.details ?? '')),
      el(
        'div',
        { class: 'checks' },
        el('label', {}, el('input', { type: 'checkbox', name: 'online', checked: values.online !== false }), 'Online'),
        el('label', {}, el('input', { type: 'checkbox', name: 'in_store', checked: Boolean(values.in_store) }), 'In store')
      )
    );
  };

  const readOffer = (form) => {
    const data = new FormData(form);
    return {
      store: String(data.get('store') || '').trim(),
      title: String(data.get('title') || '').trim(),
      code: String(data.get('code') || '').trim(),
      discount: String(data.get('discount') || '').trim(),
      url: String(data.get('url') || '').trim(),
      expires: String(data.get('expires') || '').trim(),
      category: String(data.get('category') || '').trim(),
      details: String(data.get('details') || '').trim(),
      online: form.querySelector('[name=online]').checked ? 'yes' : 'no',
      in_store: form.querySelector('[name=in_store]').checked ? 'yes' : 'no'
    };
  };

  const openSheet = (title, body) => {
    const close = () => backdrop.remove();
    const backdrop = el(
      'div',
      { class: 'sheet-backdrop', onclick: (event) => event.target === backdrop && close() },
      el('div', { class: 'sheet', role: 'dialog', 'aria-label': title }, el('div', { class: 'sheet-head' }, el('h1', {}, title), el('button', { class: 'ghost small', onclick: close }, 'Close')), body)
    );
    document.body.append(backdrop);
    return close;
  };

  const editOffer = async (id, after) => {
    const offer = await api(`/api/admin/coupons/${encodeURIComponent(id)}`);
    const form = el('form', {}, await storeList(), offerFields(offer));
    const status = el('p', { class: 'error', role: 'alert' });
    const save = el('button', { type: 'submit', class: 'primary' }, 'Save changes');
    form.append(status, el('div', { class: 'form-actions' }, save));
    const close = openSheet('Edit offer', form);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      save.disabled = true;
      status.textContent = '';
      try {
        await api(`/api/admin/coupons/${encodeURIComponent(id)}`, { method: 'PUT', body: readOffer(form) });
        close();
        toast('Offer saved');
        after && after();
      } catch (error) {
        status.textContent = error.message;
      } finally {
        save.disabled = false;
      }
    });
  };

  const setStatus = async (id, action, after) => {
    try {
      await api(`/api/admin/coupons/${encodeURIComponent(id)}/${action}`, { method: 'POST' });
      toast(action === 'remove' ? 'Removed from the app' : 'Back in the app');
      after && after();
    } catch (error) {
      toast(error.message, true);
    }
  };

  const offerCard = (item, after) => {
    const expired = isExpired(item.expiresAt);
    const removed = item.status === 'removed';
    return el(
      'div',
      { class: 'card' },
      el('div', { class: 'store' }, item.store),
      el('div', { class: 'title' }, item.title),
      el(
        'div',
        { class: 'meta' },
        item.code ? el('span', { class: 'code' }, item.code) : el('span', {}, 'No code needed'),
        el('span', {}, !item.expiresAt ? 'No end date' : (expired ? 'Ended ' : 'Ends ') + shortDate(item.expiresAt)),
        removed && el('span', { class: 'pill warn' }, 'Removed'),
        item.status === 'reported' && el('span', { class: 'pill warn' }, 'Hidden: reported'),
        expired && el('span', { class: 'pill' }, 'Expired'),
        item.reportCount ? el('span', {}, `${item.reportCount} report${item.reportCount === 1 ? '' : 's'}`) : null,
        item.verifiedCount ? el('span', {}, `${item.verifiedCount} said it worked`) : null
      ),
      el(
        'div',
        { class: 'actions' },
        el('button', { class: 'small', onclick: () => editOffer(item.id, after) }, 'Edit'),
        removed || item.status === 'reported'
          ? el('button', { class: 'small', onclick: () => setStatus(item.id, 'restore', after) }, 'Put back')
          : el('button', { class: 'small danger', onclick: () => setStatus(item.id, 'remove', after) }, 'Remove')
      )
    );
  };

  // ---------- offers ----------
  screens.offers = async () => {
    const live = state.offerFilter;
    const data = await api(live === 'removed' ? '/api/admin/coupons?status=removed' : '/api/admin/coupons');
    let items = data.items;
    if (live === 'live') items = items.filter((item) => item.status !== 'reported' && !isExpired(item.expiresAt));
    if (live === 'ending') {
      const soon = new Date(Date.now() + 14 * 864e5).toISOString();
      items = items.filter((item) => item.expiresAt && !isExpired(item.expiresAt) && item.expiresAt <= soon);
    }
    if (live === 'expired') items = items.filter((item) => isExpired(item.expiresAt));
    items.sort((a, b) => a.store.localeCompare(b.store) || a.title.localeCompare(b.title));

    const listBox = el('div');
    const search = el('input', { type: 'search', placeholder: 'Search store, code or offer', 'aria-label': 'Search offers' });
    const render = () => {
      const needle = search.value.trim().toLowerCase();
      const shown = needle ? items.filter((item) => `${item.store} ${item.code} ${item.title}`.toLowerCase().includes(needle)) : items;
      listBox.replaceChildren(
        el('p', { class: 'muted' }, `${shown.length} offer${shown.length === 1 ? '' : 's'}`),
        ...(shown.length ? shown.map((item) => offerCard(item, () => go('offers'))) : [el('div', { class: 'empty' }, 'Nothing here.')])
      );
    };
    search.addEventListener('input', render);

    const chip = (key, label) =>
      el('button', { class: state.offerFilter === key ? 'on' : '', onclick: () => ((state.offerFilter = key), go('offers')) }, label);

    view.replaceChildren(
      el('div', { class: 'chips' }, chip('live', 'Live'), chip('ending', 'Ending soon'), chip('expired', 'Expired'), chip('removed', 'Removed')),
      el('div', { class: 'toolbar' }, search),
      listBox
    );
    render();
  };

  // ---------- reported ----------
  screens.reported = async () => {
    const data = await api('/api/admin/coupons?status=reported');
    setBadge('#badge-reported', data.items.length);
    view.replaceChildren(
      el('p', { class: 'muted' }, 'Offers hidden after three shoppers said they did not work. Check the store’s site, then edit, put back, or remove.'),
      ...(data.items.length ? data.items.map((item) => offerCard(item, () => go('reported'))) : [el('div', { class: 'empty' }, 'No reported deals. All good.')])
    );
  };

  // ---------- shared coupons ----------
  const reviewSubmission = async (item) => {
    const form = el(
      'form',
      {},
      await storeList(),
      el('p', { class: 'muted' }, 'Check the offer on the store’s own site first. Fix anything that is off, then publish it to the app.'),
      offerFields({
        store: item.store && item.storeId !== 'unknown' ? item.store : item.store || '',
        title: item.description || '',
        code: item.code || '',
        url: item.link && item.link.startsWith('https://') ? item.link : '',
        expires: item.expiresAtISO ? item.expiresAtISO.slice(0, 10) : ''
      })
    );
    const status = el('p', { class: 'error', role: 'alert' });
    const publish = el('button', { type: 'submit', class: 'primary' }, 'Publish to app');
    form.append(status, el('div', { class: 'form-actions' }, publish));
    const close = openSheet('Review shared coupon', form);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      publish.disabled = true;
      status.textContent = '';
      try {
        await api(`/api/admin/submissions/${encodeURIComponent(item.id)}/publish`, { method: 'POST', body: readOffer(form) });
        close();
        toast('Published to the app');
        go('shared');
      } catch (error) {
        status.textContent = error.message;
      } finally {
        publish.disabled = false;
      }
    });
  };

  const rejectSubmission = async (item) => {
    try {
      await api(`/api/admin/submissions/${encodeURIComponent(item.id)}/reject`, { method: 'POST', body: { reviewNote: 'Rejected in admin portal' } });
      toast('Turned down');
      go('shared');
    } catch (error) {
      toast(error.message, true);
    }
  };

  screens.shared = async () => {
    const filter = state.sharedFilter;
    const data = await api(`/api/admin/submissions?status=${filter}`);
    const items = data.items || data.submissions || [];
    if (filter === 'pending') setBadge('#badge-shared', items.length);
    const chip = (key, label) =>
      el('button', { class: state.sharedFilter === key ? 'on' : '', onclick: () => ((state.sharedFilter = key), go('shared')) }, label);

    const card = (item) =>
      el(
        'div',
        { class: 'card' },
        el('div', { class: 'store' }, item.store || 'Store not given'),
        el('div', { class: 'title' }, item.description || '(no description)'),
        el(
          'div',
          { class: 'meta' },
          item.code ? el('span', { class: 'code' }, item.code) : el('span', {}, 'No code'),
          el('span', {}, 'Shared ' + shortDate(item.postedAtISO)),
          item.expiresAtISO && el('span', {}, 'Ends ' + shortDate(item.expiresAtISO)),
          item.reviewNote && el('span', {}, item.reviewNote)
        ),
        item.link && el('p', { class: 'link-line' }, el('a', { href: item.link, target: '_blank', rel: 'noopener noreferrer' }, item.link)),
        filter === 'pending' &&
          el(
            'div',
            { class: 'actions' },
            el('button', { class: 'small primary', onclick: () => reviewSubmission(item) }, 'Review & publish'),
            el('button', { class: 'small danger', onclick: () => rejectSubmission(item) }, 'Turn down')
          )
      );

    view.replaceChildren(
      el('div', { class: 'chips' }, chip('pending', 'To review'), chip('approved', 'Published'), chip('rejected', 'Turned down')),
      ...(items.length ? items.map(card) : [el('div', { class: 'empty' }, filter === 'pending' ? 'No shared coupons waiting.' : 'Nothing here yet.')])
    );
  };

  // ---------- add ----------
  const parseCsv = (text) => {
    const rows = [];
    let row = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i += 1;
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else cell += ch;
    }
    if (cell !== '' || row.length) {
      row.push(cell);
      rows.push(row);
    }
    const filled = rows.filter((r) => r.some((value) => value.trim() !== ''));
    if (!filled.length) return [];
    const header = filled[0].map((name) => name.trim().toLowerCase().replace(/\s+/g, '_'));
    return filled.slice(1).map((values) => Object.fromEntries(header.map((name, index) => [name, (values[index] || '').trim()])));
  };

  const checkRow = (row) => {
    if (!row.store) return 'store missing';
    if (!row.title || row.title.length < 3) return 'title missing';
    if (!/^https:\/\//i.test(row.url || '')) return 'url must start with https://';
    if (row.expires && !/^\d{4}-\d{2}-\d{2}$/.test(row.expires)) return 'expires must look like 2027-01-31';
    if (row.expires && row.expires < new Date().toISOString().slice(0, 10)) return 'already expired';
    if (/\s/.test(row.code || '')) return 'code has a space';
    return '';
  };

  const addSingle = async () => {
    const form = el('form', {}, await storeList(), offerFields({ online: true }));
    const status = el('p', { class: 'error', role: 'alert' });
    const save = el('button', { type: 'submit', class: 'primary' }, 'Add to app');
    form.append(status, el('div', { class: 'form-actions' }, save));
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      save.disabled = true;
      status.textContent = '';
      try {
        const saved = await api('/api/admin/coupons', { method: 'POST', body: readOffer(form) });
        toast(saved.knownStore ? 'Added to the app' : 'Added. New store name, so check the spelling.');
        form.reset();
      } catch (error) {
        status.textContent = error.message;
      } finally {
        save.disabled = false;
      }
    });
    return form;
  };

  const addCsv = () => {
    const box = el('div');
    const file = el('input', { type: 'file', accept: '.csv,text/csv', 'aria-label': 'CSV file' });
    const result = el('div');
    file.addEventListener('change', async () => {
      result.replaceChildren();
      const chosen = file.files && file.files[0];
      if (!chosen) return;
      const rows = parseCsv(await chosen.text());
      state.csvRows = rows;
      if (!rows.length) {
        result.replaceChildren(el('p', { class: 'error' }, 'That file has no rows.'));
        return;
      }
      const problems = rows.map(checkRow);
      const good = rows.filter((_, index) => !problems[index]);
      const table = el(
        'table',
        { class: 'preview-table' },
        el(
          'tbody',
          {},
          rows.slice(0, 200).map((row, index) =>
            el(
              'tr',
              {},
              el('td', {}, el('strong', {}, row.store || '?'), el('br'), row.title || ''),
              el('td', {}, row.code ? el('span', { class: 'code' }, row.code) : '—'),
              el('td', { class: problems[index] ? 'bad' : '' }, problems[index] || (row.expires || 'no end date'))
            )
          )
        )
      );
      const go = el('button', { class: 'primary', disabled: !good.length }, `Add ${good.length} offer${good.length === 1 ? '' : 's'} to app`);
      go.addEventListener('click', async () => {
        go.disabled = true;
        try {
          const outcome = await api('/api/admin/coupons/import', { method: 'POST', body: { coupons: good.slice(0, 1000) } });
          result.replaceChildren(
            el('p', {}, `Added or updated ${outcome.imported} offer${outcome.imported === 1 ? '' : 's'}.`),
            ...(outcome.errors || []).map((issue) => el('p', { class: 'error' }, `Row ${issue.row}: ${issue.error}`))
          );
          toast('Import finished');
          file.value = '';
        } catch (error) {
          toast(error.message, true);
          go.disabled = false;
        }
      });
      result.replaceChildren(
        el('p', { class: 'muted' }, `${rows.length} rows read, ${good.length} ready${rows.length - good.length ? `, ${rows.length - good.length} need fixing (skipped)` : ''}.`),
        table,
        el('div', { class: 'form-actions' }, go)
      );
    });
    box.append(
      el('p', { class: 'muted' }, 'Columns: store, code, title, discount, details, url, expires, category, online, in_store. The same layout as the weekly coupon check file.'),
      file,
      result
    );
    return box;
  };

  screens.add = async () => {
    const mode = state.addMode || 'single';
    const seg = (key, label) => el('button', { class: mode === key ? 'on' : '', onclick: () => ((state.addMode = key), go('add')) }, label);
    view.replaceChildren(el('div', { class: 'segment' }, seg('single', 'One offer'), seg('csv', 'Upload a file')), mode === 'single' ? await addSingle() : addCsv());
  };

  // ---------- start ----------
  (async () => {
    try {
      const session = await api('/api/admin/session');
      if (!session.configured) {
        showLock('The passcode has not been set up yet. Add ADMIN_PASSWORD in Render, then reload.');
        $('#login-form').hidden = true;
        return;
      }
      if (session.signedIn) showApp();
      else showLock();
    } catch (_) {
      showLock('Can’t reach the server. Check your connection and reload.');
    }
  })();
})();
