import {accountSession} from './session.js';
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
  const username = location.pathname.match(/^\/u\/([a-z0-9_]{3,24})\/?$/i)?.[1];
  if (!username) {
    status.textContent = 'This profile is private or could not be found.';
    return;
  }
  const {client} = await accountSession;
  const {data, error} = await client.rpc('wellnest_public_profile', {p_username: username});
  if (error) throw error;
  if (!data) {
    status.textContent = 'This profile is private or could not be found.';
    return;
  }
  document.querySelector('#public-name').textContent = [data.first_name, data.last_name].filter(Boolean).join(' ') || data.username;
  document.querySelector('#public-username').textContent = '@' + data.username;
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
  client.rpc('wellnest_public_stack', {p_username: username}).then(({data: stack, error: stackError}) => {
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

renderProfile().catch(() => {
  status.textContent = 'Could not load this profile. Please try again.';
});
