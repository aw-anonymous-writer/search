const OWNER = 'aw-anonymous-writer';
const REPO = 'novels_lists';
const BRANCH = 'main';

const input = document.getElementById('search');
const resultsEl = document.getElementById('results');
const statusEl = document.getElementById('status');
const filterChecks = document.querySelectorAll('.filters input');

let allWorks = [];
let isLoading = true;
let currentQuery = '';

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
  const selected = [];
  filterChecks.forEach(cb => { if (cb.checked) selected.push(cb.value); });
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

async function loadWorks() {
  try {
    statusEl.textContent = '最低限の情報を読み込み中...';
    const top = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/contents/?ref=${BRANCH}`).then(r => r.json());
    const baseDirs = top.filter(i => i.type === 'dir' && i.name.startsWith('AWN-'));

    const minimal = [];
    for (const base of baseDirs) {
      const letters = await fetch(base.url).then(r => r.json());
      for (const letter of letters.filter(i => i.type === 'dir')) {
        const meta = await tryFetchJson(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${base.name}/${letter.name}/_meta.json`);
        if (meta) {
          minimal.push({
            ...meta,
            path: `${base.name}/${letter.name}`,
            order: meta.order || 999
          });
        }
      }
    }
    minimal.sort((a,b) => a.order - b.order);
    allWorks = minimal;
    isLoading = false;
    statusEl.textContent = `${minimal.length} 件を読み込みました（詳細を追加中）`;
    applyFilter();

    // Background full load
    for (const w of minimal) {
      const [base, letter] = w.path.split('/');
      const overview = await tryFetchText(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${base}/${letter}/overview.md`);
      const intro = await tryFetchText(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${base}/${letter}/introduction.md`);
      const banner = await findBanner(base, letter);
      w.overviewText = overview;
      w.introductionText = intro;
      w.bannerUrl = banner;
      // Placeholder for future character/ability files
      w.charactersText = '';
      w.abilitiesText = '';
      w.otherText = '';
    }
    statusEl.textContent = `${minimal.length} 件の詳細を読み込みました`;
    applyFilter();
  } catch (e) {
    console.error(e);
    statusEl.textContent = '読み込みエラー';
  }
}

function applyFilter() {
  const q = input.value.trim();
  currentQuery = q;
  const fields = getSelectedFields();
  const filtered = allWorks.filter(w => matchesWork(w, q, fields));
  render(filtered);
}

function render(list) {
  if (!list.length) {
    resultsEl.innerHTML = '<p style="text-align:center; color:#5c4a42; padding:40px;">該当する作品がありません</p>';
    return;
  }
  resultsEl.innerHTML = list.map(w => {
    const detailLink = `<a href="data_info.html?id=${encodeURIComponent(w.id)}" class="detail-btn">詳細を見る</a>`;
    const bannerStyle = w.bannerUrl ? `background-image: linear-gradient(rgba(255,255,255,0.3), rgba(255,255,255,0.7)), url('${w.bannerUrl}'); background-size:cover; background-position:center;` : '';
    const displayTitle = w.shortTitle || w.title || w.id;
    return `<div class="work ${w.bannerUrl?'has-banner':''}" style="${bannerStyle}">
      <div class="work-inner">
        <h3>${w.id}${w.abbreviation ? ' ('+w.abbreviation+')' : ''}</h3>
        <h4>${displayTitle}</h4>
        <p>${w.synopsis || ''}</p>
        <div class="meta">${w.genre || ''} · ${w.status || ''}</div>
        ${detailLink}
      </div>
    </div>`;
  }).join('');

  document.querySelectorAll('.work.has-banner').forEach(card => {
    card.addEventListener('mousemove', e => {
      const r = card.getBoundingClientRect();
      const x = ((e.clientX - r.left)/r.width - 0.5)*12;
      const y = ((e.clientY - r.top)/r.height - 0.5)*8;
      card.style.backgroundPosition = `calc(50% + ${x}px) calc(50% + ${y}px)`;
    });
    card.addEventListener('mouseleave', () => card.style.backgroundPosition = 'center');
  });
}

input.addEventListener('input', () => {
  if (isLoading && input.value.trim()) {
    // During loading, still filter what we have + note priority
    statusEl.textContent = '読み込み中に検索中（優先的に反映）';
  }
  applyFilter();
});

filterChecks.forEach(cb => cb.addEventListener('change', applyFilter));

loadWorks();