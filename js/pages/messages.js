/* ==========================================================================
   SocialVerse — Real Private Messaging Page (messages.html)
   • Inbox & Requests: Real consent-based conversations persisted in Supabase.
   • Zero Practice Chats, zero fake conversations, zero simulated replies.
   • Block, report, accept/decline requests, and image uploads via Supabase.
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  window.SVUI.initApp('messages');
  // Avoid duplicate /messages/conversations call: fetch users via ready(), conversations once below in parallel
  const [_, convResult] = await Promise.allSettled([
    window.SVApi.ready({ needs: ['users'] }),
    window.SVApi.refreshConversationsAsync()
  ]);
  const { esc, toast } = window.SVUI;
  const { icon } = window.SVIcons;

  const params = new URLSearchParams(window.location.search);
  const toUserId = params.get('to');
  const toHandle = params.get('handle');
  const tabParam = params.get('tab');

  const shell = document.getElementById('messages-shell');
  const convListEl = document.getElementById('conv-list');
  const convSearchEl = document.getElementById('conv-search');
  const chatHeaderEl = document.getElementById('chat-header');
  const chatBannerEl = document.getElementById('chat-banner');
  const chatBodyEl = document.getElementById('chat-body');
  const composerForm = document.getElementById('chat-composer');
  const msgInput = document.getElementById('msg-input');
  const fileInput = document.getElementById('msg-image-input');
  const attachPreviewWrap = document.getElementById('attach-preview-wrap');
  const reqTabBtn = document.getElementById('tab-requests');
  const inboxTabBtn = document.getElementById('tab-inbox');

  let viewTab = tabParam === 'requests' ? 'requests' : 'inbox';
  let activeConvId = null;
  let draftRecipient = null;
  let pendingImageFile = null;
  let pendingImagePreview = null;

  function isTestAccount(u) {
    if (!u) return false;
    return (u.bio || '').toLowerCase().includes('test account') || (u.handle || '').startsWith('qa_');
  }

  function syncTabs() {
    inboxTabBtn.classList.toggle('active', viewTab === 'inbox');
    reqTabBtn.classList.toggle('active', viewTab === 'requests');
    if (chatBannerEl) {
      chatBannerEl.textContent = 'Private messages are accessible only to authorized conversation participants. New threads require recipient consent.';
      chatBannerEl.style.background = 'var(--bg-elevated)';
      chatBannerEl.style.color = 'var(--text-muted)';
    }
  }

  if (convResult.status === 'rejected') {
    console.warn('Could not refresh conversations:', convResult.reason?.message || convResult.reason);
  }

  // Handle ?to=<userId> from any registered user's profile
  if (toUserId) {
    const existing = window.SVApi.getConversations().find(c => c.userId === toUserId);
    if (existing) {
      activeConvId = existing.id;
      viewTab = existing.isRequest ? 'requests' : 'inbox';
      shell.classList.add('mobile-chat-open');
    } else {
      viewTab = 'inbox';
      try {
        const res = await window.SVApi.fetchFreshProfileAsync(toUserId);
        draftRecipient = res.user;
      } catch {
        draftRecipient = {
          id: toUserId,
          name: toHandle ? `@${toHandle}` : 'User',
          handle: toHandle || 'user',
          avatar: window.SVApi.makeInitialsAvatar(toHandle || 'U')
        };
      }
      shell.classList.add('mobile-chat-open');
    }
  }

  function getActiveList() {
    const all = window.SVApi.getConversations();
    return all.filter(c => (viewTab === 'requests' ? c.isRequest : !c.isRequest));
  }

  function renderConversations() {
    const q = convSearchEl.value.trim().toLowerCase();
    const realAll = window.SVApi.getConversations();
    const reqCount = realAll.filter(c => c.isRequest).length;
    reqTabBtn.textContent = reqCount ? `Requests (${reqCount})` : 'Requests';

    const list = getActiveList().filter(c => {
      if (!q) return true;
      const u = c.otherUser || window.SVApi.getUserById(c.userId);
      const last = c.messages[c.messages.length - 1]?.text || '';
      return (u && (u.name.toLowerCase().includes(q) || u.handle.toLowerCase().includes(q))) || last.toLowerCase().includes(q);
    });

    if (!activeConvId && !draftRecipient && list.length && window.innerWidth > 768) {
      activeConvId = list[0].id;
    }

    if (!list.length) {
      convListEl.innerHTML = `<div class="text-muted" style="text-align:center;padding:32px 16px;font-size:0.88rem;">No ${viewTab === 'requests' ? 'message requests' : 'conversations'} yet.</div>`;
      return;
    }

    convListEl.innerHTML = list.map(c => {
      const u = c.otherUser || window.SVApi.getUserById(c.userId);
      const last = c.messages[c.messages.length - 1];
      const previewText = last ? (last.text || 'Sent a photo') : (c.status === 'pending' ? 'Request pending' : 'No messages yet');
      return `
        <button type="button" class="sv-conv-item ${c.id === activeConvId ? 'active' : ''}" data-conv-id="${esc(c.id)}">
          <div class="sv-conv-avatar-wrap">
            <img class="sv-avatar" src="${esc(u ? u.avatar : '')}" alt="${esc(u ? u.name : '')}" />
          </div>
          <div class="sv-conv-meta">
            <div class="sv-conv-top">
              <strong class="truncate">${esc(u ? u.name : 'User')}${isTestAccount(u) ? ' (Test)' : ''}</strong>
              <span class="sv-conv-time">${esc(last ? last.time : '')}</span>
            </div>
            <div class="sv-conv-preview">
              <span class="truncate">${c.blocked ? 'Blocked conversation' : c.status === 'pending' && !c.isRequest ? 'Awaiting acceptance • ' : ''}${esc(previewText)}</span>
              ${c.unread > 0 ? `<span class="sv-unread-dot">${c.unread}</span>` : ''}
            </div>
          </div>
        </button>
      `;
    }).join('');
  }

  function renderChat() {
    // New real message request draft from profile.html?to=...
    if (!activeConvId && draftRecipient) {
      chatHeaderEl.innerHTML = `
        <div class="flex items-center gap-3" style="min-width:0;">
          <button type="button" class="sv-icon-btn sv-chat-back-btn" id="chat-back-btn" aria-label="Back">${icon('arrowLeft')}</button>
          <img class="sv-avatar" src="${esc(draftRecipient.avatar)}" alt="${esc(draftRecipient.name)}" />
          <div>
            <div class="flex items-center gap-2" style="flex-wrap:wrap;">
              <strong>${esc(draftRecipient.name)}</strong>
              ${isTestAccount(draftRecipient) ? `<span class="sv-sample-tag">Test Account</span>` : ''}
            </div>
            <div class="text-muted" style="font-size:0.78rem;">New message request</div>
          </div>
        </div>
      `;
      chatBodyEl.innerHTML = `
        <div class="sv-empty" style="margin:auto;max-width:380px;">
          <div class="sv-empty-icon">${icon('message')}</div>
          <h3>Start a conversation</h3>
          <p>Your first message to <strong>@${esc(draftRecipient.handle)}</strong> will be sent as a consent-based message request. No fake or automatic replies.</p>
        </div>
      `;
      composerForm.style.display = 'flex';
      document.getElementById('chat-back-btn')?.addEventListener('click', () => {
        draftRecipient = null;
        shell.classList.remove('mobile-chat-open');
        renderChat();
      });
      return;
    }

    const conv = window.SVApi.getConversations().find(c => c.id === activeConvId);
    if (!conv) {
      const me = window.SVApi.getCurrentUser();
      const others = window.SVApi.getUsers().filter(u => !me || u.id !== me.id).slice(0, 6);
      const quickListHTML = others.length
        ? `<div style="margin-top:14px;display:flex;flex-direction:column;gap:8px;text-align:left;">
            ${others.map(u => `
              <button type="button" class="sv-user-result-card" style="width:100%;cursor:pointer;" data-start-user="${esc(u.id)}" data-start-handle="${esc(u.handle)}">
                <img class="sv-avatar sv-avatar-sm" src="${esc(u.avatar)}" alt="${esc(u.name)}" />
                <div style="flex:1;min-width:0;">
                  <strong class="flex items-center gap-2 truncate">${esc(u.name)} ${isTestAccount(u) ? `<span class="sv-sample-tag">Test Account</span>` : ''}</strong>
                  <span class="text-muted" style="font-size:0.78rem;">@${esc(u.handle)}</span>
                </div>
                <span class="sv-btn sv-btn-secondary sv-btn-sm">Message</span>
              </button>
            `).join('')}
          </div>`
        : '';

      chatHeaderEl.innerHTML = `<div class="text-muted" style="font-size:0.9rem;">Select a conversation</div>`;
      chatBodyEl.innerHTML = `
        <div class="sv-empty" style="margin:auto;max-width:440px;width:100%;">
          <div class="sv-empty-icon">${icon('message')}</div>
          <h3>Your Inbox</h3>
          <p>Select a conversation or start a real, consent-based message request with a registered user.</p>
          ${quickListHTML || `<a href="search.html" class="sv-btn sv-btn-primary sv-btn-sm">Find Users</a>`}
        </div>
      `;
      chatBodyEl.querySelectorAll('[data-start-user]').forEach(btn => {
        btn.addEventListener('click', () => {
          const uid = btn.dataset.startUser;
          const target = window.SVApi.getUsers().find(u => u.id === uid);
          const existing = window.SVApi.getConversations().find(c => c.userId === uid);
          if (existing) {
            activeConvId = existing.id;
            draftRecipient = null;
          } else {
            activeConvId = null;
            draftRecipient = target || { id: uid, name: btn.dataset.startHandle, handle: btn.dataset.startHandle, avatar: window.SVApi.makeInitialsAvatar(btn.dataset.startHandle) };
          }
          shell.classList.add('mobile-chat-open');
          renderChat();
        });
      });
      composerForm.style.display = 'none';
      return;
    }

    const u = conv.otherUser || window.SVApi.getUserById(conv.userId);
    window.SVApi.markConversationRead(conv.id);

    chatHeaderEl.innerHTML = `
      <div class="flex items-center gap-3" style="min-width:0;">
        <button type="button" class="sv-icon-btn sv-chat-back-btn" id="chat-back-btn" aria-label="Back to conversations">${icon('arrowLeft')}</button>
        <a href="profile.html?user=${encodeURIComponent(u ? u.handle : '')}" class="flex items-center gap-3" style="min-width:0;">
          <img class="sv-avatar" src="${esc(u ? u.avatar : '')}" alt="${esc(u ? u.name : '')}" />
          <div style="min-width:0;">
            <div class="flex items-center gap-2" style="flex-wrap:wrap;">
              <strong class="truncate">${esc(u ? u.name : 'User')}</strong>
              ${isTestAccount(u) ? `<span class="sv-sample-tag">Test Account</span>` : (u?.verified ? `<span class="sv-verified">${icon('verified')}</span>` : '')}
            </div>
            <div class="text-muted" style="font-size:0.78rem;">${conv.blocked ? 'Blocked' : conv.isRequest ? 'Message request' : conv.status === 'pending' ? 'Waiting for acceptance' : 'Private conversation'}</div>
          </div>
        </a>
      </div>
      <div class="flex items-center gap-2">
        <button type="button" class="sv-icon-btn" id="btn-refresh-chat" title="Refresh messages" aria-label="Refresh messages">
          ${icon('sliders')}
        </button>
        <button type="button" class="sv-btn sv-btn-secondary sv-btn-sm" id="btn-block-conv" title="Block or unblock">
          ${icon('ban')} <span>${conv.blocked ? 'Unblock' : 'Block'}</span>
        </button>
        <button type="button" class="sv-btn sv-btn-ghost sv-btn-sm" id="btn-report-conv" title="Report user">
          ${icon('flag')} <span>Report</span>
        </button>
      </div>
    `;

    const requestBanner = conv.isRequest ? `
      <div class="sv-card" style="text-align:center;margin-bottom:12px;">
        <p style="font-size:0.9rem;margin-bottom:12px;"><strong>${esc(u ? u.name : 'User')}</strong> sent you a message request. Accept to reply.</p>
        <div class="flex gap-2" style="justify-content:center;">
          <button type="button" class="sv-btn sv-btn-primary sv-btn-sm" id="btn-accept-req">Accept Request</button>
          <button type="button" class="sv-btn sv-btn-danger sv-btn-sm" id="btn-decline-req">Decline</button>
        </div>
      </div>
    ` : '';

    chatBodyEl.innerHTML = requestBanner + (conv.messages.length ? conv.messages.map(m => `
      <div class="sv-msg-row ${m.from === 'me' ? 'me' : 'them'}">
        ${m.image ? `<div class="sv-msg-image"><img src="${esc(m.image)}" alt="Shared attachment" /></div>` : ''}
        ${m.text ? `<div class="sv-msg-bubble">${esc(m.text)}</div>` : ''}
        <span class="sv-msg-time">${esc(m.time)}</span>
      </div>
    `).join('') : `<div class="text-muted" style="text-align:center;padding:24px;">No messages yet.</div>`);

    composerForm.style.display = (conv.blocked || conv.isRequest) ? 'none' : 'flex';
    chatBodyEl.scrollTop = chatBodyEl.scrollHeight;

    document.getElementById('chat-back-btn')?.addEventListener('click', () => {
      shell.classList.remove('mobile-chat-open');
    });
    document.getElementById('btn-refresh-chat')?.addEventListener('click', async () => {
      await window.SVApi.refreshConversationsAsync();
      renderConversations();
      renderChat();
      toast('Messages refreshed', 'info');
    });
    document.getElementById('btn-block-conv')?.addEventListener('click', () => {
      const updated = window.SVApi.toggleBlockConversation(conv.id);
      toast(updated.blocked ? `Blocked ${u?.name || 'user'}` : `Unblocked ${u?.name || 'user'}`, 'info');
      renderConversations();
      renderChat();
    });
    document.getElementById('btn-report-conv')?.addEventListener('click', async () => {
      try {
        await window.SVApi.reportUserRemote(conv.userId, 'spam', 'Reported from direct messages');
        toast(`Report submitted for @${u?.handle || 'user'}`, 'info');
      } catch (err) {
        toast(err.message || 'Could not submit report', 'error');
      }
    });
    document.getElementById('btn-accept-req')?.addEventListener('click', () => {
      window.SVApi.acceptMessageRequest(conv.id);
      viewTab = 'inbox';
      syncTabs();
      toast('Message request accepted', 'success');
      renderConversations();
      renderChat();
    });
    document.getElementById('btn-decline-req')?.addEventListener('click', () => {
      window.SVApi.deleteConversation(conv.id);
      activeConvId = null;
      toast('Message request declined', 'info');
      renderConversations();
      renderChat();
    });
  }

  convListEl.addEventListener('click', e => {
    const btn = e.target.closest('[data-conv-id]');
    if (!btn) return;
    draftRecipient = null;
    activeConvId = btn.dataset.convId;
    shell.classList.add('mobile-chat-open');
    renderConversations();
    renderChat();
  });

  convSearchEl.addEventListener('input', renderConversations);

  inboxTabBtn.addEventListener('click', () => {
    viewTab = 'inbox'; activeConvId = null; draftRecipient = null; syncTabs(); renderConversations(); renderChat();
  });
  reqTabBtn.addEventListener('click', () => {
    viewTab = 'requests'; activeConvId = null; draftRecipient = null; syncTabs(); renderConversations(); renderChat();
  });

  // Attachment preview
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Please select an image file.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast('Attachment must be under 5 MB.', 'error');
      return;
    }
    pendingImageFile = file;
    const reader = new FileReader();
    reader.onload = ev => {
      pendingImagePreview = ev.target.result;
      attachPreviewWrap.innerHTML = `
        <div class="sv-attach-preview">
          <img src="${pendingImagePreview}" alt="Attachment preview" />
          <button type="button" id="remove-attach-btn" aria-label="Remove attachment">${icon('x')}</button>
        </div>
      `;
      document.getElementById('remove-attach-btn').addEventListener('click', () => {
        pendingImageFile = null;
        pendingImagePreview = null;
        attachPreviewWrap.innerHTML = '';
        fileInput.value = '';
      });
    };
    reader.readAsDataURL(file);
  });

  composerForm.addEventListener('submit', async e => {
    e.preventDefault();
    const text = msgInput.value.trim();
    if (!text && !pendingImageFile) return;
    if (!activeConvId && !draftRecipient) return;

    const sendBtn = composerForm.querySelector('button[type="submit"]');
    if (sendBtn) sendBtn.disabled = true;
    try {
      let imageUrl = null;
      if (pendingImageFile) {
        const up = await window.SVApi.uploadImageFile(pendingImageFile);
        imageUrl = up.url;
      }
      const updatedConv = await window.SVApi.sendMessageAsync(activeConvId, {
        text,
        image: imageUrl,
        recipientId: draftRecipient ? draftRecipient.id : undefined
      });
      if (updatedConv) {
        activeConvId = updatedConv.id;
        draftRecipient = null;
      }
      msgInput.value = '';
      pendingImageFile = null;
      pendingImagePreview = null;
      attachPreviewWrap.innerHTML = '';
      fileInput.value = '';
      renderConversations();
      renderChat();
    } catch (err) {
      toast(err.message || 'Could not send message', 'error');
    } finally {
      if (sendBtn) sendBtn.disabled = false;
    }
  });

  syncTabs();
  renderConversations();
  renderChat();
});
