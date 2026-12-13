const supabaseUrl = 'https://bsmkzeptgjgqgxirenax.supabase.co';
const publishableKey = 'sb_publishable_RCCqipe1Z0eRfeS--M7d4g_YQhfcbWs';
const pageSize = 30;
const categories = {
  supplements: {label: 'supplement', key: 'sort_order', columns: 'sort_order,name,timing,icon,color,category,blurb,timing_notes,caution,source,goals,reason'},
  newsletter_subscribers: {label: 'subscriber', key: 'email', columns: 'email,first_name,last_name,subscribed_at'}
};
const goalOptions = [['energy','More energy'], ['muscles','Build muscle'], ['sleep','Better sleep'], ['immune','Immune support']];
const login = document.querySelector('#admin-login');
const loginStatus = document.querySelector('#login-status');
const workspace = document.querySelector('#admin-workspace');
const records = document.querySelector('#admin-records');
const status = document.querySelector('#admin-status');
const editor = document.querySelector('#admin-editor');
const recordForm = document.querySelector('#admin-record-form');
const editorTitle = document.querySelector('#editor-title');
const fields = document.querySelector('#editor-fields');
const editorStatus = document.querySelector('#editor-status');
const add = document.querySelector('#admin-add');
const previous = document.querySelector('#admin-previous');
const next = document.querySelector('#admin-next');
const switches = document.querySelectorAll('[data-collection]');
let sessionToken = '';
let collection = 'supplements';
let offset = 0;
let busy = false;
let edited;

async function request(path, {method = 'GET', data, token = sessionToken, representation = false} = {}) {
  const headers = {apikey: publishableKey};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (data !== undefined) headers['Content-Type'] = 'application/json';
  if (representation) headers.Prefer = 'return=representation';
  const response = await fetch(supabaseUrl + path, {
    method, headers, body: data === undefined ? undefined : JSON.stringify(data),
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) {
    const error = new Error('Request failed');
    error.status = response.status;
    throw error;
  }
  if (response.status === 204) return null;
  return response.json();
}

function showSignIn(message = '') {
  sessionToken = '';
  workspace.hidden = true;
  records.replaceChildren();
  fields.replaceChildren();
  edited = undefined;
  if (editor.open) editor.close();
  login.hidden = false;
  loginStatus.textContent = message;
}

login.querySelector('button').disabled = false;
login.addEventListener('submit', async event => {
  event.preventDefault();
  const button = login.querySelector('button');
  if (button.disabled) return;
  button.disabled = true;
  loginStatus.textContent = 'Signing in…';
  const {email, password} = Object.fromEntries(new FormData(login));
  try {
    const session = await request('/auth/v1/token?grant_type=password', {
      method: 'POST', data: {email, password}, token: ''
    });
    const authorized = await request('/rest/v1/rpc/is_wellnest_admin', {
      method: 'POST', data: {}, token: session.access_token
    });
    if (authorized !== true) {
      showSignIn('This account does not have Wellnest admin access.');
      return;
    }
    sessionToken = session.access_token;
    login.hidden = true;
    workspace.hidden = false;
    document.querySelector('#admin-title').focus();
    switchCollection('supplements');
  } catch {
    showSignIn('Could not sign in. Check your email and password and try again.');
  } finally {
    login.elements.password.value = '';
    button.disabled = false;
  }
});

document.querySelector('#admin-sign-out').addEventListener('click', () => {
  if (busy) return;
  const token = sessionToken;
  showSignIn('Signed out.');
  login.elements.email.focus();
  request('/auth/v1/logout?scope=local', {method: 'POST', token}).catch(() => {});
});

function operationError(error, message, target = status) {
  if (error.status === 401 || error.status === 403) {
    showSignIn('Please sign in again to continue.');
    login.elements.email.focus();
  } else {
    target.textContent = message;
  }
}

function setBusy(value) {
  busy = value;
  workspace.setAttribute('aria-busy', String(value));
  add.disabled = value;
  switches.forEach(button => { button.disabled = value; });
  records.querySelectorAll('button').forEach(button => { button.disabled = value; });
}

function recordPath(row) {
  const key = categories[collection].key;
  const query = new URLSearchParams({[key]: `eq.${row[key]}`});
  return `/rest/v1/${collection}?${query}`;
}

function renderRecords(rows) {
  records.replaceChildren();
  for (const row of rows) {
    const item = document.createElement('li');
    const info = document.createElement('div');
    const title = document.createElement('h3');
    const caption = document.createElement('p');
    const actions = document.createElement('div');
    const label = collection === 'supplements' ? row.name : row.email;
    title.textContent = label;
    caption.textContent = collection === 'supplements'
      ? `${row.category} · ${row.timing} · Order ${row.sort_order}`
      : [row.first_name, row.last_name].filter(Boolean).join(' ');
    info.append(title, caption);
    actions.className = 'admin-row-actions';
    for (const [name, handler] of [['Edit', () => openEditor(row)], ['Delete', () => deleteRecord(row, label)]]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = name === 'Delete' ? 'text-button admin-delete' : 'text-button';
      button.textContent = name;
      button.setAttribute('aria-label', `${name} ${label}`);
      button.addEventListener('click', handler);
      actions.append(button);
    }
    item.append(info, actions);
    records.append(item);
  }
}

async function loadRecords(message = '') {
  if (busy || !sessionToken) return;
  setBusy(true);
  status.textContent = 'Loading records…';
  let hasMore = false;
  try {
    const kind = categories[collection];
    let rows;
    do {
      rows = await request(`/rest/v1/${collection}?select=${kind.columns}&order=${kind.key}.asc&limit=${pageSize + 1}&offset=${offset}`);
      if (rows.length || offset === 0) break;
      offset = Math.max(0, offset - pageSize);
    } while (true);
    hasMore = rows.length > pageSize;
    renderRecords(rows.slice(0, pageSize));
    status.textContent = message || (rows.length
      ? `Showing ${offset + 1}–${offset + Math.min(rows.length, pageSize)}`
      : 'No records yet.');
  } catch (error) {
    records.replaceChildren();
    operationError(error, 'Could not load the records. Select the record type again to retry.');
  } finally {
    setBusy(false);
    previous.disabled = offset === 0;
    next.disabled = !hasMore;
  }
}

function switchCollection(name) {
  if (busy) return;
  collection = name;
  offset = 0;
  records.replaceChildren();
  switches.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.collection === name)));
  add.textContent = `Add ${categories[name].label}`;
  loadRecords();
}

