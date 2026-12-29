/* ==========================================================================
   SocialVerse — Notifications Page (notifications.html)
   Shows real Supabase notifications AND pending Follow Requests with
   Accept / Decline actions persisted to PostgreSQL.
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  window.SVUI.initApp('notifications');
  const { esc, toast } = window.SVUI;
  const { icon } = window.SVIcons;

  let filter = 'all';
  let followRequests = [];
  const listMount = document.getElementById('notif-list');
  const markReadBtn = document.getElementById('mark-read-btn');

  // Parallelize auth/posts hydration with fresh notifications & follow requests (no duplicates)
  const [, notifRes, reqRes] = await Promise.allSettled([
    window.SVApi.ready({ needs: ['posts'] }),
    window.SVApi.refreshNotificationsAsync(),
    window.SVApi.getFollowRequestsAsync()
  ]);
  if (reqRes.status === 'fulfilled') followRequests = reqRes.value || [];
  if (notifRes.status === 'rejected') console.warn('Notifications refresh warning:', notifRes.reason?.message);

  function render() {
    const requestsHTML = (filter === 'all' || filter === 'follow') && followRequests.length
      ? `
        <div class="sv-card" style="margin-bottom:16px;">
          <h2 style="font-size:1rem;margin-bottom:12px;">Follow Requests (${followRequests.length})</h2>
          <div class="flex-col gap-3">
            ${followRequests.map(req => `
              <div class="flex items-center gap-3" style="flex-wrap:wrap;" data-req-row="${esc(req.followerId)}">
                <a href="profile.html?user=${encodeURIComponent(req.user.handle)}">
                  <img class="sv-avatar" src="${esc(req.user.avatar)}" alt="${esc(req.user.name)}" />
                </a>
                <div style="flex:1;min-width:160px;">
                  <strong>${esc(req.user.name)}</strong>
                  <div class="text-muted" style="font-size:0.8rem;">@${esc(req.user.handle)} requested to follow you</div>
                </div>
                <div class="flex gap-2">
                  <button type="button" class="sv-btn sv-btn-primary sv-btn-sm" data-accept-follow="${esc(req.followerId)}">Accept</button>
                  <button type="button" class="sv-btn sv-btn-secondary sv-btn-sm" data-decline-follow="${esc(req.followerId)}">Decline</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `
      : '';

    const items = window.SVApi.getNotifications().filter(n => {
      if (filter === 'all') return true;
      if (filter === 'follow') return n.type === 'follow' || n.type === 'follow_request';
      return n.type === filter;
    });

    if (!items.length && !requestsHTML) {
      listMount.innerHTML = `
        <div class="sv-empty">
          <div class="sv-empty-icon">${icon('bell')}</div>
          <h3>All caught up</h3>
          <p>No notifications in this filter right now.</p>
        </div>
      `;
      return;
    }

    listMount.innerHTML = requestsHTML + items.map(n => {
      const u = n.actor || window.SVApi.getUserById(n.userId);
      const post = n.postId ? window.SVApi.getPostById(n.postId) : null;
      const ic = n.type === 'like' ? 'heartFilled' : n.type === 'comment' ? 'comment' : 'userPlus';
      return `
        <div class="sv-notif-item ${n.read ? '' : 'unread'}">
          <div class="sv-notif-icon ${esc(n.type)}">${icon(ic)}</div>
          <a href="profile.html?user=${encodeURIComponent(u ? u.handle : '')}">
            <img class="sv-avatar" src="${esc(u ? u.avatar : '')}" alt="${esc(u ? u.name : '')}" />
          </a>
          <div style="flex:1;min-width:0;">
            <p style="font-size:0.92rem;">
              <a href="profile.html?user=${encodeURIComponent(u ? u.handle : '')}"><strong>${esc(u ? u.name : 'Someone')}</strong></a>
              ${esc(n.text)}
            </p>
            <span class="text-muted" style="font-size:0.78rem;">${esc(n.time)}</span>
          </div>
          ${post ? `<button type="button" data-open-post="${esc(post.id)}" aria-label="Open post"><img class="sv-notif-thumb" src="${esc(post.image)}" alt="Post thumbnail" /></button>` : ''}
        </div>
      `;
    }).join('');
  }

  listMount.addEventListener('click', async e => {
    const acceptBtn = e.target.closest('[data-accept-follow]');
    if (acceptBtn) {
      const fid = acceptBtn.dataset.acceptFollow;
      acceptBtn.disabled = true;
      try {
        await window.SVApi.acceptFollowRequestAsync(fid);
        followRequests = followRequests.filter(r => r.followerId !== fid);
        toast('Follow request accepted!', 'success');
        render();
      } catch (err) {
        acceptBtn.disabled = false;
        toast(err.message || 'Could not accept request', 'error');
      }
      return;
    }

    const declineBtn = e.target.closest('[data-decline-follow]');
    if (declineBtn) {
      const fid = declineBtn.dataset.declineFollow;
      declineBtn.disabled = true;
      try {
        await window.SVApi.declineFollowRequestAsync(fid);
        followRequests = followRequests.filter(r => r.followerId !== fid);
        toast('Follow request declined', 'info');
        render();
      } catch (err) {
        declineBtn.disabled = false;
        toast(err.message || 'Could not decline request', 'error');
      }
    }
  });

  document.querySelectorAll('[data-notif-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      filter = btn.dataset.notifFilter;
      document.querySelectorAll('[data-notif-filter]').forEach(b => b.classList.toggle('active', b === btn));
      render();
    });
  });

  markReadBtn.addEventListener('click', () => {
    window.SVApi.markAllNotificationsRead();
    document.querySelectorAll('[data-badge="notifications"]').forEach(b => b.remove());
    toast('All notifications marked as read', 'success');
    render();
  });

  render();
});
