/* ==========================================================================
   SocialVerse — Shared UI Utilities, App Shell, Post Cards, Modals & Stories
   ========================================================================== */

window.SVUI = (() => {
  const { icon, logoMark } = window.SVIcons;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function timeAgo(ts) {
    const ms = typeof ts === 'number' ? ts : new Date(ts).getTime();
    const diff = Math.max(1, Math.floor((Date.now() - (ms || Date.now())) / 1000));
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    const d = Math.floor(diff / 86400);
    return d === 1 ? '1d ago' : `${d}d ago`;
  }

  // ---- Theme ----
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
      btn.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
      btn.setAttribute('title', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    });
  }

  // ---- Unregister any stale service workers left on this origin ----
  function cleanupStaleServiceWorkers() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(registrations => {
        registrations.forEach(reg => reg.unregister().catch(() => {}));
      }).catch(() => {});
    }
  }

  function initTheme() {
    cleanupStaleServiceWorkers();
    applyTheme(window.SVApi.getTheme());
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-theme-toggle]');
      if (!btn) return;
      const next = window.SVApi.getTheme() === 'dark' ? 'light' : 'dark';
      window.SVApi.setTheme(next);
      applyTheme(next);
      toast(`Switched to ${next} theme`, 'info');
    });
  }

  // ---- Page Loader ----
  function mountLoader() {
    const bar = document.createElement('div');
    bar.className = 'sv-page-loader';
    document.body.prepend(bar);
    setTimeout(() => bar.remove(), 450);
  }

  // ---- Toasts ----
  function ensureToastStack() {
    let stack = document.getElementById('sv-toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'sv-toast-stack';
      stack.className = 'sv-toast-stack';
      document.body.appendChild(stack);
    }
    return stack;
  }

  function toast(message, type = 'info') {
    const stack = ensureToastStack();
    const el = document.createElement('div');
    el.className = `sv-toast ${type}`;
    const ic = type === 'success' ? 'check' : type === 'error' ? 'info' : 'sparkles';
    el.innerHTML = `${icon(ic)}<span>${esc(message)}</span>`;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 220ms ease';
      setTimeout(() => el.remove(), 240);
    }, 2800);
  }

  // ---- Shared App Shell (renders logos, sidebar & nav immediately on frame 0) ----
  function renderAppShell(activePage) {
    if (window.SVApi.preloadSessionCache) {
      window.SVApi.preloadSessionCache();
    }
    const me = window.SVApi.getCurrentUser();
    const counts = window.SVApi.getUnreadCounts();
    const theme = window.SVApi.getTheme();
    const displayName = me ? me.name : 'Loading...';
    const displayHandle = me ? `@${me.handle}` : '';
    const displayAvatar = me ? me.avatar : window.SVApi.makeInitialsAvatar('SV');

    const navItems = [
      { id: 'home', href: 'home.html', label: 'Home', ic: 'home' },
      { id: 'explore', href: 'explore.html', label: 'Explore', ic: 'compass' },
      { id: 'search', href: 'search.html', label: 'Search', ic: 'search' },
      { id: 'messages', href: 'messages.html', label: 'Messages', ic: 'message', badge: counts.messages },
      { id: 'notifications', href: 'notifications.html', label: 'Notifications', ic: 'bell', badge: counts.notifications },
      { id: 'saved', href: 'saved.html', label: 'Saved', ic: 'bookmark' },
      { id: 'profile', href: 'profile.html', label: 'Profile', ic: 'user' },
      { id: 'settings', href: 'settings.html', label: 'Settings', ic: 'settings' }
    ];

    const sidebarHTML = `
      <aside class="sv-sidebar" aria-label="Main navigation">
        <a href="home.html" class="sv-brand">
          <span class="sv-brand-mark">${logoMark()}</span>
          <span class="sv-brand-text">Social<span class="text-gradient">Verse</span></span>
        </a>
        <nav class="sv-nav-list">
          ${navItems.map(n => `
            <a href="${n.href}" class="sv-nav-link ${activePage === n.id ? 'active' : ''}">
              ${icon(n.ic)}
              <span class="sv-nav-label">${n.label}</span>
              ${n.badge ? `<span class="sv-nav-badge" data-badge="${n.id}">${n.badge}</span>` : ''}
            </a>
          `).join('')}
        </nav>
        <a href="create-post.html" class="sv-btn sv-btn-primary sv-sidebar-cta">
          ${icon('plusSquare')}
          <span class="sv-sidebar-cta-label">Create Post</span>
        </a>
        <div class="sv-sidebar-footer">
          <button type="button" class="sv-nav-link" data-theme-toggle title="Toggle theme">
            ${icon(theme === 'dark' ? 'sun' : 'moon')}
            <span class="sv-nav-label">${theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </button>
          <a href="profile.html" class="sv-sidebar-user">
            <img src="${esc(displayAvatar)}" alt="${esc(displayName)}" decoding="async" />
            <div class="sv-sidebar-user-meta">
              <span class="sv-sidebar-user-name truncate">${esc(displayName)}</span>
              <span class="sv-sidebar-user-handle truncate">${esc(displayHandle)}</span>
            </div>
          </a>
        </div>
      </aside>
    `;

    const mobileHeaderHTML = `
      <header class="sv-mobile-header">
        <a href="home.html" class="sv-brand">
          <span class="sv-brand-mark">${logoMark()}</span>
          <span>Social<span class="text-gradient">Verse</span></span>
        </a>
        <div class="sv-mobile-actions">
          <a href="search.html" class="sv-icon-btn" aria-label="Search">${icon('search')}</a>
          <a href="notifications.html" class="sv-icon-btn" aria-label="Notifications">
            ${icon('bell')}
            ${counts.notifications ? '<span class="sv-bottom-dot" style="top:7px;right:7px;"></span>' : ''}
          </a>
          <button type="button" class="sv-icon-btn" data-theme-toggle aria-label="Toggle theme">
            ${icon(theme === 'dark' ? 'sun' : 'moon')}
          </button>
        </div>
      </header>
    `;

    const bottomNavHTML = `
      <nav class="sv-bottom-nav" aria-label="Mobile navigation">
        <a href="home.html" class="sv-bottom-link ${activePage === 'home' ? 'active' : ''}">${icon('home')}<span>Home</span></a>
        <a href="explore.html" class="sv-bottom-link ${activePage === 'explore' ? 'active' : ''}">${icon('compass')}<span>Explore</span></a>
        <a href="create-post.html" class="sv-bottom-link create-btn" aria-label="Create post">${icon('plus')}</a>
        <a href="messages.html" class="sv-bottom-link ${activePage === 'messages' ? 'active' : ''}">
          ${icon('message')}
          <span>Chat</span>
          ${counts.messages ? '<span class="sv-bottom-dot"></span>' : ''}
        </a>
        <a href="profile.html" class="sv-bottom-link ${activePage === 'profile' ? 'active' : ''}">${icon('user')}<span>Profile</span></a>
      </nav>
    `;

    const shellMount = document.getElementById('sv-shell-mount');
    if (shellMount) {
      shellMount.innerHTML = sidebarHTML;
    }
    const mobileMount = document.getElementById('sv-mobile-header-mount');
    if (mobileMount) {
      mobileMount.innerHTML = mobileHeaderHTML;
    }
    const bottomMount = document.getElementById('sv-bottom-nav-mount');
    if (bottomMount) {
      bottomMount.innerHTML = bottomNavHTML;
    }
    // Keep sidebar theme button label in sync
    document.addEventListener('click', e => {
      if (e.target.closest('[data-theme-toggle]')) {
        setTimeout(() => {
          const next = window.SVApi.getTheme();
          document.querySelectorAll('.sv-sidebar [data-theme-toggle]').forEach(btn => {
            btn.innerHTML = `${icon(next === 'dark' ? 'sun' : 'moon')}<span class="sv-nav-label">${next === 'dark' ? 'Light mode' : 'Dark mode'}</span>`;
          });
        }, 10);
      }
    });

    // Update mode badges when connected to live Supabase account
    const isLive = window.SVApi.isRealAuth();
    document.querySelectorAll('[data-mode-badge]').forEach(el => {
      if (isLive) {
        el.textContent = el.dataset.liveText || 'Connected • Supabase';
        el.classList.remove('sv-badge-demo');
        el.classList.add('sv-badge-neutral');
      } else {
        el.textContent = el.dataset.demoText || 'Demo Mode';
      }
    });
    if (isLive) {
      document.querySelectorAll('.sv-chat-demo-banner').forEach(el => {
        el.textContent = 'Encrypted Supabase session • Consent-based private messaging with RLS enabled.';
      });
    }
  }

  // ---- Post Card HTML ----
  function renderPostCard(post) {
    const author = post.author || window.SVApi.getUserById(post.authorId) || window.SVApi.getCurrentUser();
    const isSample = Boolean(post.isSample);
    const hashtagsHTML = (post.hashtags || []).map(tag =>
      `<a href="search.html?q=${encodeURIComponent('#' + tag)}" class="sv-hashtag">#${esc(tag)}</a>`
    ).join(' ');
    const commentsPreview = (post.comments || []).slice(-2).map(c => {
      const cu = c.user || window.SVApi.getUserById(c.userId);
      return `<div><strong>@${esc(cu ? cu.handle : 'user')}</strong>${esc(c.text)}</div>`;
    }).join('');
    const authorHref = isSample
      ? `profile.html?sample=${encodeURIComponent(author.handle)}`
      : `profile.html?user=${encodeURIComponent(author.handle)}`;
    const authorStart = `<a href="${authorHref}" class="sv-post-author">`;
    const authorEnd = `</a>`;

    return `
      <article class="sv-post sv-animate-in" data-post-id="${esc(post.id)}">
        <div class="sv-post-header">
          ${authorStart}
            <img class="sv-avatar" src="${esc(author.avatar)}" alt="${esc(author.name)}" />
            <div style="min-width:0;">
              <div class="sv-post-author-name">
                <span class="truncate">${esc(author.name)}</span>
                ${!isSample && author.verified ? `<span class="sv-verified" title="Verified">${icon('verified')}</span>` : ''}
                ${isSample ? `<span class="sv-sample-tag">Sample Content</span>` : ''}
              </div>
              <div class="sv-post-meta">
                <span>@${esc(author.handle)}</span>
                <span>•</span>
                <span>${timeAgo(post.createdAt)}</span>
              </div>
            </div>
          ${authorEnd}
          <a href="explore.html?category=${encodeURIComponent(post.category)}" class="sv-post-cat-pill">${esc(post.category)}</a>
        </div>

        <div class="sv-post-media" data-dbl-like="${esc(post.id)}" title="Double-click to like or click to view details">
          <img src="${esc(post.image)}" alt="${esc(post.caption.slice(0, 70))}" loading="lazy" decoding="async" />
          <div class="sv-heart-burst" aria-hidden="true">${icon('heartFilled')}</div>
        </div>

        <div class="sv-post-actions">
          <div class="sv-post-actions-left">
            <button type="button" class="sv-action-btn ${post.likedByMe ? 'liked' : ''}" data-like-btn="${esc(post.id)}" aria-label="Like post">
              ${icon(post.likedByMe ? 'heartFilled' : 'heart')}
              <span data-like-count="${esc(post.id)}">${post.likes}</span>
            </button>
            <button type="button" class="sv-action-btn" data-open-post="${esc(post.id)}" aria-label="View comments">
              ${icon('comment')}
              <span data-comment-count="${esc(post.id)}">${(post.comments || []).length}</span>
            </button>
            <button type="button" class="sv-action-btn" data-share-btn="${esc(post.id)}" aria-label="Share post">
              ${icon('share')}
            </button>
          </div>
          <button type="button" class="sv-action-btn ${post.bookmarkedByMe ? 'bookmarked' : ''}" data-bookmark-btn="${esc(post.id)}" aria-label="Save post">
            ${icon(post.bookmarkedByMe ? 'bookmarkFilled' : 'bookmark')}
          </button>
        </div>

        <div class="sv-post-body">
          <p class="sv-post-caption">
            <a href="profile.html?user=${encodeURIComponent(author.handle)}" class="author-handle">@${esc(author.handle)}</a>
            ${esc(post.caption)} ${hashtagsHTML}
          </p>
          ${(post.comments || []).length > 2 ? `<button type="button" class="text-muted" style="font-size:0.83rem;margin-top:4px;" data-open-post="${esc(post.id)}">View all ${post.comments.length} comments</button>` : ''}
          <div class="sv-post-comments-preview" data-comments-preview="${esc(post.id)}">${commentsPreview}</div>
          <form class="sv-post-comment-form" data-comment-form="${esc(post.id)}">
            <input type="text" id="comment-${esc(post.id)}" name="comment-${esc(post.id)}" placeholder="Add a comment..." maxlength="240" aria-label="Add a comment" />
            <button type="submit">Post</button>
          </form>
        </div>
      </article>
    `;
  }

  // ---- Post Detail Modal ----
  function ensurePostModal() {
    let backdrop = document.getElementById('sv-post-modal-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'sv-post-modal-backdrop';
      backdrop.className = 'sv-modal-backdrop';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.innerHTML = `<div class="sv-modal" id="sv-post-modal-body"></div>`;
      backdrop.addEventListener('click', e => {
        if (e.target === backdrop) closePostModal();
      });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape') closePostModal();
      });
      document.body.appendChild(backdrop);
    }
    return backdrop;
  }

  function openPostModal(postId) {
    const post = window.SVApi.getPostById(postId);
    if (!post) return;
    const isSample = Boolean(post.isSample);
    const author = post.author || window.SVApi.getUserById(post.authorId) || window.SVApi.getCurrentUser();
    const me = window.SVApi.getCurrentUser();
    const isMine = !isSample && me && post.authorId === me.id;
    const backdrop = ensurePostModal();
    const body = document.getElementById('sv-post-modal-body');

    const hashtagsHTML = (post.hashtags || []).map(tag =>
      `<a href="search.html?q=${encodeURIComponent('#' + tag)}" class="sv-hashtag">#${esc(tag)}</a>`
    ).join(' ');

    const commentsHTML = (post.comments || []).length
      ? post.comments.map(c => {
          const cu = c.user || window.SVApi.getUserById(c.userId);
          return `
            <div class="sv-comment-item">
              <img src="${esc(cu ? cu.avatar : me.avatar)}" alt="${esc(cu ? cu.name : 'User')}" />
              <div>
                <div><strong>@${esc(cu ? cu.handle : 'user')}</strong> ${esc(c.text)}</div>
                <div class="text-muted" style="font-size:0.74rem;margin-top:2px;">${timeAgo(c.createdAt)}</div>
              </div>
            </div>
          `;
        }).join('')
      : `<div class="text-muted" style="font-size:0.88rem;text-align:center;padding:20px 0;">No comments yet. Start the conversation!</div>`;

    const authorOpen = isSample ? `<div class="sv-post-author">` : `<a href="profile.html?user=${encodeURIComponent(author.handle)}" class="sv-post-author">`;
    const authorClose = isSample ? `</div>` : `</a>`;

    body.innerHTML = `
      <button type="button" class="sv-modal-close" data-close-modal aria-label="Close">${icon('x')}</button>
      <div class="sv-post-modal-grid">
        <div class="sv-post-modal-image">
          <img src="${esc(post.image)}" alt="${esc(post.caption.slice(0, 70))}" />
        </div>
        <div class="sv-post-modal-side">
          <div class="sv-post-header" style="border-bottom:1px solid var(--border-subtle);">
            ${authorOpen}
              <img class="sv-avatar sv-avatar-sm" src="${esc(author.avatar)}" alt="${esc(author.name)}" />
              <div>
                <div class="sv-post-author-name">${esc(author.name)} ${!isSample && author.verified ? `<span class="sv-verified">${icon('verified')}</span>` : ''} ${isSample ? `<span class="sv-sample-tag">Sample Content</span>` : ''}</div>
                <div class="sv-post-meta">@${esc(author.handle)} • ${timeAgo(post.createdAt)}</div>
              </div>
            ${authorClose}
            <span class="sv-post-cat-pill">${esc(post.category)}</span>
          </div>
          <div style="padding:14px 16px;border-bottom:1px solid var(--border-subtle);font-size:0.92rem;">
            ${esc(post.caption)} ${hashtagsHTML}
            ${isMine ? `
              <div class="flex gap-2" style="margin-top:12px;">
                <a href="create-post.html?edit=${encodeURIComponent(post.id)}" class="sv-btn sv-btn-secondary sv-btn-sm">${icon('edit')} Edit</a>
                <button type="button" class="sv-btn sv-btn-danger sv-btn-sm" data-delete-post="${esc(post.id)}">${icon('trash')} Delete</button>
              </div>
            ` : ''}
          </div>
          <div class="sv-post-modal-comments" id="sv-modal-comments-list">${commentsHTML}</div>
          <div style="padding:10px 14px;border-top:1px solid var(--border-subtle);">
            <div class="flex items-center justify-between" style="margin-bottom:6px;">
              <div class="flex items-center gap-2">
                <button type="button" class="sv-action-btn ${post.likedByMe ? 'liked' : ''}" data-like-btn="${esc(post.id)}">
                  ${icon(post.likedByMe ? 'heartFilled' : 'heart')}
                  <span data-like-count="${esc(post.id)}">${post.likes}</span>
                </button>
                <button type="button" class="sv-action-btn" data-share-btn="${esc(post.id)}" aria-label="Share post">${icon('share')}</button>
              </div>
              <button type="button" class="sv-action-btn ${post.bookmarkedByMe ? 'bookmarked' : ''}" data-bookmark-btn="${esc(post.id)}" aria-label="Save post">
                ${icon(post.bookmarkedByMe ? 'bookmarkFilled' : 'bookmark')}
              </button>
            </div>
            <form class="sv-post-comment-form" data-modal-comment-form="${esc(post.id)}" style="margin-top:4px;padding-top:8px;">
              <input type="text" id="modal-comment-${esc(post.id)}" name="modal-comment-${esc(post.id)}" placeholder="Write a comment..." maxlength="240" aria-label="Write a comment" />
              <button type="submit">Post</button>
            </form>
          </div>
        </div>
      </div>
    `;

    backdrop.classList.add('open');
    document.body.classList.add('no-scroll');
  }

  function closePostModal() {
    const backdrop = document.getElementById('sv-post-modal-backdrop');
    if (backdrop) {
      backdrop.classList.remove('open');
      document.body.classList.remove('no-scroll');
    }
  }

  // ---- Story Viewer ----
  let storyTimer = null;
  let activeStoryIndex = 0;

  function ensureStoryViewer() {
    let el = document.getElementById('sv-story-viewer');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sv-story-viewer';
      el.className = 'sv-story-viewer';
      el.innerHTML = `
        <button type="button" class="sv-story-nav-btn prev" data-story-prev aria-label="Previous story">${icon('chevronLeft')}</button>
        <div class="sv-story-frame" id="sv-story-frame"></div>
        <button type="button" class="sv-story-nav-btn next" data-story-next aria-label="Next story">${icon('chevronRight')}</button>
      `;
      el.addEventListener('click', e => {
        if (e.target === el) closeStoryViewer();
        if (e.target.closest('[data-story-close]')) closeStoryViewer();
        if (e.target.closest('[data-story-prev]')) stepStory(-1);
        if (e.target.closest('[data-story-next]')) stepStory(1);
      });
      document.body.appendChild(el);
    }
    return el;
  }

  function renderStoryFrame() {
    const stories = window.SVApi.getStories();
    const story = stories[activeStoryIndex];
    if (!story) return closeStoryViewer();
    const user = window.SVApi.getUserById(story.userId);
    window.SVApi.markStorySeen(story.id);
    const storyRing = document.querySelector(`[data-story-id="${story.id}"] .sv-story-ring`);
    if (storyRing) storyRing.classList.add('seen');

    const frame = document.getElementById('sv-story-frame');
    frame.innerHTML = `
      <img class="story-photo" src="${esc(story.image)}" alt="${esc(story.caption)}" />
      <div class="sv-story-overlay-top">
        <div class="sv-story-progress">
          ${stories.map((_, idx) => `
            <div class="sv-story-progress-seg ${idx < activeStoryIndex ? 'done' : ''}">
              <div class="sv-story-progress-fill" ${idx === activeStoryIndex ? 'id="sv-story-active-fill"' : ''}></div>
            </div>
          `).join('')}
        </div>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <img src="${esc(user ? user.avatar : '')}" alt="${esc(user ? user.name : '')}" class="sv-avatar sv-avatar-sm" style="border:2px solid #fff;" />
            <div>
              <div style="font-size:0.9rem;font-weight:700;">${esc(user ? user.name : '')}</div>
              <div style="font-size:0.74rem;opacity:0.8;">${esc(story.timestamp)}</div>
            </div>
          </div>
          <button type="button" class="sv-icon-btn" style="color:#fff;" data-story-close aria-label="Close story">${icon('x')}</button>
        </div>
      </div>
      <div class="sv-story-overlay-bottom">
        <p style="font-size:0.95rem;font-weight:500;">${esc(story.caption)}</p>
      </div>
    `;

    clearInterval(storyTimer);
    let pct = 0;
    const fill = document.getElementById('sv-story-active-fill');
    storyTimer = setInterval(() => {
      pct += 2;
      if (fill) fill.style.width = `${Math.min(100, pct)}%`;
      if (pct >= 100) {
        if (activeStoryIndex < stories.length - 1) stepStory(1);
        else closeStoryViewer();
      }
    }, 100);
  }

  function openStoryViewer(storyId) {
    const stories = window.SVApi.getStories();
    const idx = stories.findIndex(s => s.id === storyId);
    activeStoryIndex = idx >= 0 ? idx : 0;
    const viewer = ensureStoryViewer();
    viewer.classList.add('open');
    document.body.classList.add('no-scroll');
    renderStoryFrame();
  }

  function stepStory(delta) {
    const stories = window.SVApi.getStories();
    const next = activeStoryIndex + delta;
    if (next < 0) activeStoryIndex = 0;
    else if (next >= stories.length) {
      closeStoryViewer();
      return;
    } else activeStoryIndex = next;
    renderStoryFrame();
  }

  function closeStoryViewer() {
    clearInterval(storyTimer);
    const viewer = document.getElementById('sv-story-viewer');
    if (viewer) {
      viewer.classList.remove('open');
      document.body.classList.remove('no-scroll');
    }
  }

  // ---- Global Delegated Post Interactions ----
  function syncLikeUI(post) {
    document.querySelectorAll(`[data-like-btn="${post.id}"]`).forEach(btn => {
      btn.classList.toggle('liked', post.likedByMe);
      btn.innerHTML = `${icon(post.likedByMe ? 'heartFilled' : 'heart')}<span data-like-count="${esc(post.id)}">${post.likes}</span>`;
    });
  }

  function syncBookmarkUI(post) {
    document.querySelectorAll(`[data-bookmark-btn="${post.id}"]`).forEach(btn => {
      btn.classList.toggle('bookmarked', post.bookmarkedByMe);
      btn.innerHTML = icon(post.bookmarkedByMe ? 'bookmarkFilled' : 'bookmark');
    });
  }

  function bindGlobalEvents() {
    let lastTapTime = 0;
    let lastTapId = null;

    document.addEventListener('click', e => {
      // Close modal
      if (e.target.closest('[data-close-modal]')) {
        closePostModal();
        return;
      }

      // Like button
      const likeBtn = e.target.closest('[data-like-btn]');
      if (likeBtn) {
        const post = window.SVApi.toggleLike(likeBtn.dataset.likeBtn);
        if (post) syncLikeUI(post);
        return;
      }

      // Bookmark button
      const bmBtn = e.target.closest('[data-bookmark-btn]');
      if (bmBtn) {
        const post = window.SVApi.toggleBookmark(bmBtn.dataset.bookmarkBtn);
        if (post) {
          syncBookmarkUI(post);
          toast(post.bookmarkedByMe ? 'Saved to your collection' : 'Removed from saved', 'info');
          document.dispatchEvent(new CustomEvent('sv:post-updated', { detail: { post } }));
        }
        return;
      }

      // Share button
      const shareBtn = e.target.closest('[data-share-btn]');
      if (shareBtn) {
        const url = `${window.location.origin}${window.location.pathname.replace(/[^/]*$/, '')}explore.html?post=${encodeURIComponent(shareBtn.dataset.shareBtn)}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).catch(() => {});
        }
        toast('Post link copied to clipboard', 'success');
        return;
      }

      // Delete post
      const delBtn = e.target.closest('[data-delete-post]');
      if (delBtn) {
        const id = delBtn.dataset.deletePost;
        window.SVApi.deletePost(id);
        closePostModal();
        document.querySelectorAll(`[data-post-id="${id}"]`).forEach(el => el.remove());
        toast('Post deleted', 'success');
        document.dispatchEvent(new CustomEvent('sv:post-deleted', { detail: { id } }));
        return;
      }

      // Open post modal directly
      const openBtn = e.target.closest('[data-open-post]');
      if (openBtn) {
        openPostModal(openBtn.dataset.openPost);
        return;
      }

      // Media click vs double-click to like
      const media = e.target.closest('[data-dbl-like]');
      if (media) {
        const id = media.dataset.dblLike;
        const now = Date.now();
        if (lastTapId === id && now - lastTapTime < 280) {
          const post = window.SVApi.setLikeTrue(id);
          if (post) syncLikeUI(post);
          const burst = media.querySelector('.sv-heart-burst');
          if (burst) {
            burst.classList.remove('pop');
            void burst.offsetWidth;
            burst.classList.add('pop');
          }
          lastTapTime = 0;
          lastTapId = null;
        } else {
          lastTapTime = now;
          lastTapId = id;
          setTimeout(() => {
            if (lastTapId === id && Date.now() - lastTapTime >= 270) {
              openPostModal(id);
              lastTapId = null;
            }
          }, 290);
        }
        return;
      }

      // Story trigger
      const storyBtn = e.target.closest('[data-story-id]');
      if (storyBtn) {
        openStoryViewer(storyBtn.dataset.storyId);
        return;
      }

      // Follow button (waits for real Supabase response for accurate pending/accepted state)
      const followBtn = e.target.closest('[data-follow-btn]');
      if (followBtn) {
        const uid = followBtn.dataset.followBtn;
        if (followBtn.disabled) return;
        followBtn.disabled = true;
        window.SVApi.toggleFollowAsync(uid)
          .then(res => {
            const label = res.followStatus === 'accepted'
              ? 'Following'
              : res.followStatus === 'pending'
                ? 'Requested'
                : 'Follow';
            document.querySelectorAll(`[data-follow-btn="${uid}"]`).forEach(b => {
              b.classList.toggle('following', res.followStatus !== 'none');
              b.classList.toggle('sv-btn-primary', res.followStatus === 'none');
              b.classList.toggle('sv-btn-secondary', res.followStatus !== 'none');
              b.textContent = label;
              b.disabled = false;
            });
            const msg = res.followStatus === 'accepted'
              ? 'Now following'
              : res.followStatus === 'pending'
                ? 'Follow request sent (private account)'
                : 'Unfollowed / request cancelled';
            toast(msg, 'info');
          })
          .catch(err => {
            followBtn.disabled = false;
            toast(err.message || 'Could not update follow status', 'error');
          });
      }
    });

    // Comment submission (feed card & modal)
    document.addEventListener('submit', e => {
      const feedForm = e.target.closest('[data-comment-form]');
      if (feedForm) {
        e.preventDefault();
        const postId = feedForm.dataset.commentForm;
        const input = feedForm.querySelector('input');
        const res = window.SVApi.addComment(postId, input.value);
        if (!res) return;
        input.value = '';
        const me = window.SVApi.getCurrentUser();
        const preview = document.querySelector(`[data-comments-preview="${postId}"]`);
        if (preview) {
          preview.innerHTML += `<div><strong>@${esc(me.handle)}</strong>${esc(res.comment.text)}</div>`;
        }
        document.querySelectorAll(`[data-comment-count="${postId}"]`).forEach(span => {
          span.textContent = res.post.comments.length;
        });
        toast('Comment posted', 'success');
        return;
      }

      const modalForm = e.target.closest('[data-modal-comment-form]');
      if (modalForm) {
        e.preventDefault();
        const postId = modalForm.dataset.modalCommentForm;
        const input = modalForm.querySelector('input');
        const res = window.SVApi.addComment(postId, input.value);
        if (!res) return;
        input.value = '';
        openPostModal(postId);
        document.querySelectorAll(`[data-comment-count="${postId}"]`).forEach(span => {
          span.textContent = res.post.comments.length;
        });
        toast('Comment posted', 'success');
      }
    });
  }

  function initApp(activePage) {
    mountLoader();
    initTheme();
    if (activePage) renderAppShell(activePage);
    bindGlobalEvents();
  }

  return {
    esc,
    timeAgo,
    initTheme,
    initApp,
    mountLoader,
    toast,
    renderPostCard,
    openPostModal,
    closePostModal,
    openStoryViewer,
    closeStoryViewer
  };
})();
