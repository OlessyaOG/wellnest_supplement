export function initializeUserAdmin(client, currentUserId) {
  const limit = 20;
  const search = document.querySelector('#user-search');
  const rows = document.querySelector('#user-admin-rows');
  const status = document.querySelector('#user-admin-status');
  const previous = document.querySelector('#user-previous');
  const next = document.querySelector('#user-next');
  const editor = document.querySelector('#user-editor');
  const form = document.querySelector('#user-edit-form');
  const editorStatus = document.querySelector('#user-editor-status');
  const submit = form.querySelector('button[type="submit"]');
  let offset = 0;
  let query = '';
  let request = 0;
  let edited;

  async function loadUsers(message = '') {
    const requestId = ++request;
    previous.disabled = next.disabled = true;
    status.textContent = message || 'Loading user profiles…';
    const {data, error} = await client.rpc('list_wellnest_profiles', {p_search: query, p_offset: offset});
    if (requestId !== request) return;
    rows.replaceChildren();
    if (error) {
      status.textContent = error.code === '42501' ? 'Administrator access is required.'
        : 'Could not load user profiles. Try searching again.';
      return;
    }
    for (const user of data.slice(0, limit)) {
      const row = rows.insertRow();
      const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
      for (const value of [name || '—', user.email || '—', user.is_admin ? 'Administrator' : 'User']) {
        row.insertCell().textContent = value;
      }
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'text-button';
      edit.textContent = 'Edit';
      edit.setAttribute('aria-label', `Edit profile for ${user.email || name || 'user'}`);
      edit.addEventListener('click', () => {
        edited = user;
        document.querySelector('#user-editor-email').textContent = user.email ?? '';
        form.elements.first_name.value = user.first_name;
        form.elements.last_name.value = user.last_name;
        form.elements.avatar_url.value = user.avatar_url;
        form.elements.role.value = user.is_admin ? 'admin' : 'user';
        form.elements.role.disabled = user.user_id === currentUserId;
        editorStatus.textContent = form.elements.role.disabled ? 'Your own administrator role is protected.' : '';
        editor.showModal();
      });
      row.insertCell().append(edit);
    }
    previous.disabled = offset === 0;
    next.disabled = data.length <= limit;
    const count = data.length ? `Showing users ${offset + 1}–${offset + Math.min(data.length, limit)}.` : 'No matching users.';
    status.textContent = message ? `${message} ${count}` : count;
  }

  search.addEventListener('submit', event => {
    event.preventDefault();
    query = search.elements.q.value.trim();
    offset = 0;
    loadUsers();
  });
  previous.addEventListener('click', () => { offset -= limit; loadUsers(); });
  next.addEventListener('click', () => { offset += limit; loadUsers(); });
  document.querySelector('#user-editor-cancel').addEventListener('click', () => editor.close());
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const isAdmin = form.elements.role.value === 'admin';
    const avatar = form.elements.avatar_url.value.trim();
    if (avatar && !avatar.startsWith('https://')) {
      editorStatus.textContent = 'Enter an HTTPS address for the profile picture.';
      form.elements.avatar_url.focus();
      return;
    }
    const roleChanged = isAdmin !== edited.is_admin;
    if (roleChanged && !confirm(`Change the role for ${edited.email ?? 'this account'} to ${isAdmin ? 'Administrator' : 'User'}?`)) return;
    submit.disabled = true;
    const {error} = await client.rpc('update_wellnest_profile', {
      p_user_id: edited.user_id,
      p_first_name: form.elements.first_name.value.trim(),
      p_last_name: form.elements.last_name.value.trim(),
      p_avatar_url: avatar,
      p_is_admin: isAdmin
    });
    submit.disabled = false;
    if (error) {
      editorStatus.textContent = error.code === '42501' ? 'This role change is forbidden.'
        : 'Could not save the profile. Please try again.';
      return;
    }
    editor.close();
    search.elements.q.focus();
    loadUsers('Profile saved.');
  });
  loadUsers();
}
