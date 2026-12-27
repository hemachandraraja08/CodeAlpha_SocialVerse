/* ==========================================================================
   SocialVerse — Create / Edit / Delete Post Page (create-post.html)
   Drag-and-drop image upload, validation, live preview, publish/edit/delete.
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  window.SVUI.initApp('create-post');
  await window.SVApi.ready();
  const { esc, toast } = window.SVUI;
  const { icon } = window.SVIcons;

  const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

  const params = new URLSearchParams(window.location.search);
  const editId = params.get('edit');
  const existingPost = editId ? window.SVApi.getPostById(editId) : null;

  const headingEl = document.getElementById('create-heading');
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('post-file-input');
  const previewWrap = document.getElementById('image-preview-wrap');
  const captionEl = document.getElementById('post-caption');
  const tagsEl = document.getElementById('post-hashtags');
  const catEl = document.getElementById('post-category');
  const form = document.getElementById('create-post-form');
  const publishBtn = document.getElementById('publish-btn');
  const deleteBtn = document.getElementById('delete-post-btn');
  const errEl = document.getElementById('upload-error');
  const myPostsList = document.getElementById('my-posts-list');

  let imageDataUrl = existingPost ? existingPost.image : null;
  let pendingFile = null;

  function renderPreview() {
    if (!imageDataUrl) {
      previewWrap.style.display = 'none';
      dropzone.style.display = 'block';
      return;
    }
    dropzone.style.display = 'none';
    previewWrap.style.display = 'block';
    previewWrap.innerHTML = `
      <div class="sv-dropzone-preview">
        <img src="${esc(imageDataUrl)}" alt="Post preview" />
        <button type="button" class="remove-btn" id="remove-image-btn">${icon('x')} Remove</button>
      </div>
    `;
    document.getElementById('remove-image-btn').addEventListener('click', () => {
      imageDataUrl = null;
      fileInput.value = '';
      renderPreview();
    });
  }

  function handleFile(file) {
    errEl.textContent = '';
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      errEl.textContent = 'Invalid file type. Please upload JPG, PNG, WebP, or GIF.';
      toast('Unsupported image format', 'error');
      return;
    }
    if (file.size > MAX_BYTES) {
      errEl.textContent = 'File is too large. Maximum allowed size is 5 MB.';
      toast('Image exceeds 5 MB limit', 'error');
      return;
    }
    pendingFile = file;
    const reader = new FileReader();
    reader.onload = ev => {
      imageDataUrl = ev.target.result;
      renderPreview();
    };
    reader.readAsDataURL(file);
  }

  dropzone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => handleFile(fileInput.files[0]));

  ['dragenter', 'dragover'].forEach(evt => {
    dropzone.addEventListener(evt, e => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });
  });
  ['dragleave', 'drop'].forEach(evt => {
    dropzone.addEventListener(evt, e => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
    });
  });
  dropzone.addEventListener('drop', e => {
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFile(file);
  });

  if (existingPost) {
    headingEl.textContent = 'Edit Post';
    captionEl.value = existingPost.caption;
    tagsEl.value = (existingPost.hashtags || []).map(h => '#' + h).join(' ');
    catEl.value = existingPost.category;
    publishBtn.textContent = 'Save Changes';
    deleteBtn.style.display = 'inline-flex';
    deleteBtn.addEventListener('click', () => {
      window.SVApi.deletePost(existingPost.id);
      toast('Post deleted', 'success');
      setTimeout(() => { window.location.href = 'profile.html'; }, 400);
    });
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    errEl.textContent = '';
    if (!imageDataUrl) {
      errEl.textContent = 'Please upload a photo before publishing.';
      toast('Add a photo first', 'error');
      return;
    }
    const caption = captionEl.value.trim();
    if (!caption) {
      toast('Please write a caption for your post', 'error');
      captionEl.focus();
      return;
    }
    const hashtags = tagsEl.value
      .split(/[\s,]+/)
      .map(t => t.replace(/^#/, '').trim())
      .filter(Boolean)
      .slice(0, 8);

    const origText = publishBtn.textContent;
    publishBtn.disabled = true;
    publishBtn.textContent = existingPost ? 'Saving...' : 'Publishing...';
    try {
      let finalImageUrl = imageDataUrl;
      if (pendingFile && window.SVApi.isRealAuth()) {
        const up = await window.SVApi.uploadImageFile(pendingFile);
        finalImageUrl = up.url;
      }

      if (existingPost) {
        await window.SVApi.updatePostAsync(existingPost.id, {
          image: finalImageUrl,
          caption,
          hashtags,
          category: catEl.value
        });
        toast('Post updated successfully!', 'success');
        setTimeout(() => { window.location.href = 'profile.html'; }, 450);
      } else {
        await window.SVApi.createPostAsync({
          image: finalImageUrl,
          caption,
          hashtags,
          category: catEl.value
        });
        toast(window.SVApi.isRealAuth() ? 'Post published to Supabase!' : 'Demo post published to your feed!', 'success');
        setTimeout(() => { window.location.href = 'home.html'; }, 450);
      }
    } catch (err) {
      errEl.textContent = err.message || 'Could not publish post.';
      toast(err.message || 'Publish failed', 'error');
    } finally {
      publishBtn.disabled = false;
      publishBtn.textContent = origText;
    }
  });

  function renderMyPosts() {
    const me = window.SVApi.getCurrentUser();
    const mine = window.SVApi.getPosts().filter(p => p.authorId === me.id);
    if (!mine.length) {
      myPostsList.innerHTML = `<p class="text-muted" style="font-size:0.88rem;">You haven't published any posts yet.</p>`;
      return;
    }
    myPostsList.innerHTML = mine.map(p => `
      <div class="flex items-center gap-3" style="padding:10px 0;border-bottom:1px solid var(--border-subtle);">
        <img src="${esc(p.image)}" alt="" style="width:54px;height:44px;border-radius:10px;object-fit:cover;flex-shrink:0;" />
        <div style="flex:1;min-width:0;">
          <div class="truncate" style="font-size:0.88rem;font-weight:600;">${esc(p.caption)}</div>
          <div class="text-muted" style="font-size:0.76rem;">${esc(p.category)} • ${p.likes} likes</div>
        </div>
        <a href="create-post.html?edit=${encodeURIComponent(p.id)}" class="sv-icon-btn" title="Edit post">${icon('edit')}</a>
        <button type="button" class="sv-icon-btn" style="color:var(--color-danger);" data-quick-delete="${esc(p.id)}" title="Delete post">${icon('trash')}</button>
      </div>
    `).join('');

    myPostsList.querySelectorAll('[data-quick-delete]').forEach(btn => {
      btn.addEventListener('click', () => {
        window.SVApi.deletePost(btn.dataset.quickDelete);
        toast('Post deleted', 'success');
        renderMyPosts();
      });
    });
  }

  renderPreview();
  renderMyPosts();
});
