import {accountFirstName, accountGreeting, checkAdmin} from './session.js';

export function mountAccountMenu(client, user, {accountLink, adminAccess} = {}) {
  const nav = document.querySelector('.site-header .nav');
  const menu = document.createElement('details');
  menu.className = 'account-menu';
  menu.innerHTML = `
    <summary><span></span><i aria-hidden="true"></i></summary>
    <div class="account-menu-panel">
      <a href="profile.html">My profile</a>
      <a href="profile.html#saved-title">Favorite supplements</a>
      <a href="profile.html#saved-quiz-title">Recommendations</a>
      <a href="admin.html" data-admin-link hidden>Admin Access</a>
      <button type="button">Sign out</button>
      <p role="status"></p>
    </div>`;
  const summary = menu.querySelector('summary');
  const setName = name => { summary.querySelector('span').textContent = accountGreeting(name); };
  setName(accountFirstName(user));
  nav.querySelector('.theme-toggle').before(menu);
  accountLink?.remove();
  const role = adminAccess ?? checkAdmin(client);
  role.then(({isAdmin}) => { menu.querySelector('[data-admin-link]').hidden = !isAdmin; }).catch(() => {});

  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !menu.open || document.querySelector('dialog[open]')) return;
    menu.open = false;
    summary.focus();
  });
  menu.querySelector('.account-menu-panel').addEventListener('click', event => {
    if (event.target.closest('a')) menu.open = false;
  });
  const signOut = menu.querySelector('button');
  signOut.addEventListener('click', async () => {
    signOut.disabled = true;
    try {
      const {error} = await client.auth.signOut({scope: 'local'});
      if (error) throw error;
    } catch {
      menu.querySelector('[role="status"]').textContent = 'Could not sign out. Please try again.';
      signOut.disabled = false;
    }
  });
  return setName;
}
