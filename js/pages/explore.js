/* ==========================================================================
   SocialVerse — Explore Page (explore.html)
   Responsive photography grid with category filtering & post detail modal.
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  window.SVUI.initApp('explore');
  await window.SVApi.ready();
  const { esc, openPostModal } = window.SVUI;
  const { icon } = window.SVIcons;

  const params = new URLSearchParams(window.location.search);
  let activeCategory = params.get('category') || 'All';
  const openPostParam = params.get('post');

  const chipsMount = document.getElementById('explore-chips');
  const gridMount = document.getElementById('explore-grid');
  const countEl = document.getElementById('explore-count');

  function renderChips() {
    const cats = ['All', ...window.SVSeedData.CATEGORIES];
    chipsMount.innerHTML = cats.map(c => `
      <button type="button" class="sv-chip ${activeCategory === c ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>
    `).join('');
  }

  function renderGrid() {
    const posts = window.SVApi.getPosts().filter(p => activeCategory === 'All' || p.category === activeCategory);
    countEl.textContent = `${posts.length} photo${posts.length === 1 ? '' : 's'}`;
    if (!posts.length) {
      gridMount.innerHTML = `<div class="sv-empty" style="grid-column:1/-1;"><p>No posts found in this category.</p></div>`;
      return;
    }
    gridMount.innerHTML = posts.map(p => {
      const u = p.author || window.SVApi.getUserById(p.authorId);
      return `
        <div class="sv-explore-tile" data-open-post="${esc(p.id)}" role="button" tabindex="0" aria-label="Open post by ${esc(u ? u.name : '')}">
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

  chipsMount.addEventListener('click', e => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    activeCategory = btn.dataset.cat;
    renderChips();
    renderGrid();
  });

  document.addEventListener('sv:post-deleted', renderGrid);

  renderChips();
  renderGrid();

  if (openPostParam) {
    openPostModal(openPostParam);
  }
});
