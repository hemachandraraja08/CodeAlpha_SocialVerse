/* ==========================================================================
   SocialVerse — Edit Profile Page (edit-profile.html)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  window.SVUI.initApp('profile');
  await window.SVApi.ready();
  const { toast } = window.SVUI;

  const me = window.SVApi.getCurrentUser();
  const avatarImg = document.getElementById('edit-avatar-preview');
  const avatarFile = document.getElementById('edit-avatar-file');
  const resetAvatarBtn = document.getElementById('reset-avatar-btn');
  const nameEl = document.getElementById('edit-name');
  const handleEl = document.getElementById('edit-handle');
  const bioEl = document.getElementById('edit-bio');
  const locEl = document.getElementById('edit-location');
  const webEl = document.getElementById('edit-website');
  const form = document.getElementById('edit-profile-form');

  let pendingAvatar = me.avatar;

  avatarImg.src = me.avatar;
  nameEl.value = me.name;
  handleEl.value = me.handle;
  bioEl.value = me.bio || '';
  locEl.value = me.location || '';
  webEl.value = me.website || '';

  if (resetAvatarBtn) {
    resetAvatarBtn.addEventListener('click', () => {
      pendingAvatar = window.SVSeedData.DEFAULT_HR_AVATAR;
      avatarImg.src = pendingAvatar;
      avatarFile.value = '';
      toast('Avatar reset to HR initials (save to apply)', 'info');
    });
  }

  function resizeImageToDataUrl(file, maxSize = 400) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.onload = ev => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image'));
        img.onload = () => {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const w = Math.round(img.width * scale);
          const h = Math.round(img.height * scale);
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.86));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  avatarFile.addEventListener('change', async () => {
    const file = avatarFile.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Please choose a valid image file', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast('Profile photo must be under 5 MB', 'error');
      return;
    }
    try {
      pendingAvatar = await resizeImageToDataUrl(file, 400);
      avatarImg.src = pendingAvatar;
      toast('Photo ready — click Save Profile to apply', 'info');
    } catch {
      toast('Could not process that image file', 'error');
    }
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!nameEl.value.trim()) {
      toast('Display name is required', 'error');
      return;
    }
    try {
      const updated = await window.SVApi.updateProfileAsync({
        name: nameEl.value,
        handle: handleEl.value,
        bio: bioEl.value,
        location: locEl.value,
        website: webEl.value,
        avatar: pendingAvatar
      });
      if (!updated) {
        toast('Could not save profile', 'error');
        return;
      }
      toast('Profile updated and saved!', 'success');
      setTimeout(() => { window.location.href = 'profile.html'; }, 450);
    } catch (err) {
      toast(err.message || 'Could not update profile', 'error');
    }
  });
});
