/* ==========================================================================
   SocialVerse — Saved Posts Page (saved.html)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  window.SVUI.initApp('saved');
  await window.SVApi.ready();
  const { esc } = window.SVUI;
  const { icon } = window.SVIcons;

  const gridMount = document.getElementById('saved-grid');
  const countEl = document.getElementById('saved-count');

  function render() {
    const saved = window.SVApi.getPosts().filter(p => p.bookmarkedByMe);
    countEl.textContent = `${saved.length} saved post${saved.length === 1 ? '' : 's'}`;
    if (!saved.length) {
      gridMount.innerHTML = `
        <div class="sv-empty" style="grid-column:1/-1;">
          <div class="sv-empty-icon">${icon('bookmark')}</div>
          <h3>Your saved collection is empty</h3>
          <p>Tap the bookmark icon on any post in your feed or Explore to save it here for later.</p>
          <a href="explore.html" class="sv-btn sv-btn-primary">Discover Posts</a>
        </div>
      `;
      return;
    }
    gridMount.innerHTML = saved.map(p => {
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

  document.addEventListener('sv:post-updated', render);
  document.addEventListener('sv:post-deleted', render);
  render();
});
