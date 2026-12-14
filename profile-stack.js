import {readActivity} from './session.js';
import {renderStack, supplementLink} from './supplement-stack.js';

export async function initializeProfileStack(client, user) {
  const container = document.querySelector('#profile-stack');
  const empty = document.querySelector('#profile-stack-empty');
  const form = document.querySelector('#stack-editor');
  const status = document.querySelector('#stack-status');
  const save = document.querySelector('#save-stack');
  const favorites = readActivity(user).supplements;
  const favoriteList = document.querySelector('#profile-favorites');
  for (const name of favorites) {
    const item = document.createElement('li');
    item.append(supplementLink(name));
    favoriteList.append(item);
  }
  document.querySelector('#profile-favorites-empty').hidden = favorites.length > 0;

  empty.hidden = true;
  status.textContent = 'Loading your stack…';
  const catalog = client.from('supplements').select('name').order('name');
  const [{data, error}, {data: library}] = await Promise.all([client.rpc('wellnest_get_stack'), catalog]);
  if (error) throw error;
  const choices = library ?? bundledSupplements;
  for (const name of [...new Set([...choices.map(entry => entry.name), ...favorites])].sort((a, b) => a.localeCompare(b))) {
    form.elements.supplement.add(new Option(name, name));
  }
  let stack = data.stack;
  form.elements.share.checked = data.share_stack;
  save.disabled = true;

  function render() {
    empty.hidden = renderStack(container, stack, (period, name) => {
      stack[period] = stack[period].filter(item => item !== name);
      render();
      changed();
      form.elements.supplement.focus();
    });
  }

  function changed() {
    save.disabled = false;
    status.textContent = 'You have unsaved stack changes.';
  }

  render();
  form.hidden = false;
  status.textContent = '';
  form.elements.share.addEventListener('change', changed);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const name = form.elements.supplement.value;
    const period = form.elements.period.value;
    const items = stack[period] ?? [];
    if (items.includes(name)) {
      status.textContent = 'That supplement is already in this part of your stack.';
      return;
    }
    if (items.length >= 25) {
      status.textContent = 'You can add up to 25 supplements per time of day.';
      return;
    }
    stack[period] = [...items, name];
    form.elements.supplement.value = '';
    render();
    changed();
  });
  save.addEventListener('click', async () => {
    save.disabled = true;
    const fields = Array.from(form.elements);
    fields.forEach(field => { field.disabled = true; });
    container.inert = true;
    try {
      const {data: stored, error: saveError} = await client.rpc('wellnest_save_stack', {
        p_stack: stack, p_share: form.elements.share.checked
      });
      if (saveError) throw saveError;
      stack = stored;
      render();
      status.textContent = 'Stack saved.';
    } catch {
      status.textContent = 'Could not save your stack. Please try again.';
      save.disabled = false;
    } finally {
      fields.filter(field => field !== save).forEach(field => { field.disabled = false; });
      container.inert = false;
      (save.disabled ? form.elements.supplement : save).focus();
    }
  });
}