switches.forEach(button => button.addEventListener('click', () => switchCollection(button.dataset.collection)));
previous.addEventListener('click', () => { if (!busy) { offset -= pageSize; loadRecords(); } });
next.addEventListener('click', () => { if (!busy) { offset += pageSize; loadRecords(); } });
add.addEventListener('click', () => openEditor());

function addField(name, labelText, {type = 'text', options, required = true, maxLength, value = ''} = {}) {
  const label = document.createElement('label');
  const field = document.createElement(options ? 'select' : type === 'textarea' ? 'textarea' : 'input');
  if (field.tagName === 'INPUT') field.type = type;
  if (type === 'number') { field.min = '1'; field.max = '2147483647'; }
  if (maxLength) field.maxLength = maxLength;
  if (type === 'text' && required) field.pattern = '.*\\S.*';
  for (const option of options ?? []) field.add(new Option(option, option));
  field.name = name;
  field.required = required;
  field.value = value;
  label.append(labelText, field);
  fields.append(label);
}

function openEditor(row) {
  if (busy) return;
  edited = row;
  editorTitle.textContent = `${row ? 'Edit' : 'Add'} ${categories[collection].label}`;
  fields.replaceChildren();
  editorStatus.textContent = '';
  if (collection === 'newsletter_subscribers') {
    const requireNames = !row || Boolean(row.first_name || row.last_name);
    addField('first_name', 'First name', {required: requireNames, maxLength: 80, value: row?.first_name ?? ''});
    addField('last_name', 'Last name', {required: requireNames, maxLength: 80, value: row?.last_name ?? ''});
    addField('email', 'Email', {type: 'email', maxLength: 254, value: row?.email});
  } else {
    addField('name', 'Name', {value: row?.name});
    addField('sort_order', 'Display order (unique number)', {type: 'number', value: row?.sort_order});
    addField('timing', 'Timing', {options: ['Flexible','Morning','Evening'], value: row?.timing ?? 'Flexible'});
    addField('category', 'Category', {value: row?.category});
    addField('icon', 'Icon', {options: ['sprout','sun','moon','sparkles','shield','drop','bolt','clock','dumbbell'], value: row?.icon ?? 'sprout'});
    addField('color', 'Icon background', {options: ['green','peach','blue','lilac','pink'], value: row?.color ?? 'green'});
    addField('blurb', 'Summary', {type: 'textarea', value: row?.blurb});
    addField('timing_notes', 'Timing notes', {type: 'textarea', value: row?.timing_notes});
    addField('caution', 'Cautions', {type: 'textarea', value: row?.caution});
    addField('source', 'Source URL (HTTPS)', {type: 'url', value: row?.source});
    const goals = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = 'Quiz goals';
    goals.append(legend);
    for (const [value, title] of goalOptions) {
      const label = document.createElement('label');
      label.className = 'admin-goal-option';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.name = 'goals';
      checkbox.value = value;
      checkbox.checked = row?.goals.includes(value) ?? false;
      label.append(checkbox, title);
      goals.append(label);
    }
    fields.append(goals);
    addField('reason', 'Why it matches these goals', {type: 'textarea', required: false, value: row?.reason});
  }
  editor.showModal();
  editorTitle.focus();
}

