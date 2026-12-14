import {accountFirstName, accountSession, checkAdmin, projectUrl, publishableKey, readActivity, writeActivity} from './session.js';
import {mountAccountMenu} from './account-menu.js';
import {initializeAvatar} from './profile-avatar.js';
import {profileUrl, renderProfileLinks} from './profile-links.js';

const status = document.querySelector('#account-status');
const workspace = document.querySelector('#admin-workspace');
const signIn = document.querySelector('#google-sign-in');
const profile = document.querySelector('#profile-settings');
const form = document.querySelector('#profile-form');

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
  const adminAccess = checkAdmin(client);
  const setMenuName = mountAccountMenu(client, user, {adminAccess});
  if (profile) initializeProfile(client, user, setMenuName);

  const {isAdmin, error} = await adminAccess;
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
    document.querySelector('#account-role').hidden = !isAdmin;
    if (error) status.textContent = 'Could not verify your admin role right now.';
  }
}

function initializeActivity(user) {
  const section = document.querySelector('#account-activity');
  const supplements = section.querySelector('#saved-supplements');
  const quiz = section.querySelector('#saved-quiz');
  const feedback = section.querySelector('[role="status"]');
  const copy = section.querySelector('#copy-recommendations');

  copy.addEventListener('click', async () => {
    const result = readActivity(user).quiz;
    if (!result?.supplements.length) return;
    const links = result.supplements.map(name => {
      const url = new URL('library.html', location.href);
      url.searchParams.set('q', name);
      return name + ' — ' + url.href;
    });
    try {
      await navigator.clipboard.writeText(['My Wellnest quiz matches', 'Goal: ' + result.goal, ...links].join('\n'));
      feedback.textContent = 'Recommendations copied. Paste them wherever you want to share them.';
    } catch {
      feedback.textContent = 'Could not copy recommendations. You can still open and share each library link.';
    }
  });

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

    copy.hidden = !activity.quiz?.supplements.length;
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
}

function initializeProfile(client, user, setMenuName) {
  const metadata = user.user_metadata ?? {};
  const fields = form.elements;
  const [, ...lastName] = (metadata.full_name ?? metadata.name ?? '').trim().split(/\s+/);
  fields.first_name.value = accountFirstName(user);
  fields.last_name.value = metadata.wellnest_last_name ?? metadata.family_name ?? lastName.join(' ');
  document.querySelector('#profile-email').textContent = user.email ?? '';
  profile.hidden = false;
  status.textContent = '';
  initializeAvatar(client, user);
  initializeActivity(user);
  initializeProfileForm(client, user, setMenuName).catch(() => {
    document.querySelector('#profile-save-status').textContent = 'Could not load profile settings. Reload to try again.';
  });

  if (['#saved-title', '#saved-quiz-title'].includes(location.hash)) {
    document.getElementById(location.hash.slice(1)).scrollIntoView();
  }
}

async function initializeProfileForm(client, user, setMenuName) {
  const fields = form.elements;
  const save = form.querySelector('[type="submit"]');
  const availability = form.querySelector('#check-username');
  const usernameStatus = form.querySelector('#username-status');
  const feedback = form.querySelector('#profile-save-status');
  const link = form.querySelector('#public-profile-link');
  const socials = form.querySelector('#profile-socials');
  const normalizeUsername = () => fields.username.value.trim().toLowerCase();
  const handlePattern = /^[a-z0-9_]{3,24}$/;
  const textFields = ['username', 'bio', 'instagram', 'tiktok', 'website'];
  const {data, error} = await client.rpc('wellnest_get_profile_settings');
  if (error) throw error;
  for (const name of textFields) fields[name].value = data[name] ?? '';
  for (const name of ['is_public', 'share_favorites', 'share_quiz']) fields[name].checked = Boolean(data[name]);

  function syncSharing() {
    fields.share_favorites.disabled = fields.share_quiz.disabled = !fields.is_public.checked;
  }

  function showPublicLink(username, isPublic) {
    link.hidden = !isPublic || !username;
    if (!link.hidden) link.href = '/u/' + username;
  }

  syncSharing();
  showPublicLink(data.username, data.is_public);
  renderProfileLinks(socials, data);
  save.disabled = false;
  fields.is_public.addEventListener('change', syncSharing);
  fields.username.addEventListener('input', () => { usernameStatus.textContent = ''; });
  availability.addEventListener('click', async () => {
    const username = normalizeUsername();
    if (!handlePattern.test(username)) {
      usernameStatus.textContent = 'Use 3–24 lowercase letters, numbers, or underscores.';
      return;
    }
    availability.disabled = true;
    try {
      const {data: available, error: availabilityError} = await client.rpc('wellnest_username_available', {p_username: username});
      if (availabilityError) throw availabilityError;
      if (username === normalizeUsername()) {
        usernameStatus.textContent = available ? 'This username is available.' : 'That username is already taken.';
      }
    } catch {
      usernameStatus.textContent = 'Could not check availability. Please try again.';
    } finally {
      availability.disabled = false;
    }
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const username = normalizeUsername();
    if ((username || fields.is_public.checked) && !handlePattern.test(username)) {
      feedback.textContent = 'Enter a valid username before saving.';
      fields.username.focus();
      return;
    }
    const values = Object.fromEntries(textFields.map(name => [name, fields[name].value.trim()]));
    for (const field of ['instagram', 'tiktok', 'website']) {
      if (values[field] && !profileUrl(values[field], field === 'website' ? undefined : field)) {
        feedback.textContent = 'Enter a valid HTTPS URL for ' + (field === 'website' ? 'your website.' : field + '.');
        fields[field].focus();
        return;
      }
    }
    const activity = readActivity(user);
    const valuesToSave = {
      ...values, username,
      first_name: fields.first_name.value.trim(),
      last_name: fields.last_name.value.trim(),
      is_public: fields.is_public.checked,
      share_favorites: fields.share_favorites.checked,
      share_quiz: fields.share_quiz.checked,
      favorites: activity.supplements,
      quiz_goal: activity.quiz?.goal ?? '',
      quiz_matches: activity.quiz?.supplements ?? []
    };
    if (!valuesToSave.is_public || !valuesToSave.share_favorites) valuesToSave.favorites = [];
    if (!valuesToSave.is_public || !valuesToSave.share_quiz) {
      valuesToSave.quiz_goal = '';
      valuesToSave.quiz_matches = [];
    }
    save.disabled = true;
    try {
      const {error: saveError} = await client.rpc('wellnest_save_profile', {p_settings: valuesToSave});
      if (saveError) throw saveError;
      fields.username.value = username;
      setMenuName(valuesToSave.first_name);
      renderProfileLinks(socials, valuesToSave);
      showPublicLink(username, valuesToSave.is_public);
      feedback.textContent = 'Profile saved.';
    } catch (saveError) {
      feedback.textContent = saveError.code === '23505' ? 'That username is already taken.'
        : 'Could not save your profile. Please try again.';
    } finally {
      save.disabled = false;
    }
  });
}

initializeAccount().catch(() => {
  status.textContent = 'Account services are unavailable. Please reload and try again.';
});
