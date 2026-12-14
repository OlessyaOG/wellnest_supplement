const socialHosts = {
  instagram: ['instagram.com', 'www.instagram.com'],
  tiktok: ['tiktok.com', 'www.tiktok.com']
};

export function profileUrl(value, platform) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    if (platform && (!socialHosts[platform].includes(url.hostname) || url.pathname === '/' || url.port)) return '';
    return url.href;
  } catch {
    return '';
  }
}

export function renderProfileLinks(container, data) {
  const icons = {
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
    tiktok: '<path d="M13 4v11a4 4 0 1 1-4-4m4-7c1 4 3 5 7 5"/>',
    website: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18z"/>'
  };
  container.replaceChildren();
  for (const [key, label] of [['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['website', 'Website']]) {
    const href = profileUrl(data[key], key === 'website' ? undefined : key);
    if (!href) continue;
    const link = document.createElement('a');
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[key]}</svg><span>${label}</span>`;
    container.append(link);
  }
  container.hidden = !container.children.length;
}

export const avatarBucket = 'wellnest-avatars';

export function showAvatar(avatar, source) {
  if (avatar.src.startsWith('blob:')) URL.revokeObjectURL(avatar.src);
  avatar.hidden = !source;
  if (source) avatar.src = source;
  else avatar.removeAttribute('src');
}
