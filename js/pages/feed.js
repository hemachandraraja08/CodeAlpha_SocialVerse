/* ==========================================================================
   SocialVerse — Home Feed Page (home.html)
   Stories row, Smart Feed (For You / Following / Selected Interests),
   Posts & Suggested Users rail.
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  window.SVUI.initApp('home');
  await window.SVApi.ready();
  const { esc, renderPostCard } = window.SVUI;
  const { icon } = window.SVIcons;

  let activeTab = 'for-you';
  let activeInterests = new Set(window.SVApi.getInterests());

  const storiesMount = document.getElementById('stories-row');
  const interestChipsMount = document.getElementById('interest-chips');
  const feedListMount = document.getElementById('feed-list');
  const suggestedMount = document.getElementById('suggested-users');

  function renderStories() {
    const stories = window.SVApi.getStories();
    const card = storiesMount.closest('.sv-stories-card');
    if (!stories.length) {
      if (card) card.style.display = 'none';
      return;
    }
    if (card) card.style.display = 'block';
    storiesMount.innerHTML = stories.map(s => {
      const u = s.user || window.SVApi.getUserById(s.userId);
      if (!u) return '';
      return `
        <button type="button" class="sv-story-item" data-story-id="${esc(s.id)}">
          <div class="sv-story-ring ${s.seen ? 'seen' : ''}">
            <img src="${esc(u.avatar)}" alt="${esc(u.name)}" />
          </div>
          <span class="sv-story-name">${esc(u.name.split(' ')[0])}</span>
        </button>
      `;
    }).join('');
  }

  function renderInterestChips() {
    const cats = window.SVSeedData.CATEGORIES;
    interestChipsMount.innerHTML = cats.map(c => `
      <button type="button" class="sv-chip ${activeInterests.has(c) ? 'active' : ''}" data-interest-chip="${esc(c)}">
        ${esc(c)}
      </button>
    `).join('');
  }

  function getFilteredPosts() {
    const posts = window.SVApi.getPosts();
    const me = window.SVApi.getCurrentUser();

    if (activeTab === 'following') {
      const followingIds = new Set(
        window.SVApi.getUsers().filter(u => u.isFollowing).map(u => u.id)
      );
      return posts.filter(p => !p.isSample && (followingIds.has(p.authorId) || (me && p.authorId === me.id)));
    }
    if (activeTab === 'interests') {
      if (activeInterests.size === 0) return posts;
      return posts.filter(p => activeInterests.has(p.category));
    }
    // For You: show real user posts first, then sample posts matching selected interests
    return [...posts].sort((a, b) => {
      if (Boolean(a.isSample) !== Boolean(b.isSample)) return a.isSample ? 1 : -1;
      const aScore = (activeInterests.has(a.category) ? 1 : 0) + (a.createdAt / 1e14);
      const bScore = (activeInterests.has(b.category) ? 1 : 0) + (b.createdAt / 1e14);
      return bScore - aScore;
    });
  }

  function renderFeed() {
    const posts = getFilteredPosts();
    if (!posts.length) {
      feedListMount.innerHTML = `
        <div class="sv-empty">
          <div class="sv-empty-icon">${icon('sparkles')}</div>
          <h3>Your feed is quiet right now</h3>
          <p>Share your first photo or follow creators to see posts in English and Telugu here.</p>
          <div class="flex gap-2" style="justify-content:center;flex-wrap:wrap;">
            <a href="create-post.html" class="sv-btn sv-btn-primary">Create First Post</a>
            <a href="search.html" class="sv-btn sv-btn-secondary">Find Creators</a>
          </div>
        </div>
      `;
      return;
    }
    feedListMount.innerHTML = posts.map(renderPostCard).join('');
  }

  function renderSuggested() {
    const me = window.SVApi.getCurrentUser();
    const realUsers = window.SVApi.getUsers().filter(u => !me || u.id !== me.id);
    const sampleUsers = window.SVApi.getSampleCreators();
    const combined = [...realUsers, ...sampleUsers].slice(0, 6);
    if (!combined.length) {
      suggestedMount.innerHTML = `<p class="text-muted" style="font-size:0.86rem;">No suggestions available right now.</p>`;
      return;
    }
    suggestedMount.innerHTML = combined.map(u => {
      const isSample = Boolean(u.isSample);
      const isF = Boolean(u.isFollowing);
      const status = u.followStatus || (isF ? 'accepted' : 'none');
      const label = status === 'accepted' ? 'Following' : status === 'pending' ? 'Requested' : 'Follow';
      const href = isSample
        ? `profile.html?sample=${encodeURIComponent(u.handle)}`
        : `profile.html?user=${encodeURIComponent(u.handle)}`;
      return `
        <div class="sv-suggestion-item">
          <a href="${href}">
            <img class="sv-avatar" src="${esc(u.avatar)}" alt="${esc(u.name)}" />
          </a>
          <div class="sv-suggestion-meta">
            <a href="${href}">
              <strong class="truncate">${esc(u.name)} ${!isSample && u.verified ? `<span class="sv-verified">${icon('verified')}</span>` : ''}</strong>
              <span class="truncate">@${esc(u.handle)}${isSample ? ' • Sample' : ''}</span>
            </a>
          </div>
          <button type="button" class="sv-btn sv-btn-sm ${status !== 'none' ? 'sv-btn-secondary following' : 'sv-btn-primary'}" data-follow-btn="${esc(u.id)}">
            ${label}
          </button>
        </div>
      `;
    }).join('');
  }

  function renderDynamicTags() {
    const tagsMount = document.getElementById('trending-tags');
    if (!tagsMount) return;
    const counts = new Map();
    window.SVApi.getPosts().forEach(p => {
      (p.hashtags || []).forEach(tag => {
        const key = String(tag).toLowerCase();
        counts.set(key, (counts.get(key) || 0) + 1);
      });
    });
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([tag]) => tag);
    tagsMount.innerHTML = top.map(tag => `<a href="search.html?q=${encodeURIComponent('#' + tag)}" class="sv-chip">#${esc(tag)}</a>`).join('');
  }

  // Feed tab switching (Smart Feed)
  document.querySelectorAll('[data-feed-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.feedTab;
      document.querySelectorAll('[data-feed-tab]').forEach(b => b.classList.toggle('active', b === btn));
      interestChipsMount.style.display = activeTab === 'interests' ? 'flex' : 'none';
      renderFeed();
    });
  });

  // Interest chips toggle
  interestChipsMount.addEventListener('click', e => {
    const chip = e.target.closest('[data-interest-chip]');
    if (!chip) return;
    const cat = chip.dataset.interestChip;
    if (activeInterests.has(cat)) activeInterests.delete(cat);
    else activeInterests.add(cat);
    window.SVApi.setInterests([...activeInterests]);
    chip.classList.toggle('active', activeInterests.has(cat));
    renderFeed();
  });

  // Keep Following tab updated when follow buttons change
  document.addEventListener('sv:follow-changed', () => {
    if (activeTab === 'following') renderFeed();
  });

  renderStories();
  renderInterestChips();
  interestChipsMount.style.display = 'none';
  renderFeed();
  renderSuggested();
  renderDynamicTags();
});
