/* ==========================================================================
   SocialVerse — Settings Page (settings.html)
   Appearance, Smart Feed interests, Privacy toggles, Reset Demo & Attribution
   ========================================================================== */

document.addEventListener('DOMContentLoaded', async () => {
  window.SVUI.initApp('settings');
  await window.SVApi.ready();
  const { esc, toast } = window.SVUI;

  const themeBtns = document.querySelectorAll('[data-set-theme]');
  const interestsWrap = document.getElementById('settings-interests');
  const attrList = document.getElementById('attribution-list');
  const resetBtn = document.getElementById('reset-demo-btn');
  const signOutBtn = document.getElementById('signout-demo-btn');

  function syncThemeCards() {
    const current = window.SVApi.getTheme();
    themeBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.setTheme === current));
  }

  themeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.setTheme;
      window.SVApi.setTheme(next);
      document.documentElement.setAttribute('data-theme', next);
      syncThemeCards();
      toast(`Theme set to ${next}`, 'info');
    });
  });

  // Smart Feed Interests
  function renderInterests() {
    const selected = new Set(window.SVApi.getInterests());
    interestsWrap.innerHTML = window.SVSeedData.CATEGORIES.filter(c => c !== 'Photography').map(c => `
      <button type="button" class="sv-chip ${selected.has(c) ? 'active' : ''}" data-pref-interest="${esc(c)}">${esc(c)}</button>
    `).join('');
  }

  interestsWrap.addEventListener('click', e => {
    const chip = e.target.closest('[data-pref-interest]');
    if (!chip) return;
    const cat = chip.dataset.prefInterest;
    const set = new Set(window.SVApi.getInterests());
    if (set.has(cat)) set.delete(cat);
    else set.add(cat);
    window.SVApi.setInterests([...set]);
    chip.classList.toggle('active', set.has(cat));
    toast('Smart Feed interests updated', 'success');
  });

  // Preferences toggles
  const prefs = window.SVApi.getPreferences();
  document.querySelectorAll('[data-pref-toggle]').forEach(input => {
    const key = input.dataset.prefToggle;
    input.checked = !!prefs[key];
    input.addEventListener('change', () => {
      window.SVApi.updatePreferences({ [key]: input.checked });
      toast('Preference saved locally', 'info');
    });
  });

  // Remove reset-demo button handling safely when absent
  if (resetBtn) resetBtn.style.display = 'none';

  signOutBtn.addEventListener('click', async () => {
    await window.SVApi.logoutRemote();
    toast('Signed out safely', 'info');
    setTimeout(() => { window.location.href = 'login.html'; }, 450);
  });

  // Image Attribution list
  attrList.innerHTML = window.SVSeedData.ATTRIBUTIONS.map(a => `
    <div class="sv-attribution-item">
      <div style="font-weight:600;color:var(--text-primary);">${esc(a.subject)}</div>
      <div class="text-muted">${esc(a.file)} • ${esc(a.source)} (${esc(a.id)})</div>
    </div>
  `).join('');

  syncThemeCards();
  renderInterests();
});
