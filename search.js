document.addEventListener('DOMContentLoaded', () => {
  const OWNER = 'aw-anonymous-writer';
  const REPO = 'novels_lists';
  const BRANCH = 'main';

  const input = document.getElementById('search');
  const resultsEl = document.getElementById('results');
  const statusEl = document.getElementById('status');
  const filterChecks = document.querySelectorAll('.filters input');
  const allCheck = document.querySelector('.filters input[value="all"]');
  const viewButtons = document.querySelectorAll('.view-switcher button');

  let allWorks = [];
  let isLoading = true;
  let currentView = localStorage.getItem('searchView') || 'list';

  async function tryFetchJson(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      return await res.json();
    } catch { return null; }
  }

  async function tryFetchText(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) return '';
      return await res.text();
    } catch { return ''; }
  }

  async function findBanner(base, letter) {
    for (const ext of ['jpg','png','gif','webp']) {
      const url = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${base}/${letter}/Banner.${ext}`;
      try {
        const res = await fetch(url, {method:'HEAD'});
        if (res.ok) return url;
      } catch {}
    }
    return null;
  }

  function getSelectedFields() {
    if (allCheck && allCheck.checked) return ['all'];
    const selected = [];
    filterChecks.forEach(cb => { if (cb.checked && cb.value !== 'all') selected.push(cb.value); });
    return selected.length ? selected : ['all'];
  }

  function matchesWork(w, q, fields) {
    if (!q) return true;
    const lowerQ = q.toLowerCase();
    const check = (val) => val && val.toLowerCase().includes(lowerQ);
    if (fields.includes('all') || fields.includes('id')) if (check(w.id) || check(w.abbreviation)) return true;
    if (fields.includes('all') || fields.includes('title')) if (check(w.title) || check(w.shortTitle) || check(w.subtitle)) return true;
    if (fields.includes('all') || fields.includes('genre')) if (check(w.genre)) return true;
    if (fields.includes('all') || fields.includes('tags')) if ((w.tags || []).some(t => check(t))) return true;
    if (fields.includes('all') || fields.includes('overview')) if (check(w.synopsis) || check(w.overviewText) || check(w.introductionText)) return true;
    if (fields.includes('all') || fields.includes('characters')) if (check(w.charactersText)) return true;
    if (fields.includes('all') || fields.includes('abilities')) if (check(w.abilitiesText)) return true;
    if (fields.includes('all') || fields.includes('other')) if (check(w.otherText)) return true;
    return false;
  }

  function setView(view) {
    currentView = view;
    localStorage.setItem('searchView', view);
    resultsEl.className = 'results ' + (view === 'list' ? 'list-grid' : view === 'square' ? 'square-grid' : 'table-view');
    viewButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.view === view));
  }

  async function loadWorks() {
    try {
      statusEl.innerHTML = '読み込み中 <span class="loading"></span>';
      const top = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/contents/?ref=${BRANCH}`).then(r => r.json());
      const baseDirs = top.filter(i => i.type === 'dir' && i.name.startsWith('AWN-'));

      const minimal = [];
      for (const base of baseDirs) {
        const letters = await fetch(base.url).then(r => r.json());
        for (const letter of letters.filter(i => i.type === 'dir')) {
          const meta = await tryFetchJson(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${base.name}/${letter.name}/_meta.json`);
          if (meta) {
            minimal.push({ ...meta, path: `${base.name}/${letter.name}`, order: meta.order || 999 });
          }
        }
      }
      minimal.sort((a,b) => a.order - b.order);
      allWorks = minimal;
      isLoading = false;
      statusEl.textContent = `${minimal.length} 件`;
      applyFilter();

      for (const w of minimal) {
        const [base, letter] = w.path.split('/');
        w.overviewText = await tryFetchText(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${base}/${letter}/overview.md`);
        w.introductionText = await tryFetchText(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${base}/${letter}/introduction.md`);
        w.bannerUrl = await findBanner(base, letter);
      }
      statusEl.textContent = `${minimal.length} 件（詳細読み込み完了）`;
      applyFilter();
    } catch (e) {
      console.error(e);
      statusEl.textContent = '読み込みエラー';
    }
  }

  function applyFilter() {
    const q = input.value.trim();
    const fields = getSelectedFields();
    const filtered = allWorks.filter(w => matchesWork(w, q, fields));
    render(filtered);
  }

  function render(list) {
    if (!list.length) {
      resultsEl.innerHTML = '<p style="text-align:center; color:var(--text-soft); padding:40px;">該当する作品がありません</p>';
      setView(currentView);
      return;
    }
    resultsEl.innerHTML = list.map((w, i) => {
      const detailLink = `<a href="data_info.html?id=${encodeURIComponent(w.id)}" class="detail-btn">詳細を見る</a>`;
      const isTable = currentView === 'table';
      const bannerStyle = (!isTable && w.bannerUrl) ? `background-image: linear-gradient(rgba(255,255,255,0.45), rgba(255,255,255,0.85)), url('${w.bannerUrl}'); background-size:cover; background-position:center;` : '';
      const displayTitle = w.shortTitle || w.title || w.id;
      return `<div class="work ${(!isTable && w.bannerUrl)?'has-banner':''}" style="${bannerStyle}; animation-delay: ${i * 0.05}s;">
        <div class="work-inner">
          <h3>${w.id}${w.abbreviation ? ' ('+w.abbreviation+')' : ''}</h3>
          <h4>${displayTitle}</h4>
          <p>${w.synopsis || ''}</p>
          <div class="meta">${w.genre || ''} · ${w.status || ''}</div>
          ${detailLink}
        </div>
      </div>`;
    }).join('');

    setView(currentView);
  }

  if (allCheck) {
    allCheck.addEventListener('change', () => {
      filterChecks.forEach(cb => { if (cb !== allCheck) cb.checked = allCheck.checked; });
      applyFilter();
    });
  }
  filterChecks.forEach(cb => {
    if (cb !== allCheck) {
      cb.addEventListener('change', () => {
        if (!cb.checked) allCheck.checked = false;
        else {
          const others = Array.from(filterChecks).filter(c => c !== allCheck);
          if (others.every(c => c.checked)) allCheck.checked = true;
        }
        applyFilter();
      });
    }
  });

  input.addEventListener('input', () => {
    if (isLoading && input.value.trim()) statusEl.innerHTML = '読み込み中 <span class="loading"></span>';
    applyFilter();
  });

  viewButtons.forEach(btn => {
    btn.addEventListener('click', () => setView(btn.dataset.view));
  });

  setView(currentView);
  loadWorks();
});
