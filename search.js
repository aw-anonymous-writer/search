const OWNER = 'aw-anonymous-writer';
const REPO = 'novels_lists';
const BRANCH = 'main';

const input = document.getElementById('search');
const resultsEl = document.getElementById('results');
const statusEl = document.getElementById('status');

let allWorks = [];

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

async function tryFetchJson(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function findBanner(baseName, letterName) {
  const exts = ['jpg', 'png', 'gif', 'webp'];
  for (const ext of exts) {
    const url = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${baseName}/${letterName}/Banner.${ext}`;
    try {
      const res = await fetch(url, { method: 'HEAD' });
      if (res.ok) return url;
    } catch {}
  }
  return null;
}

async function loadWorks() {
  try {
    statusEl.textContent = '読み込み中...';
    const top = await fetchJson(`https://api.github.com/repos/${OWNER}/${REPO}/contents/?ref=${BRANCH}`);
    const baseDirs = top.filter(i => i.type === 'dir' && i.name.startsWith('AWN-'));

    const works = [];
    for (const base of baseDirs) {
      const letters = await fetchJson(base.url);
      for (const letter of letters.filter(i => i.type === 'dir')) {
        const metaUrl = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${base.name}/${letter.name}/_meta.json`;
        const meta = await tryFetchJson(metaUrl);
        if (!meta) continue;

        const links = await tryFetchJson(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${base.name}/${letter.name}/links.json`) || {};
        const bannerCfg = await tryFetchJson(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${base.name}/${letter.name}/banner.json`) || {};
        const bannerUrl = await findBanner(base.name, letter.name);

        works.push({
          ...meta,
          links,
          bannerCfg,
          bannerUrl,
          path: `${base.name}/${letter.name}`
        });
      }
    }

    works.sort((a, b) => (a.order || 999) - (b.order || 999));
    allWorks = works;
    statusEl.textContent = `${works.length} 件の作品を読み込みました`;
    render(works);
  } catch (err) {
    console.error(err);
    statusEl.textContent = '読み込みに失敗しました。';
  }
}

function render(list) {
  if (!list.length) {
    resultsEl.innerHTML = '<p class="empty">該当する作品がありません</p>';
    return;
  }
  resultsEl.innerHTML = list.map(w => {
    const tags = (w.tags || []).map(t => `<span class="tag">${t}</span>`).join('');
    const kakuyomu = w.links?.kakuyomu || w.kakuyomuUrl;
    const special = w.links?.specialSite || w.specialSiteUrl;
    const overlay = w.bannerCfg?.overlayOpacity ?? 0.42;
    const pos = w.bannerCfg?.objectPosition || 'center';
    const bannerStyle = w.bannerUrl
      ? `background-image: linear-gradient(rgba(0,0,0,${overlay}), rgba(0,0,0,${overlay})), url('${w.bannerUrl}'); background-size: cover; background-position: ${pos};`
      : '';
    return `
      <div class="work ${w.bannerUrl ? 'has-banner' : ''}" data-path="${w.path}" style="${bannerStyle}">
        <div class="work-inner">
          <h3>${w.id || ''}</h3>
          <h4>${w.shortTitle || w.title || ''}</h4>
          <p>${w.synopsis || ''}</p>
          <div class="meta">${w.genre || ''} · ${w.status || ''}</div>
          ${w.contest ? `<div class="meta contest">${w.contest}</div>` : ''}
          <div class="tags">${tags}</div>
          <div class="links">
            ${kakuyomu ? `<a href="${kakuyomu}" target="_blank">カクヨムで読む</a>` : ''}
            ${special ? `<a href="${special}">特設サイト</a>` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');

  // Mouse-follow parallax for banners
  document.querySelectorAll('.work.has-banner').forEach(card => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width - 0.5) * 12;
      const y = ((e.clientY - rect.top) / rect.height - 0.5) * 8;
      card.style.backgroundPosition = `calc(50% + ${x}px) calc(50% + ${y}px)`;
    });
    card.addEventListener('mouseleave', () => {
      card.style.backgroundPosition = '';
    });
  });
}

input.addEventListener('input', () => {
  const q = input.value.toLowerCase().trim();
  if (!q) { render(allWorks); return; }
  const filtered = allWorks.filter(w => {
    const hay = [w.id, w.title, w.shortTitle, w.genre, w.synopsis, ...(w.tags || [])].filter(Boolean).join(' ').toLowerCase();
    return hay.includes(q);
  });
  render(filtered);
});

loadWorks();