const pageSize = 30;
const categories = {
  supplements: {label: 'supplement', key: 'sort_order'},
  newsletter_subscribers: {label: 'subscriber', key: 'email'}
};
const goalOptions = [['energy','More energy'], ['muscles','Build muscle'], ['sleep','Better sleep'], ['immune','Immune support']];
const records = document.querySelector('#admin-records');
const subscriberTable = document.querySelector('#subscriber-table-region');
const subscriberRows = document.querySelector('#subscriber-rows');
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
const recordSearch = document.querySelector('#admin-search');
const categoryFilter = document.querySelector('#admin-category');
const timingFilter = document.querySelector('#admin-timing');
const clearFilters = document.querySelector('#admin-clear-filters');
let collection = 'supplements';
let offset = 0;
let edited;

const sampleSupplements = bundledSupplements.map(({when, ...row}, index) => ({
  ...row,
  timing_notes: when,
  sort_order: index + 1
}));
const supplementSeedVersion = 2;

function expandDemoSupplements(saved) {
  if (saved.supplementSeedVersion === supplementSeedVersion) return saved.supplements;

  const existingNames = new Set(saved.supplements.map(row => row.name.toLowerCase()));
  const originalNames = new Set(['vitamin d', 'magnesium', 'melatonin']);
  const additions = sampleSupplements.filter(row => {
    const name = row.name.toLowerCase();
    return !existingNames.has(name) && !originalNames.has(name);
  });
  const lastOrder = Math.max(0, ...saved.supplements.map(row => row.sort_order));
  return [...saved.supplements, ...additions.map((row, index) => ({...row, sort_order: lastOrder + index + 1}))];
}

const sampleSubscribers = [
  ['Maya', 'Reed'], ['Daniel', 'Brooks'], ['Sofia', 'Patel'],
  ['Lucas', 'Bennett'], ['Nina', 'Alvarez'], ['Ethan', 'Chen'], ['Amara', 'Wilson']
].map(([first_name, last_name], index) => ({
  first_name,
  last_name,
  email: `olessya+test+${index + 1}@example.test`
}));
const subscriberSeedVersion = 3;
const storageKey = 'wellnest-admin-demo';
function loadDemo() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved?.supplements) && Array.isArray(saved?.newsletter_subscribers)) {
      saved.supplements = expandDemoSupplements(saved);
      saved.supplementSeedVersion = supplementSeedVersion;
      if (saved.subscriberSeedVersion === subscriberSeedVersion) return saved;

      if (saved.subscriberSeedVersion === 2) {
        const renamedSamples = new Map(sampleSubscribers.map((row, index) => [
          row.email, {row, oldLastName: `Test ${index + 1}`}
        ]));
        saved.newsletter_subscribers = saved.newsletter_subscribers.map(row => {
          const sample = renamedSamples.get(row.email);
          return sample && row.first_name === 'Olessya' && row.last_name === sample.oldLastName ? sample.row : row;
        });
        saved.subscriberSeedVersion = subscriberSeedVersion;
        return saved;
      }

      const subscribers = saved.newsletter_subscribers.filter(row =>
        !(row.last_name === 'Example' && (
          (row.first_name === 'Alex' && row.email === 'alex@example.test') ||
          (row.first_name === 'Jordan' && row.email === 'jordan@example.test')
        ))
      );
      const existingEmails = new Set(subscribers.map(row => row.email.toLowerCase()));
      return {
        ...saved,
        subscriberSeedVersion,
        newsletter_subscribers: [...subscribers, ...sampleSubscribers.filter(row => !existingEmails.has(row.email))]
      };
    }
  } catch {
    // This demo can still be opened if storage is unavailable.
  }
  return {supplements: sampleSupplements, newsletter_subscribers: sampleSubscribers, subscriberSeedVersion, supplementSeedVersion};
}
let demo = loadDemo();

function saveDemo(rows) {
  const nextDemo = {...demo, [collection]: rows};
  localStorage.setItem(storageKey, JSON.stringify(nextDemo));
  demo = nextDemo;
}

function recordActions(row, label) {
  const actions = document.createElement('div');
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
  return actions;
}

function renderRecords(rows) {
  const supplements = collection === 'supplements';
  records.hidden = !supplements;
  subscriberTable.hidden = supplements || !rows.length;
  records.replaceChildren();
  subscriberRows.replaceChildren();
  for (const row of rows) {
    if (!supplements) {
      const item = subscriberRows.insertRow();
      for (const value of [row.first_name, row.last_name, row.email]) item.insertCell().textContent = value;
      item.insertCell().append(recordActions(row, row.email));
      continue;
    }
    const item = document.createElement('li');
    const info = document.createElement('div');
    const title = document.createElement('h3');
    const caption = document.createElement('p');
    title.textContent = row.name;
    caption.textContent = `${row.category} · ${row.timing} · Order ${row.sort_order}`;
    info.append(title, caption);
    item.append(info, recordActions(row, row.name));
    records.append(item);
  }
}

