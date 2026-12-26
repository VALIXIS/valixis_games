// Pure modal-stack manager and DOM tactical UI widget helpers for Dead Signal.
// Zero browser popups (replaces alert/confirm/prompt) and zero raw HTML dropdowns.

export function createModalStack() {
  const stack = [];
  return {
    push(entry) {
      if (!entry || !entry.id) return;
      const idx = stack.findIndex((x) => x.id === entry.id);
      if (idx >= 0) stack.splice(idx, 1);
      stack.push(entry);
    },
    pop(id) {
      if (id) {
        const idx = stack.findIndex((x) => x.id === id);
        if (idx >= 0) {
          const [removed] = stack.splice(idx, 1);
          return removed;
        }
        return null;
      }
      return stack.pop() || null;
    },
    peek() {
      return stack.length ? stack[stack.length - 1] : null;
    },
    size() {
      return stack.length;
    },
    clear() {
      stack.length = 0;
    },
  };
}

let activeConfirmResolver = null;
export function showConfirmDialog({
  title = 'CONFIRM',
  message = '',
  confirmLabel = 'CONFIRM',
  cancelLabel = 'CANCEL',
  danger = false,
} = {}) {
  if (typeof document === 'undefined') return Promise.resolve(false);
  const overlay = document.getElementById('confirmModal');
  if (!overlay) return Promise.resolve(false);

  const titleEl = document.getElementById('confirmTitle');
  const msgEl = document.getElementById('confirmMsg');
  const okBtn = document.getElementById('confirmOkBtn');
  const cancelBtn = document.getElementById('confirmCancelBtn');

  if (titleEl) titleEl.textContent = title;
  if (msgEl) msgEl.textContent = message;
  if (okBtn) {
    okBtn.textContent = confirmLabel;
    okBtn.classList.toggle('danger', !!danger);
  }
  if (cancelBtn) cancelBtn.textContent = cancelLabel;

  overlay.classList.remove('hidden');

  if (activeConfirmResolver) {
    activeConfirmResolver(false);
    activeConfirmResolver = null;
  }

  return new Promise((resolve) => {
    const finish = (accepted) => {
      overlay.classList.add('hidden');
      if (okBtn) okBtn.onclick = null;
      if (cancelBtn) cancelBtn.onclick = null;
      activeConfirmResolver = null;
      resolve(accepted);
    };
    activeConfirmResolver = finish;
    if (okBtn) okBtn.onclick = () => finish(true);
    if (cancelBtn) cancelBtn.onclick = () => finish(false);
  });
}

export function dismissConfirmDialog() {
  if (activeConfirmResolver) {
    activeConfirmResolver(false);
    return true;
  }
  return false;
}

const toastQueue = [];
let toastTimer = null;
export function pushGameToast(title, subtitle = '', { accent = '#9dff4d', durationMs = 2800 } = {}) {
  if (typeof document === 'undefined') return;
  toastQueue.push({ title, subtitle, accent, durationMs });
  if (!toastTimer) drainNextToast();
}

function drainNextToast() {
  const host = document.getElementById('gameToast');
  if (!host || toastQueue.length === 0) {
    toastTimer = null;
    if (host) host.classList.remove('show');
    return;
  }
  const item = toastQueue.shift();
  const titleEl = document.getElementById('gameToastTitle');
  const subEl = document.getElementById('gameToastSub');
  if (titleEl) titleEl.textContent = item.title;
  if (subEl) subEl.textContent = item.subtitle;
  host.style.setProperty('--toast-accent', item.accent);
  host.classList.add('show');
  toastTimer = setTimeout(() => {
    host.classList.remove('show');
    toastTimer = setTimeout(drainNextToast, 260);
  }, item.durationMs);
}

/**
 * Enhances a `<select>` into a custom tactical segmented pill group
 * while keeping the original `<select>` synced (and visually hidden) so
 * existing listeners & settings bindings stay 100% compatible.
 */
export function upgradeSelectToPills(selectEl, { onSelect } = {}) {
  if (!selectEl || selectEl.dataset.upgraded === '1') return null;
  selectEl.dataset.upgraded = '1';
  selectEl.classList.add('native-select-hidden');

  const wrap = document.createElement('div');
  wrap.className = 'seg-pills';
  const buttons = [];

  const sync = () => {
    for (const btn of buttons) {
      btn.classList.toggle('active', btn.dataset.value === selectEl.value);
    }
  };

  for (const opt of Array.from(selectEl.options)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seg-pill';
    btn.dataset.value = opt.value;
    btn.textContent = opt.textContent.replace(/\s*\(.*?\)\s*/g, '').trim();
    btn.addEventListener('click', () => {
      if (selectEl.value === opt.value) return;
      selectEl.value = opt.value;
      selectEl.dispatchEvent(new Event('change', { bubbles: true }));
      sync();
      if (typeof onSelect === 'function') onSelect(opt.value);
    });
    buttons.push(btn);
    wrap.appendChild(btn);
  }

  selectEl.addEventListener('change', sync);
  selectEl._syncPills = sync;
  selectEl.insertAdjacentElement('afterend', wrap);
  sync();
  return { wrap, sync };
}

export function syncSettingsWidgets(rootEl = typeof document !== 'undefined' ? document : null) {
  if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return;
  rootEl.querySelectorAll('select[data-upgraded="1"]').forEach((sel) => {
    if (typeof sel._syncPills === 'function') sel._syncPills();
  });
  rootEl.querySelectorAll('input[type="checkbox"][data-upgraded="1"]').forEach((chk) => {
    const sw = chk.nextElementSibling;
    if (sw && sw.classList && sw.classList.contains('tac-switch')) {
      sw.setAttribute('aria-checked', String(!!chk.checked));
    }
  });
}

/**
 * Enhances a checkbox `<input type="checkbox">` into a sleek animated toggle switch.
 */
export function upgradeCheckboxToToggle(inputEl, { onToggle } = {}) {
  if (!inputEl || inputEl.dataset.upgraded === '1') return null;
  inputEl.dataset.upgraded = '1';
  inputEl.classList.add('native-check-hidden');
  const knob = document.createElement('span');
  knob.className = 'tac-switch';
  knob.setAttribute('role', 'switch');
  knob.setAttribute('aria-checked', String(!!inputEl.checked));
  knob.innerHTML = '<i></i>';
  const syncChecked = () => knob.setAttribute('aria-checked', String(!!inputEl.checked));
  inputEl.insertAdjacentElement('afterend', knob);
  inputEl.addEventListener('change', () => {
    syncChecked();
    if (typeof onToggle === 'function') onToggle(inputEl.checked);
  });
  return knob;
}

/**
 * Safe Base64 UTF-8 encode/decode for offline Save Backup Codes (no backend).
 */
export function encodeSaveBackup(obj) {
  const json = JSON.stringify(obj);
  if (typeof btoa === 'function') {
    return btoa(unescape(encodeURIComponent(json)));
  }
  return Buffer.from(json, 'utf8').toString('base64');
}

export function decodeSaveBackup(code) {
  if (!code || typeof code !== 'string') return null;
  const trimmed = code.trim();
  if (!trimmed) return null;
  try {
    const json = typeof atob === 'function'
      ? decodeURIComponent(escape(atob(trimmed)))
      : Buffer.from(trimmed, 'base64').toString('utf8');
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || parsed.app !== 'dead-signal') return null;
    return parsed;
  } catch (err) {
    return null;
  }
}
