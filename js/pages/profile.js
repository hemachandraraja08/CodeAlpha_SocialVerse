/* ==========================================================================
   SocialVerse — User Profile Page (profile.html)
   Always fetches fresh profile counts & follow status from Supabase.
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  window.SVUI.initApp('profile');
  await window.SVApi.ready();
  const { esc } = window.SVUI;
  const { icon } = window.SVIcons;

  const params = new URLSearchParams(window.location.search);
  const me = window.SVApi.getCurrentUser();
  const sampleParam = params.get('sample');
  const handleParam = params.get('user');

  let profileData = null;
  if (sampleParam) {
    const sampleUser = window.SVApi.getSampleCreatorByHandle(sampleParam);
    if (sampleUser) {
      const samplePosts = window.SVApi.getPosts({ includeSample: true }).filter(p => p.authorId === sampleUser.id);
      profileData = { user: sampleUser, canViewPosts: true, posts: samplePosts };
    }
  }
  if (!profileData) {
    try {
      profileData = await window.SVApi.fetchFreshProfileAsync(handleParam || me.id);
    } catch {
      profileData = {
        user: handleParam ? window.SVApi.getUserByHandle(handleParam) : me,
        canViewPosts: true,
        posts: []
      };
    }
  }

  let profileUser = profileData.user || me;
  const isSampleProfile = Boolean(profileUser.isSample);
  const isMe = !isSampleProfile && profileUser.id === me.id;
  let activeTab = 'posts';

  const headerMount = document.getElementById('profile-header-mount');
  const gridMount = document.getElementById('profile-grid');
  const savedTabBtn = document.getElementById('profile-tab-saved');

  if (!isMe && savedTabBtn) savedTabBtn.style.display = 'none';

  function followButtonLabel(status) {
    if (status === 'accepted') return 'Following';
    if (status === 'pending') return 'Requested';
    return 'Follow';
  }

  function renderHeader() {
    const freshUser = profileUser;
    const isTestAccount = (freshUser.bio || '').toLowerCase().includes('test account') || (freshUser.handle || '').startsWith('qa_');
    const postsCount = profileData.canViewPosts ? (profileData.posts || []).length : freshUser.postCount || 0;
    const status = freshUser.followStatus || (freshUser.isFollowing ? 'accepted' : 'none');

    headerMount.innerHTML = `
      <div class="sv-profile-cover">
        <img src="${esc(freshUser.cover || 'assets/images/covers/cover-night-peaks.jpg')}" alt="Cover banner" />
      </div>
      <div class="sv-card sv-profile-header-card" style="border-top-left-radius:0;border-top-right-radius:0;border-top:none;">
        <div class="sv-profile-top-row">
          <div class="sv-profile-avatar-ring">
            <img src="${esc(freshUser.avatar)}" alt="${esc(freshUser.name)}" />
          </div>
          <div class="flex gap-2" style="padding-bottom:6px;flex-wrap:wrap;">
            ${isMe ? `
              <a href="edit-profile.html" class="sv-btn sv-btn-secondary sv-btn-sm">${icon('edit')} Edit Profile</a>
              <a href="create-post.html" class="sv-btn sv-btn-primary sv-btn-sm">${icon('plusSquare')} New Post</a>
            ` : `
              <button type="button" class="sv-btn sv-btn-sm ${status !== 'none' ? 'sv-btn-secondary following' : 'sv-btn-primary'}" data-follow-btn="${esc(freshUser.id)}">${followButtonLabel(status)}</button>
              ${isSampleProfile ? '' : `<a href="messages.html?to=${encodeURIComponent(freshUser.id)}&handle=${encodeURIComponent(freshUser.handle)}" class="sv-btn sv-btn-secondary sv-btn-sm">${icon('message')} Message</a>`}
            `}
          </div>
        </div>
        <div style="margin-top:14px;">
          <h1 class="flex items-center gap-2" style="font-size:1.55rem;flex-wrap:wrap;">
            ${esc(freshUser.name)}
            ${!isSampleProfile && freshUser.verified ? `<span class="sv-verified" title="Verified">${icon('verified')}</span>` : ''}
            ${isSampleProfile ? `<span class="sv-sample-tag">Sample Profile</span>` : ''}
            ${isTestAccount && !isSampleProfile ? `<span class="sv-sample-tag">Test Account</span>` : ''}
            ${!isSampleProfile && freshUser.isPrivate ? `<span class="sv-sample-tag">${icon('lock')} Private</span>` : ''}
          </h1>
          <p class="text-muted" style="font-size:0.9rem;margin-top:2px;">@${esc(freshUser.handle)}${freshUser.location ? ` • ${esc(freshUser.location)}` : ''}</p>
          <p style="margin-top:10px;max-width:620px;color:var(--text-secondary);font-size:0.94rem;">${esc(freshUser.bio)}</p>
          ${freshUser.website ? `<p style="margin-top:6px;font-size:0.86rem;"><span class="text-accent">${esc(freshUser.website)}</span></p>` : ''}
        </div>
        <div class="sv-profile-stats">
          <div><strong>${postsCount}</strong> Posts</div>
          <div><strong id="profile-followers-count">${freshUser.followers}</strong> Followers</div>
          <div><strong id="profile-following-count">${freshUser.following}</strong> Following</div>
        </div>
      </div>
    `;
  }

  function renderGrid() {
    if (!isMe && activeTab === 'posts' && !profileData.canViewPosts) {
      gridMount.innerHTML = `
        <div class="sv-empty" style="grid-column:1/-1;">
          <div class="sv-empty-icon">${icon('lock')}</div>
          <h3>This account is private</h3>
          <p>Follow this account and wait for approval to view their posts and stories.</p>
        </div>
      `;
      return;
    }

    const posts = activeTab === 'saved'
      ? window.SVApi.getPosts().filter(p => p.bookmarkedByMe)
      : (profileData.posts || []);

    if (!posts.length) {
      gridMount.innerHTML = `
        <div class="sv-empty" style="grid-column:1/-1;">
          <div class="sv-empty-icon">${icon(activeTab === 'saved' ? 'bookmark' : 'camera')}</div>
          <h3>${activeTab === 'saved' ? 'No saved posts yet' : 'No posts yet'}</h3>
          <p>${activeTab === 'saved' ? 'Bookmark posts from your feed or Explore to find them here.' : 'Share your first photograph on SocialVerse.'}</p>
          ${isMe && activeTab === 'posts' ? '<a href="create-post.html" class="sv-btn sv-btn-primary">Create Post</a>' : ''}
        </div>
      `;
      return;
    }

    gridMount.innerHTML = posts.map(p => `
      <div class="sv-explore-tile" data-open-post="${esc(p.id)}" role="button" tabindex="0">
        <img src="${esc(p.image)}" alt="${esc(p.caption.slice(0, 60))}" loading="lazy" />
        ${p.isSample ? `<span class="sv-tile-sample-pill">Sample Content</span>` : ''}
        <div class="sv-explore-overlay">
          <span style="font-size:0.78rem;opacity:0.86;">${esc(p.category)}</span>
          <div class="sv-explore-overlay-stats">
            <span>${icon('heartFilled')} ${p.likes}</span>
            <span>${icon('comment')} ${(p.comments || []).length}</span>
          </div>
        </div>
      </div>
    `).join('');
  }

  document.querySelectorAll('[data-profile-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.profileTab;
      document.querySelectorAll('[data-profile-tab]').forEach(b => b.classList.toggle('active', b === btn));
      renderGrid();
    });
  });

  document.addEventListener('sv:follow-changed', e => {
    if (e.detail.userId === profileUser.id) {
      profileUser.followers = e.detail.followers;
      profileUser.followStatus = e.detail.followStatus;
      profileUser.isFollowing = e.detail.following;
      const el = document.getElementById('profile-followers-count');
      if (el) el.textContent = e.detail.followers;
    }
  });
  document.addEventListener('sv:post-deleted', e => {
    profileData.posts = (profileData.posts || []).filter(p => p.id !== e.detail.id);
    renderHeader();
    renderGrid();
  });
  document.addEventListener('sv:post-updated', () => {
    if (activeTab === 'saved') renderGrid();
  });

  renderHeader();
  renderGrid();
});