function formPayload() {
  const data = new FormData(recordForm);
  const payload = Object.fromEntries(Array.from(data, ([key, value]) => [key, value.trim()]));
  if (collection === 'newsletter_subscribers') {
    if (Boolean(payload.first_name) !== Boolean(payload.last_name)) throw Error('Enter both names or leave both blank.');
    payload.email = payload.email.toLowerCase();
    payload.first_name ||= null;
    payload.last_name ||= null;
  } else {
    if (new URL(payload.source).protocol !== 'https:') throw Error('Enter a source URL beginning with https://.');
    payload.sort_order = Number(payload.sort_order);
    payload.goals = data.getAll('goals');
    if (payload.goals.length && !payload.reason) throw Error('Explain why this supplement matches the selected goals.');
  }
  return payload;
}

document.querySelector('#editor-cancel').addEventListener('click', () => { if (!busy) editor.close(); });
editor.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
recordForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  let data;
  try { data = formPayload(); }
  catch (error) { editorStatus.textContent = error.message; return; }
  const button = recordForm.querySelector('[type="submit"]');
  setBusy(true);
  button.disabled = true;
  editorStatus.textContent = 'Saving…';
  let saved = false;
  try {
    const rows = await request(edited ? recordPath(edited) : `/rest/v1/${collection}`, {
      method: edited ? 'PATCH' : 'POST', data, representation: true
    });
    if (rows.length !== 1) throw Error('Record did not change');
    saved = true;
    editor.close();
    add.focus();
  } catch (error) {
    operationError(error, error.status === 409
      ? 'A record already uses that email, supplement name, or display order.'
      : 'Could not save this record. Check the details and try again.', editorStatus);
  } finally {
    button.disabled = false;
    setBusy(false);
    previous.disabled = offset === 0;
  }
  if (saved) loadRecords('Record saved.');
});

async function deleteRecord(row, label) {
  if (busy || !confirm(`Delete ${label}? This cannot be undone.`)) return;
  setBusy(true);
  status.textContent = 'Deleting…';
  let deleted = false;
  try {
    const rows = await request(recordPath(row), {method: 'DELETE', representation: true});
    if (rows.length !== 1) throw Error('Record did not change');
    deleted = true;
    add.focus();
  } catch (error) {
    operationError(error, 'Could not delete this record. Try again.');
  } finally {
    setBusy(false);
    previous.disabled = offset === 0;
  }
  if (deleted) loadRecords('Record deleted.');
}
