import {accountFirstName, accountGreeting, accountSession, checkAdmin, projectUrl, publishableKey, readActivity, writeActivity} from './session.js';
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
  const params = new URLSearchParams(location.search);
  const callbackError = params.has('error');
  const quizRequested = params.get('next') === 'quiz';
  const {client, user} = await accountSession;

  if (!user) {
    status.textContent = workspace ? 'Sign in with your administrator account to continue.'
      : callbackError ? 'Google sign-in could not be completed. Please try again.'
      : quizRequested ? 'Sign in with Google to take the quiz. Your first sign-in creates an account.'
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
        if (quizRequested) sessionStorage.setItem('wellnest-quiz-after-login', 'yes');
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

  if (profile && (quizRequested || sessionStorage.getItem('wellnest-quiz-after-login') === 'yes')) {
    sessionStorage.removeItem('wellnest-quiz-after-login');
    location.replace('Wellnest.html?quiz=1');
    return;
  }

  client.auth.onAuthStateChange(event => {
    if (event === 'SIGNED_OUT') location.replace('profile.html');
  });
  if (profile) initializeProfile(client, user);

  const {isAdmin, error} = await checkAdmin(client);
  if (workspace) {
    if (error || isAdmin !== true) {
      status.textContent = error ? 'Could not verify admin access. Please try again later.'
        : 'This account does not have administrator access.';
      return;
    }
    await import('./admin.js');
    const {initializeUserAdmin} = await import('./user-admin.js');
    initializeUserAdmin(client, user.id);
    workspace.hidden = false;
    status.textContent = '';
  } else if (profile) {
    adminLink.hidden = !isAdmin;
    document.querySelector('#account-role').hidden = !isAdmin;
    if (error) status.textContent = 'Could not verify your admin role right now.';
  }
}

function initializeActivity(user) {
  const section = document.querySelector('#account-activity');
  const supplements = section.querySelector('#saved-supplements');
  const quiz = section.querySelector('#saved-quiz');
  const feedback = section.querySelector('[role="status"]');

  function supplementLink(name) {
    const link = document.createElement('a');
    link.href = `library.html?q=${encodeURIComponent(name)}`;
    link.textContent = name;
    return link;
  }

  function render() {
    const activity = readActivity(user);
    supplements.replaceChildren();
    for (const name of activity.supplements) {
      const item = document.createElement('li');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'text-button';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove ${name}`);
      remove.addEventListener('click', () => {
        try {
          writeActivity(user, {supplements: readActivity(user).supplements.filter(value => value !== name)});
          render();
          section.querySelector('#saved-title').focus();
          feedback.textContent = `${name} removed.`;
        } catch {
          feedback.textContent = 'This browser could not remove the supplement.';
        }
      });
      item.append(supplementLink(name), remove);
      supplements.append(item);
    }
    section.querySelector('#saved-empty').hidden = activity.supplements.length > 0;

    quiz.replaceChildren();
    const summary = document.createElement('p');
    summary.textContent = activity.quiz ? `Goal: ${activity.quiz.goal}` : 'No quiz results saved yet.';
    quiz.append(summary);
    if (activity.quiz) {
      const list = document.createElement('ul');
      for (const name of activity.quiz.supplements) {
        const item = document.createElement('li');
        item.append(supplementLink(name));
        list.append(item);
      }
      if (list.children.length) quiz.append(list);
      else quiz.append('No supplement matches were returned for this result.');
    }
  }

  render();
  section.hidden = false;
}

function initializeProfile(client, user) {
  const metadata = user.user_metadata ?? {};
  const fields = form.elements;
  const [, ...lastName] = (metadata.full_name ?? metadata.name ?? '').trim().split(/\s+/);
  fields.first_name.value = accountFirstName(user);
  fields.last_name.value = metadata.wellnest_last_name ?? metadata.family_name ?? lastName.join(' ');
  fields.avatar_url.value = pictureUrl(metadata.wellnest_avatar_url ?? metadata.avatar_url ?? metadata.picture);
  document.querySelector('#profile-email').textContent = user.email ?? '';
  const accountLabel = document.querySelector('#profile-session');
  accountLabel.textContent = accountGreeting(fields.first_name.value);
  accountLabel.hidden = false;
  document.querySelector('#profile-avatar').addEventListener('error', event => { event.target.hidden = true; });
  showPicture(fields.avatar_url.value);
  status.textContent = '';
  profile.hidden = false;
  initializeActivity(user);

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
    const firstName = fields.first_name.value.trim();
    try {
      const {error} = await client.auth.updateUser({data: {
        wellnest_first_name: firstName,
        wellnest_last_name: fields.last_name.value.trim(),
        wellnest_avatar_url: avatarUrl
      }});
      if (error) throw error;
      showPicture(avatarUrl);
      accountLabel.textContent = accountGreeting(firstName);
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
