const OWNER = 'aw-anonymous-writer';
const REPO = 'novels_lists';
const BRANCH = 'main';

const input = document.getElementById('search');
const resultsEl = document.getElementById('results');
const statusEl = document.getElementById('status');

let allWorks = [];

async function tryFetchJson(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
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
            id: meta.id,
            shortTitle: meta.shortTitle || meta.title,
            genre: meta.genre,
            status: meta.status,
            path: `${base.name}/${letter.name}`,
            order: meta.order || 999
          });
        }
      }
    }
    minimal.sort((a,b) => a.order - b.order);
    allWorks = minimal;
    render(minimal, true);
    statusEl.textContent = `${minimal.length} 件を読み込みました（詳細を追加中）`;

    // Load full details in background
    for (const w of minimal) {
      const [base, letter] = w.path.split('/');
      const fullMeta = await tryFetchJson(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${base}/${letter}/_meta.json`);
      const links = await tryFetchJson(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${base}/${letter}/links.json`) || {};
      const banner = await findBanner(base, letter);
      Object.assign(w, fullMeta, { links, bannerUrl: banner });
    }
    statusEl.textContent = `${minimal.length} 件の詳細を読み込みました`;
    render(allWorks, false);
  } catch (e) {
    console.error(e);
    statusEl.textContent = '読み込みエラー';
  }
}

function render(list, minimalOnly = false) {
  resultsEl.innerHTML = list.map(w => {
    const detailLink = `<a href="data_info.html?id=${encodeURIComponent(w.id)}" class="detail-btn">詳細を見る</a>`;
    if (minimalOnly) {
      return `<div class="work"><div class="work-inner"><h3>${w.id}</h3><h4>${w.shortTitle}</h4><div class="meta">${w.genre} · ${w.status}</div>${detailLink}</div></div>`;
    }
    const bannerStyle = w.bannerUrl ? `background-image: linear-gradient(rgba(0,0,0,0.45), rgba(0,0,0,0.45)), url('${w.bannerUrl}'); background-size:cover; background-position:center;` : '';
    return `<div class="work ${w.bannerUrl?'has-banner':''}" style="${bannerStyle}"><div class="work-inner"><h3>${w.id}</h3><h4>${w.shortTitle || w.title}</h4><p>${w.synopsis||''}</p><div class="meta">${w.genre} · ${w.status}</div>${detailLink}</div></div>`;
  }).join('');

  document.querySelectorAll('.work.has-banner').forEach(card => {
    card.addEventListener('mousemove', e => {
      const r = card.getBoundingClientRect();
      const x = ((e.clientX - r.left)/r.width - 0.5)*15;
      const y = ((e.clientY - r.top)/r.height - 0.5)*10;
      card.style.backgroundPosition = `calc(50% + ${x}px) calc(50% + ${y}px)`;
    });
    card.addEventListener('mouseleave', () => card.style.backgroundPosition = 'center');
  });
}

input.addEventListener('input', () => {
  const q = input.value.toLowerCase();
  const filtered = allWorks.filter(w => [w.id, w.shortTitle, w.genre, w.synopsis].filter(Boolean).join(' ').toLowerCase().includes(q));
  render(filtered);
});

loadWorks();