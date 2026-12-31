export const SETTINGS_PAGE = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Maxy Print Bridge</title>
<style>
  :root { color-scheme: light; font: 16px system-ui, sans-serif; color: #211935; background: #f7f5fa; --violet: #6528bc; --line: #e5deef; --muted: #645b73; }
  * { box-sizing: border-box; }
  body { margin: 0; }
  main { width: min(100% - 32px, 680px); margin: 0 auto; padding: clamp(24px, 6vw, 56px) 0 36px; }
  header { display: flex; align-items: center; gap: 12px; color: var(--muted); font-weight: 650; }
  .mark { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 13px; background: var(--violet); color: white; }
  h1 { font-size: clamp(1.85rem, 5vw, 2.6rem); letter-spacing: -.045em; line-height: 1.05; margin: 23px 0 20px; }
  h2 { margin: 0; font-size: 1.22rem; letter-spacing: -.025em; overflow-wrap: anywhere; }
  button, select { font: inherit; }
  button { cursor: pointer; }
  button:disabled { cursor: default; opacity: .65; }
  :focus-visible { outline: 3px solid var(--violet); outline-offset: 3px; }
  .card { margin: 0 0 14px; padding: clamp(16px, 4vw, 26px); background: white; border: 1px solid var(--line); border-radius: 20px; box-shadow: 0 3px 12px #35204e08; }
  .card-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 16px; }
  .card-heading { display: flex; align-items: center; flex-wrap: wrap; gap: 0 8px; min-width: 0; }
  .primary { color: var(--violet); font-size: .8125rem; font-weight: 650; }
  .remove, .rename-done, #retry { min-height: 44px; padding: 0 12px; border: 1px solid var(--line); border-radius: 10px; background: white; color: #544069; font-size: .875rem; font-weight: 650; }
  .remove:hover, .rename-done:hover, #retry:hover { background: #f4eefb; }
  .rename { display: inline-flex; align-items: center; gap: 5px; min-height: 44px; padding: 0 8px; border: 0; border-radius: 10px; background: transparent; color: var(--violet); font-size: .875rem; font-weight: 650; }
  .rename:hover { background: #f4eefb; }
  .name-editor { display: grid; align-items: end; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; margin-bottom: 16px; }
  .rename-done { min-height: 48px; }
  .label, legend { font-size: .9rem; font-weight: 650; padding: 0; }
  select, .name-editor input { display: block; width: 100%; min-height: 48px; margin-top: 6px; padding: 8px 12px; color: inherit; background: #fbf9fe; border: 1px solid #c7bad7; border-radius: 10px; font: inherit; font-weight: 400; }
  fieldset { margin: 16px 0 0; min-width: 0; padding: 0; border: 0; }
  .choices { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 7px; }
  .choice { display: inline-flex; align-items: center; gap: 7px; min-height: 44px; padding: 7px 11px; border: 1px solid #d7cce3; border-radius: 10px; font-size: .875rem; cursor: pointer; }
  .choice:has(:checked) { color: #502087; background: #f1e8fe; border-color: #9363cc; }
  input[type=radio] { accent-color: var(--violet); margin: 0; }
  .help, footer { margin: 8px 0 0; font-size: .8325rem; line-height: 1.45; color: var(--muted); }
  .error { color: #a11d42; }
  .card:has(.error:not([hidden])) { border-color: #c75a77; }
  #add { width: 100%; min-height: 130px; display: grid; place-content: center; justify-items: center; gap: 8px; border: 1.5px dashed #9672c4; border-radius: 20px; color: #512087; background: #f1e9fc; font-weight: 750; }
  #add:hover:not(:disabled) { border-color: var(--violet); background: #ebe0fa; }
  #add span { display: grid; place-items: center; width: 48px; height: 48px; background: #e5d5fa; border-radius: 15px; font-size: 2rem; line-height: 1; }
  .actions { display: grid; gap: 8px; margin-top: 16px; }
  #save { min-height: 50px; padding: 10px 20px; border: 0; border-radius: 12px; background: var(--violet); color: white; font-weight: 750; }
  #save:hover:not(:disabled) { background: #512087; }
  #feedback:empty { display: none; }
  #feedback { margin: 3px 0; font-size: .9rem; }
  footer { margin-top: 22px; padding-top: 14px; border-top: 1px solid var(--line); }
  [hidden] { display: none !important; }
</style>
</head>
<body>
<main>
  <header>
    <span class="mark" aria-hidden="true">
      <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6zM17 12h1"/></svg>
    </span>
    Maxy Print Bridge
  </header>
  <h1>Configuración de impresoras</h1>
  <p id="loading" role="status">Cargando configuración…</p>
  <div id="devices-error" hidden>
    <p class="help error" id="devices-message" role="alert"></p>
    <button type="button" id="retry">Volver a intentar</button>
  </div>
  <form id="settings" hidden>
    <div id="printers"></div>
    <button type="button" id="add"><span aria-hidden="true">+</span>Agregar impresora</button>
    <div class="actions">
      <button type="submit" id="save">Guardar cambios</button>
      <p id="feedback" role="status"></p>
    </div>
  </form>
  <footer id="diagnostics" hidden>Puerto WebSocket <strong id="port"></strong></footer>
</main>
<template id="printer-card">
  <section class="card">
    <div class="card-top">
      <div class="card-heading">
        <h2></h2>
        <button class="rename" type="button" aria-expanded="false">
          <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5 4 4M4 20l4.5-1L20 7.5 16.5 4 5 15.5 4 20z"/></svg>
          Editar nombre
        </button>
        <span class="primary" hidden>Principal</span>
      </div>
      <button class="remove" type="button" hidden>Quitar</button>
    </div>
    <div class="name-editor" hidden>
      <label class="label">Nombre personalizado
        <input type="text">
      </label>
      <button class="rename-done" type="button">Listo</button>
    </div>
    <label class="label">Impresora
      <select required>
        <option value="" disabled>Selecciona una impresora</option>
        <option value="default">Predeterminada del sistema</option>
      </select>
    </label>
    <p class="help unavailable" hidden>Esta impresora no aparece en el listado del sistema.</p>
    <fieldset data-setting="printerType">
      <legend>Tipo de impresora</legend>
      <div class="choices">
        <label class="choice"><input type="radio" value="thermal">Térmica (ESC/POS)</label>
        <label class="choice regular"><input type="radio" value="regular">Láser / Inkjet</label>
      </div>
      <p class="help regular-help" hidden>Láser / Inkjet está disponible en Windows.</p>
    </fieldset>
    <fieldset data-setting="lineWidth">
      <legend>Ancho del papel</legend>
      <div class="choices">
        <label class="choice"><input type="radio" value="32">58 mm</label>
        <label class="choice"><input type="radio" value="48">80 mm</label>
        <label class="choice"><input type="radio" value="64">112 mm</label>
      </div>
    </fieldset>
    <fieldset data-setting="autoTicketType">
      <legend>Ticket automático al recibir un pedido</legend>
      <div class="choices">
        <label class="choice"><input type="radio" value="full">Completo</label>
        <label class="choice"><input type="radio" value="kitchen">Cocina</label>
        <label class="choice"><input type="radio" value="both">Ambos</label>
      </div>
    </fieldset>
    <p class="help error" role="alert" hidden></p>
  </section>
</template>
<script>
  const token = __BRIDGE_TOKEN_JSON__;
  const form = document.querySelector('#settings');
  const container = document.querySelector('#printers');
  const template = document.querySelector('#printer-card');
  const add = document.querySelector('#add');
  const save = document.querySelector('#save');
  const feedback = document.querySelector('#feedback');
  const loading = document.querySelector('#loading');
  const devicesError = document.querySelector('#devices-error');
  const devicesMessage = document.querySelector('#devices-message');
  const retry = document.querySelector('#retry');
  let drafts = [];
  let devices = [];
  let regularSupported = false;
  let configLoaded = false;
  let devicesLoaded = false;

  async function request(url, options) {
    const response = await fetch(url, options);
    const data = await response.json();
    if (!response.ok) throw Object.assign(new Error(data.error || 'El bridge no respondió correctamente.'), data);
    return data;
  }

  function announce(message, isError = false) {
    feedback.classList.toggle('error', isError);
    feedback.textContent = message;
  }

  function render() {
    container.replaceChildren(...drafts.map((draft, index) => {
      const card = template.content.firstElementChild.cloneNode(true);
      const title = card.querySelector('h2');
      const defaultTitle = 'Impresora ' + (index + 1);
      const rename = card.querySelector('.rename');
      const editor = card.querySelector('.name-editor');
      const nameInput = editor.querySelector('input');
      let previousName;
      title.id = 'title-' + draft.id;
      editor.id = 'name-' + draft.id;
      rename.setAttribute('aria-controls', editor.id);
      nameInput.placeholder = defaultTitle;
      function updateTitle() {
        title.textContent = draft.displayName || defaultTitle;
        rename.setAttribute('aria-label', 'Editar nombre de ' + title.textContent);
      }
      function closeEditor(cancel = false) {
        if (cancel) draft.displayName = previousName;
        updateTitle();
        editor.hidden = true;
        rename.setAttribute('aria-expanded', 'false');
        rename.focus();
      }
      rename.addEventListener('click', () => {
        if (editor.hidden) {
          previousName = draft.displayName;
          nameInput.value = previousName || '';
          editor.hidden = false;
          rename.setAttribute('aria-expanded', 'true');
          nameInput.select();
        }
        nameInput.focus();
      });
      nameInput.addEventListener('input', () => {
        draft.displayName = nameInput.value.trim() || undefined;
        updateTitle();
        announce('');
      });
      nameInput.addEventListener('keydown', (event) => {
        if (event.isComposing) return;
        if (event.key === 'Enter' || event.key === 'Escape') {
          event.preventDefault();
          closeEditor(event.key === 'Escape');
        }
      });
      editor.querySelector('button').addEventListener('click', () => closeEditor());
      updateTitle();
      card.setAttribute('aria-labelledby', title.id);
      card.querySelector('.primary').hidden = index !== 0;
      const remove = card.querySelector('.remove');
      remove.hidden = drafts.length === 1;
      remove.setAttribute('aria-label', 'Quitar impresora ' + (index + 1));
      remove.addEventListener('click', () => {
        drafts.splice(index, 1);
        announce('');
        render();
        (container.children[index]?.querySelector('select') || add).focus();
      });
      const select = card.querySelector('select');
      const error = card.querySelector('[role=alert]');
      error.id = 'error-' + draft.id;
      select.setAttribute('aria-describedby', error.id);
      const unavailable = card.querySelector('.unavailable');
      const missing = () => devicesLoaded && typeof draft.printerName === 'string' &&
        !devices.some((device) => device.name === draft.printerName);
      devices.forEach((device) => {
        select.add(new Option(device.name, 'queue:' + device.name));
      });
      if (typeof draft.printerName === 'string' && !devices.some((device) => device.name === draft.printerName)) {
        select.add(new Option(draft.printerName, 'queue:' + draft.printerName));
      }
      select.value = draft.printerName === undefined ? '' :
        draft.printerName === null ? 'default' : 'queue:' + draft.printerName;
      unavailable.hidden = !missing();
      function clearError() {
        error.hidden = true;
        select.removeAttribute('aria-invalid');
        announce('');
      }
      select.addEventListener('change', () => {
        draft.printerName = select.value === 'default' ? null : select.value.slice(6);
        unavailable.hidden = !missing();
        clearError();
      });
      const paper = card.querySelector('[data-setting=lineWidth]');
      paper.hidden = draft.printerType !== 'thermal';
      card.querySelector('.regular input').disabled = !regularSupported;
      card.querySelector('.regular-help').hidden = regularSupported;
      card.querySelectorAll('fieldset input').forEach((input) => {
        const field = input.closest('fieldset').dataset.setting;
        input.name = draft.id + '-' + field;
        input.checked = String(draft[field]) === input.value;
        input.addEventListener('change', () => {
          draft[field] = field === 'lineWidth' ? Number(input.value) : input.value;
          paper.hidden = draft.printerType !== 'thermal';
          clearError();
        });
      });
      return card;
    }));
  }

  async function loadDevices() {
    const result = await request('/api/printers');
    devices = result.printers;
    devicesLoaded = true;
  }

  async function load() {
    retry.disabled = true;
    devicesError.hidden = true;
    const [settings, discovery] = await Promise.allSettled([
      configLoaded ? Promise.resolve(null) : request('/api/config'),
      loadDevices(),
    ]);
    loading.hidden = true;
    retry.disabled = false;
    if (settings.status === 'fulfilled' && settings.value) {
      drafts = settings.value.printers;
      regularSupported = settings.value.regularSupported;
      document.querySelector('#port').textContent = settings.value.wsPort;
      document.querySelector('#diagnostics').hidden = false;
      form.hidden = false;
      configLoaded = true;
    }
    if (settings.status === 'rejected' || discovery.status === 'rejected') {
      devicesMessage.textContent = settings.status === 'rejected' ? 'No se pudo cargar la configuración.' :
        'No se pudo obtener la lista de impresoras del sistema.';
      devicesError.hidden = false;
    } else if (devices.length === 0) {
      devicesMessage.textContent = 'No se encontraron impresoras. Conecta una impresora y vuelve a intentar.';
      devicesError.hidden = false;
    }
    if (configLoaded && !save.disabled) render();
  }

  add.addEventListener('click', () => {
    drafts.push({ id: crypto.randomUUID(), printerType: 'thermal', lineWidth: 48, autoTicketType: 'full' });
    announce('');
    render();
    container.lastElementChild.querySelector('select').focus();
  });
  retry.addEventListener('click', load);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    container.querySelectorAll('[aria-invalid]').forEach((field) => field.removeAttribute('aria-invalid'));
    container.querySelectorAll('[role=alert]').forEach((message) => { message.hidden = true; });
    const body = JSON.stringify({ token, printers: drafts });
    const controls = [...form.elements].filter((element) => !element.disabled);
    controls.forEach((element) => { element.disabled = true; });
    announce('Guardando cambios…');
    let invalidSelect;
    try {
      await request('/api/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      if (container.querySelector('.name-editor:not([hidden])')) {
        render();
      }
      announce('Cambios guardados.');
    } catch (error) {
      const card = container.children[error.printerIndex];
      if (card) {
        const message = card.querySelector('[role=alert]');
        message.hidden = false;
        message.textContent = error.message;
        invalidSelect = card.querySelector('select');
        invalidSelect.setAttribute('aria-invalid', 'true');
      }
      announce(card ? 'Revisa la impresora ' + (error.printerIndex + 1) + '.' : error.message, true);
    } finally {
      controls.forEach((element) => { element.disabled = false; });
      if (invalidSelect) invalidSelect.focus();
    }
  });
  void load();
</script>
</body>
</html>`;
