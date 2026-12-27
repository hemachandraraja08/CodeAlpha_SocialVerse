/* ==========================================================================
   SocialVerse — Search Page (search.html)
   Live search across users, captions, hashtags & category filters.
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  window.SVUI.initApp('search');
  await window.SVApi.ready();
  const { esc } = window.SVUI;
  const { icon } = window.SVIcons;

  const params = new URLSearchParams(window.location.search);
  const input = document.getElementById('search-input');
  const chipsMount = document.getElementById('search-chips');
  const usersSection = document.getElementById('search-users-section');
  const usersMount = document.getElementById('search-users-grid');
  const postsMount = document.getElementById('search-posts-grid');
  const summaryEl = document.getElementById('search-summary');

  let activeCategory = 'All';
  if (params.get('q')) input.value = params.get('q');

  function renderChips() {
    const cats = ['All', ...window.SVSeedData.CATEGORIES];
    chipsMount.innerHTML = cats.map(c => `
      <button type="button" class="sv-chip ${activeCategory === c ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>
    `).join('');
  }

  function runSearch() {
    const raw = input.value.trim().toLowerCase();
    const q = raw.replace(/^#/, '');

    const realUsers = window.SVApi.getUsers();
    const sampleUsers = window.SVApi.getSampleCreators();
    const allUsers = [...realUsers, ...sampleUsers];
    const matchedUsers = q
      ? allUsers.filter(u =>
          u.name.toLowerCase().includes(q) ||
          u.handle.toLowerCase().includes(q) ||
          (u.bio || '').toLowerCase().includes(q))
      : allUsers;

    const matchedPosts = window.SVApi.getPosts().filter(p => {
      const catOk = activeCategory === 'All' || p.category === activeCategory;
      if (!catOk) return false;
      if (!q) return true;
      const author = p.author || window.SVApi.getUserById(p.authorId);
      return (
        p.caption.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.hashtags || []).some(h => h.toLowerCase().includes(q)) ||
        (author && (author.name.toLowerCase().includes(q) || author.handle.toLowerCase().includes(q)))
      );
    });

    summaryEl.textContent = q
      ? `Showing ${matchedUsers.length} creator(s) and ${matchedPosts.length} post(s) for "${input.value.trim()}"`
      : `Browse creators and filter ${matchedPosts.length} posts by category or keyword`;

    usersSection.style.display = matchedUsers.length ? 'block' : 'none';
    usersMount.innerHTML = matchedUsers.map(u => {
      const me = window.SVApi.getCurrentUser();
      const isF = Boolean(u.isFollowing);
      const isSample = Boolean(u.isSample);
      const profileHref = isSample
        ? `profile.html?sample=${encodeURIComponent(u.handle)}`
        : `profile.html?user=${encodeURIComponent(u.handle)}`;
      const btnLabel = u.followStatus === 'pending' ? 'Requested' : isF ? 'Following' : 'Follow';
      return `
        <div class="sv-user-result-card">
          <a href="${profileHref}">
            <img class="sv-avatar" src="${esc(u.avatar)}" alt="${esc(u.name)}" />
          </a>
          <div style="min-width:0;flex:1;">
            <a href="${profileHref}">
              <strong class="flex items-center gap-1 truncate" style="flex-wrap:wrap;">
                ${esc(u.name)}
                ${!isSample && u.verified ? `<span class="sv-verified">${icon('verified')}</span>` : ''}
                ${isSample ? `<span class="sv-sample-tag">Sample Profile</span>` : ''}
              </strong>
              <span class="text-muted truncate" style="display:block;font-size:0.8rem;">@${esc(u.handle)} • ${u.followers || 0} followers</span>
            </a>
          </div>
          ${(!me || u.id !== me.id) ? `
            <button type="button" class="sv-btn sv-btn-sm ${isF || u.followStatus === 'pending' ? 'sv-btn-secondary following' : 'sv-btn-primary'}" data-follow-btn="${esc(u.id)}">
              ${btnLabel}
            </button>
          ` : ''}
        </div>
      `;
    }).join('');

    if (!matchedPosts.length) {
      postsMount.innerHTML = `
        <div class="sv-empty" style="grid-column:1/-1;">
          <div class="sv-empty-icon">${icon('search')}</div>
          <h3>No matching posts</h3>
          <p>Try another keyword, hashtag (like #tokyo or #coffee), or switch the category filter.</p>
        </div>
      `;
      return;
    }

    postsMount.innerHTML = matchedPosts.map(p => {
      const u = p.author || window.SVApi.getUserById(p.authorId);
      return `
        <div class="sv-explore-tile" data-open-post="${esc(p.id)}" role="button" tabindex="0">
          <img src="${esc(p.image)}" alt="${esc(p.caption.slice(0, 60))}" loading="lazy" decoding="async" />
          ${p.isSample ? `<span class="sv-tile-sample-pill">Sample Content</span>` : ''}
          <div class="sv-explore-overlay">
            <span style="font-size:0.78rem;opacity:0.86;">${esc(p.category)} • @${esc(u ? u.handle : '')}</span>
            <div class="sv-explore-overlay-stats">
              <span>${icon('heartFilled')} ${p.likes}</span>
              <span>${icon('comment')} ${(p.comments || []).length}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  input.addEventListener('input', runSearch);
  chipsMount.addEventListener('click', e => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    activeCategory = btn.dataset.cat;
    renderChips();
    runSearch();
  });

  renderChips();
  runSearch();
});