function loadRecords(message = '') {
  const supplements = collection === 'supplements';
  const allRows = demo[collection];
  if (supplements) {
    const selected = categoryFilter.value;
    const options = new Map(allRows.map(row => [row.category.toLowerCase(), row.category]));
    if (selected && !options.has(selected)) {
      options.set(selected, categoryFilter.selectedOptions[0].text);
    }
    categoryFilter.replaceChildren(new Option('All categories', ''), ...[...options]
      .sort(([, first], [, second]) => first.localeCompare(second))
      .map(([value, label]) => new Option(label, value)));
    categoryFilter.value = selected;
  }
  const query = recordSearch.value.trim().toLowerCase();
  const terms = query ? query.split(/\s+/) : [];
  const category = supplements ? categoryFilter.value : '';
  const timing = supplements ? timingFilter.value : '';
  const filtered = Boolean(query || category || timing);
  const key = categories[collection].key;
  const rows = allRows.filter(row => {
    const searchable = (supplements ? row.name : [row.first_name, row.last_name, row.email].join(' ')).toLowerCase();
    return terms.every(term => searchable.includes(term))
      && (!category || row.category.toLowerCase() === category)
      && (!timing || row.timing === timing);
  }).sort((a, b) => typeof a[key] === 'number' ? a[key] - b[key] : a[key].localeCompare(b[key]));
  offset = Math.min(offset, Math.max(0, Math.floor((rows.length - 1) / pageSize) * pageSize));
  renderRecords(rows.slice(offset, offset + pageSize));
  clearFilters.disabled = !filtered;
  previous.disabled = offset === 0;
  next.disabled = offset + pageSize >= rows.length;
  const count = rows.length
    ? `Showing ${offset + 1}–${Math.min(rows.length, offset + pageSize)} of ${rows.length}`
    : (filtered ? 'No records match these filters.' : 'No records yet.');
  status.textContent = [message, count].filter(Boolean).join(' ');
}

function resetFilters() {
  recordSearch.value = '';
  categoryFilter.value = '';
  timingFilter.value = '';
}

function switchCollection(name) {
  collection = name;
  offset = 0;
  resetFilters();
  const supplements = name === 'supplements';
  document.querySelector('#admin-search-label').textContent = supplements ? 'Search supplements' : 'Search subscribers';
  recordSearch.placeholder = supplements ? 'Search by supplement name' : 'Search by name or email';
  document.querySelectorAll('[data-supplement-filter]').forEach(filter => { filter.hidden = !supplements; });
  records.replaceChildren();
  switches.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.collection === name)));
  add.textContent = `Add ${categories[name].label}`;
  loadRecords();
}

switches.forEach(button => button.addEventListener('click', () => switchCollection(button.dataset.collection)));
recordSearch.addEventListener('input', refreshFilters);
categoryFilter.addEventListener('change', refreshFilters);
timingFilter.addEventListener('change', refreshFilters);
clearFilters.addEventListener('click', () => {
  resetFilters();
  refreshFilters();
  recordSearch.focus();
});

function refreshFilters() {
  offset = 0;
  loadRecords();
}
previous.addEventListener('click', () => { offset -= pageSize; loadRecords(); });
next.addEventListener('click', () => { offset += pageSize; loadRecords(); });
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
      checkbox.checked = row?.goals?.includes(value) ?? false;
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

document.querySelector('#editor-cancel').addEventListener('click', () => editor.close());

recordForm.addEventListener('submit', event => {
  event.preventDefault();
  let data;
  try { data = formPayload(); }
  catch (error) { editorStatus.textContent = error.message; return; }
  const rows = demo[collection];
  const key = categories[collection].key;
  const others = rows.filter(row => row !== edited);
  if (others.some(row => row[key] === data[key] || (collection === 'supplements' && row.name === data.name))) {
    editorStatus.textContent = 'A record already uses that email, supplement name, or display order.';
    return;
  }
  try {
    saveDemo([...others, data]);
    editor.close();
    add.focus();
    loadRecords('Record saved in this browser.');
  } catch {
    editorStatus.textContent = 'This browser could not save the record.';
  }
});

function deleteRecord(row, label) {
  if (!confirm(`Delete ${label} from this demo?`)) return;
  try {
    saveDemo(demo[collection].filter(item => item !== row));
    loadRecords('Demo record deleted.');
    add.focus();
  } catch {
    status.textContent = 'This browser could not delete the record.';
  }
}

switchCollection(location.hash === '#subscribers' ? 'newsletter_subscribers' : 'supplements');
