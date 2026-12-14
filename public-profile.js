import {accountFirstName, accountSession, readActivity} from './session.js';
import {avatarBucket, profileUrl, renderProfileLinks, showAvatar} from './profile-links.js';
import {renderStack} from './supplement-stack.js';

const status = document.querySelector('#public-profile-status');

function renderList(id, names) {
  const list = document.querySelector(id);
  for (const name of names) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = '/library.html?q=' + encodeURIComponent(name);
    link.textContent = name;
    item.append(link);
    list.append(item);
  }
}

async function renderProfile() {
  const preview = new URLSearchParams(location.search).get('preview') === '1' && location.pathname === '/public-profile.html';
  const username = location.pathname.match(/^\/u\/([a-z0-9_]{3,24})\/?$/i)?.[1];
  if (!username && !preview) {
    status.textContent = 'This profile is private or could not be found.';
    return;
  }
  const {client, user} = await accountSession;
  if (preview && !user) {
    status.textContent = 'Sign in to preview your profile. ';
    const link = document.createElement('a');
    link.href = '/profile.html';
    link.textContent = 'Open your account';
    status.append(link);
    return;
  }
  const {data, error} = preview ? await loadPreview(client, user)
    : await client.rpc('wellnest_public_profile', {p_username: username});
  if (error) throw error;
  if (!data) {
    status.textContent = 'This profile is private or could not be found.';
    return;
  }
  document.querySelector('#public-name').textContent = [data.first_name, data.last_name].filter(Boolean).join(' ') || data.username || 'Your profile';
  const handle = document.querySelector('#public-username');
  handle.hidden = !data.username;
  if (data.username) handle.textContent = '@' + data.username;
  const bio = document.querySelector('#public-bio');
  bio.textContent = data.bio;
  bio.hidden = !data.bio;
  renderProfileLinks(document.querySelector('#public-socials'), data);
  if (data.favorites.length) {
    renderList('#public-favorites', data.favorites);
    document.querySelector('#public-favorite-section').hidden = false;
  }
  if (data.quiz_goal) {
    document.querySelector('#public-quiz-goal').textContent = 'Goal: ' + data.quiz_goal;
    renderList('#public-quiz-matches', data.quiz_matches);
    document.querySelector('#public-quiz-section').hidden = false;
  }
  const stackRequest = preview ? client.rpc('wellnest_get_stack') : client.rpc('wellnest_public_stack', {p_username: username});
  stackRequest.then(({data: result, error: stackError}) => {
    const stack = preview ? result?.stack : result;
    if (!stackError && renderStack(document.querySelector('#public-stack'), stack)) {
      document.querySelector('#public-stack-section').hidden = false;
    }
  }).catch(() => {});
  status.textContent = '';
  document.querySelector('#public-profile').hidden = false;

  const avatar = document.querySelector('#public-avatar');
  const placeholder = document.querySelector('#public-avatar-fallback');
  function display(source) {
    showAvatar(avatar, source);
    placeholder.hidden = Boolean(source);
  }
  avatar.addEventListener('error', () => display(''));
  display(profileUrl(data.photo));
  if (data.avatar_path) {
    const {data: photo} = await client.storage.from(avatarBucket).download(data.avatar_path);
    if (photo) display(URL.createObjectURL(photo));
  }
}

async function loadPreview(client, user) {
  client.auth.onAuthStateChange(event => {
    if (event === 'SIGNED_OUT') location.replace('/profile.html');
  });
  const {data: settings, error} = await client.rpc('wellnest_get_profile_settings');
  if (error) return {data: null, error};
  const metadata = user.user_metadata ?? {};
  const [, ...lastName] = (metadata.full_name ?? metadata.name ?? '').trim().split(/\s+/);
  const activity = readActivity(user);
  const note = document.querySelector('#profile-preview-note');
  if (settings.is_public && settings.username) {
    const live = document.querySelector('#preview-live-link');
    live.href = '/u/' + encodeURIComponent(settings.username);
    live.hidden = false;
  }
  note.hidden = false;
  return {data: {
    ...settings,
    bio: settings.bio ?? '',
    first_name: accountFirstName(user),
    last_name: metadata.wellnest_last_name ?? metadata.family_name ?? lastName.join(' '),
    photo: metadata.avatar_url ?? metadata.picture ?? metadata.wellnest_avatar_url,
    avatar_path: user.id + '/avatar.jpg',
    favorites: activity.supplements,
    quiz_goal: activity.quiz?.goal ?? '',
    quiz_matches: activity.quiz?.supplements ?? []
  }};
}

renderProfile().catch(() => {
  status.textContent = 'Could not load this profile. Please try again.';
});
