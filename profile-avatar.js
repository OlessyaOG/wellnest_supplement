import {avatarBucket, profileUrl, showAvatar} from './profile-links.js';

async function resizeAvatar(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
    throw new Error('Choose a JPG, PNG, or WebP image up to 8 MB.');
  }
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) throw new Error('This image could not be opened.');
  try {
    const canvas = document.createElement('canvas');
    const crop = Math.min(image.width, image.height);
    canvas.width = canvas.height = Math.min(512, crop);
    const context = canvas.getContext('2d', {alpha: false});
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, (image.width - crop) / 2, (image.height - crop) / 2, crop, crop, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .86));
    if (!blob || blob.type !== 'image/jpeg' || blob.size > 524288) throw new Error('This image could not be resized.');
    return blob;
  } finally {
    image.close();
  }
}

export function initializeAvatar(client, user) {
  const avatar = document.querySelector('#profile-avatar');
  const placeholder = document.querySelector('#avatar-placeholder');
  const form = document.querySelector('#avatar-form');
  const upload = form.querySelector('[type="submit"]');
  const reset = form.querySelector('#avatar-reset');
  const notice = document.querySelector('#avatar-status');
  const metadata = user.user_metadata ?? {};
  const google = profileUrl(metadata.avatar_url ?? metadata.picture);
  const fallback = google || profileUrl(metadata.wellnest_avatar_url);
  const path = `${user.id}/avatar.jpg`;
  const storage = client.storage.from(avatarBucket);

  function display(source) {
    showAvatar(avatar, source);
    placeholder.hidden = Boolean(source);
  }

  avatar.addEventListener('error', () => display(''));
  display(fallback);
  upload.disabled = true;
  reset.disabled = true;
  storage.download(path).then(({data}) => {
    if (data) {
      display(URL.createObjectURL(data));
      reset.disabled = false;
    }
  }).catch(() => {}).finally(() => { upload.disabled = false; });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const file = form.elements.avatar.files[0];
    if (!file || upload.disabled) return;
    const previouslyUploaded = !reset.disabled;
    upload.disabled = reset.disabled = true;
    notice.textContent = 'Uploading photo…';
    try {
      const photo = await resizeAvatar(file);
      const {error} = await storage.upload(path, photo, {upsert: true, contentType: 'image/jpeg', cacheControl: '0'});
      if (error) {
        notice.textContent = 'Could not upload this photo. Please try again.';
        reset.disabled = !previouslyUploaded;
        return;
      }
      display(URL.createObjectURL(photo));
      form.reset();
      reset.disabled = false;
      notice.textContent = 'Profile photo updated.';
    } catch (error) {
      notice.textContent = error.message || 'Could not upload this photo.';
      reset.disabled = !previouslyUploaded;
    } finally {
      upload.disabled = false;
    }
  });

  reset.addEventListener('click', async () => {
    upload.disabled = reset.disabled = true;
    try {
      const {error} = await storage.remove([path]);
      if (error) throw error;
      display(fallback);
      form.reset();
      notice.textContent = google ? 'Google photo restored.' : 'Uploaded photo removed.';
    } catch {
      notice.textContent = 'Could not restore the default photo. Please try again.';
      reset.disabled = false;
    } finally {
      upload.disabled = false;
    }
  });
}
