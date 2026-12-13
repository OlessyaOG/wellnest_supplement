const pageSize = 30;
const categories = {
  supplements: {label: 'supplement', key: 'sort_order'},
  newsletter_subscribers: {label: 'subscriber', key: 'email'}
};
const goalOptions = [['energy','More energy'], ['muscles','Build muscle'], ['sleep','Better sleep'], ['immune','Immune support']];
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
let collection = 'supplements';
let offset = 0;
let edited;

const ods = 'https://ods.od.nih.gov/factsheets/';
const sampleSupplements = [
  {name:'Vitamin D', timing:'Morning', icon:'sun', color:'peach', category:'Vitamin', blurb:'Helps your body absorb calcium and supports bone health.', timing_notes:'Breakfast is a convenient option if it contains some fat, which helps absorption. Another meal with fat works too.', caution:'Check the amount in any multivitamin before adding more. Excess vitamin D can be harmful.', source:ods+'VitaminD-Consumer/', goals:['immune'], reason:'Vitamin D plays a role in normal immune function. Breakfast with some fat is one timing option.'},
  {name:'Magnesium', timing:'Flexible', icon:'sparkles', color:'lilac', category:'Mineral', blurb:'Supports normal muscle and nerve function.', timing_notes:'Choose a time you can stick with. Ask a pharmacist about spacing it from your medicines.', caution:'Supplemental magnesium can cause diarrhea and can interfere with some antibiotics. Ask a clinician first if you have kidney disease.', source:ods+'Magnesium-Consumer/', goals:['muscles'], reason:'Magnesium plays a role in normal muscle and nerve function.'},
  {name:'Melatonin', timing:'Evening', icon:'moon', color:'lilac', category:'Hormone', blurb:'Involved in the body’s sleep–wake cycle.', timing_notes:'Timing depends on the sleep issue. Ask a clinician or pharmacist about whether and when to use it.', caution:'It can cause drowsiness and interact with medicines. Evidence for long-term use and chronic insomnia is limited.', source:'https://www.nccih.nih.gov/health/melatonin-what-you-need-to-know', goals:['sleep'], reason:'Melatonin is involved in sleep timing. Its suitability depends on the sleep issue.'},
].map((row, index) => ({...row, sort_order: index + 1}));
const sampleSubscribers = Array.from({length: 7}, (_, index) => ({
  first_name: 'Olessya',
  last_name: `Test ${index + 1}`,
  email: `olessya+test+${index + 1}@example.test`
}));
const subscriberSeedVersion = 2;
const storageKey = 'wellnest-admin-demo';
function loadDemo() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved?.supplements) && Array.isArray(saved?.newsletter_subscribers)) {
      if (saved.subscriberSeedVersion === subscriberSeedVersion) return saved;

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
  return {supplements: sampleSupplements, newsletter_subscribers: sampleSubscribers, subscriberSeedVersion};
}
let demo = loadDemo();

function saveDemo(rows) {
  const nextDemo = {...demo, [collection]: rows};
  localStorage.setItem(storageKey, JSON.stringify(nextDemo));
  demo = nextDemo;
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

function loadRecords(message = '') {
  const key = categories[collection].key;
  const rows = [...demo[collection]].sort((a, b) => typeof a[key] === 'number'
    ? a[key] - b[key] : a[key].localeCompare(b[key]));
  offset = Math.min(offset, Math.max(0, Math.floor((rows.length - 1) / pageSize) * pageSize));
  renderRecords(rows.slice(offset, offset + pageSize));
  previous.disabled = offset === 0;
  next.disabled = offset + pageSize >= rows.length;
  status.textContent = message || (rows.length
    ? `Showing ${offset + 1}–${Math.min(rows.length, offset + pageSize)}`
    : 'No records yet.');
}

function switchCollection(name) {
  collection = name;
  offset = 0;
  records.replaceChildren();
  switches.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.collection === name)));
  add.textContent = `Add ${categories[name].label}`;
  loadRecords();
}

switches.forEach(button => button.addEventListener('click', () => switchCollection(button.dataset.collection)));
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

switchCollection('supplements');
