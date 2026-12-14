const projectUrl = 'https://bsmkzeptgjgqgxirenax.supabase.co';
const publishableKey = 'sb_publishable_RCCqipe1Z0eRfeS--M7d4g_YQhfcbWs';
const status = document.querySelector('#account-status');
const workspace = document.querySelector('#admin-workspace');
const signIn = document.querySelector('#google-sign-in');
const profile = document.querySelector('#profile-settings');
const adminLink = document.querySelector('#account-admin-link');
const form = document.querySelector('#profile-form');

function pictureUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

function showPicture(value) {
  const avatar = document.querySelector('#profile-avatar');
  const url = pictureUrl(value);
  avatar.hidden = !url;
  if (url) avatar.src = url;
  else avatar.removeAttribute('src');
}

async function initializeAccount() {
  const callbackError = new URLSearchParams(location.search).has('error');
  const {createClient} = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.3/+esm');
  const client = createClient(projectUrl, publishableKey, {auth: {flowType: 'pkce'}});
  const {data: {session}} = await client.auth.getSession();
  const user = session ? (await client.auth.getUser()).data.user : null;

  if (!user) {
    status.textContent = workspace ? 'Sign in with your administrator account to continue.'
      : callbackError ? 'Google sign-in could not be completed. Please try again.'
      : 'Sign in with Google to open your Wellnest profile.';
    if (!signIn) return;
    signIn.hidden = false;
    signIn.addEventListener('click', async () => {
      signIn.disabled = true;
      try {
        const response = await fetch(`${projectUrl}/auth/v1/settings`, {
          headers: {apikey: publishableKey},
          signal: AbortSignal.timeout(5000)
        });
        if (!response.ok || !(await response.json()).external?.google) {
          status.textContent = 'Google sign-in is awaiting setup.';
          signIn.disabled = false;
          return;
        }
        const {error} = await client.auth.signInWithOAuth({
          provider: 'google',
          options: {redirectTo: new URL('profile.html', location.href).href}
        });
        if (error) throw error;
      } catch {
        status.textContent = 'Google sign-in is unavailable. Please try again later.';
        signIn.disabled = false;
      }
    });
    return;
  }

  client.auth.onAuthStateChange(event => {
    if (event === 'SIGNED_OUT') location.replace('profile.html');
  });
  if (profile) initializeProfile(client, user);

  const {data: isAdmin, error} = await client.rpc('is_wellnest_admin');
  if (workspace) {
    if (error || isAdmin !== true) {
      status.textContent = error ? 'Could not verify admin access. Please try again later.'
        : 'This account does not have administrator access.';
      return;
    }
    await import('./admin.js');
    workspace.hidden = false;
    status.textContent = '';
  } else if (!error && isAdmin === true) {
    adminLink.hidden = false;
  }
}

function initializeProfile(client, user) {
  const metadata = user.user_metadata ?? {};
  const fields = form.elements;
  const [firstName = '', ...lastName] = (metadata.full_name ?? metadata.name ?? '').trim().split(/\s+/);
  fields.first_name.value = metadata.wellnest_first_name ?? metadata.given_name ?? firstName;
  fields.last_name.value = metadata.wellnest_last_name ?? metadata.family_name ?? lastName.join(' ');
  fields.avatar_url.value = pictureUrl(metadata.wellnest_avatar_url ?? metadata.avatar_url ?? metadata.picture);
  document.querySelector('#profile-email').textContent = user.email ?? '';
  document.querySelector('#profile-avatar').addEventListener('error', event => { event.target.hidden = true; });
  showPicture(fields.avatar_url.value);
  status.textContent = '';
  profile.hidden = false;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    const picture = fields.avatar_url.value.trim();
    const avatarUrl = pictureUrl(picture);
    if (picture && !avatarUrl) {
      status.textContent = 'Enter an HTTPS address for your profile picture.';
      fields.avatar_url.focus();
      return;
    }
    submit.disabled = true;
    try {
      const {error} = await client.auth.updateUser({data: {
        wellnest_first_name: fields.first_name.value.trim(),
        wellnest_last_name: fields.last_name.value.trim(),
        wellnest_avatar_url: avatarUrl
      }});
      if (error) throw error;
      showPicture(avatarUrl);
      status.textContent = 'Profile saved.';
    } catch {
      status.textContent = 'Could not save your profile. Please try again.';
    } finally {
      submit.disabled = false;
    }
  });

  document.querySelector('#account-sign-out').addEventListener('click', async () => {
    const {error} = await client.auth.signOut({scope: 'local'});
    if (error) status.textContent = 'Could not sign out. Please try again.';
  });
}

initializeAccount().catch(() => {
  status.textContent = 'Account services are unavailable. Please reload and try again.';
});
