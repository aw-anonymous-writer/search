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

async function loadWorks() {
  try {
    statusEl.textContent = '読み込み中...';
    const top = await fetchJson(`https://api.github.com/repos/${OWNER}/${REPO}/contents/?ref=${BRANCH}`);
    const baseDirs = top.filter(i => i.type === 'dir' && i.name.startsWith('AWN-'));

    const works = [];
    for (const base of baseDirs) {
      const letters = await fetchJson(base.url);
      for (const letter of letters.filter(i => i.type === 'dir')) {
        try {
          const metaUrl = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${base.name}/${letter.name}/_meta.json`;
          const meta = await fetchJson(metaUrl);
          works.push(meta);
        } catch (e) {
          // no _meta.json, skip
        }
      }
    }

    works.sort((a, b) => (a.order || 999) - (b.order || 999));
    allWorks = works;
    statusEl.textContent = `${works.length} 件の作品を読み込みました`;
    render(works);
  } catch (err) {
    console.error(err);
    statusEl.textContent = '読み込みに失敗しました。リポジトリ構造を確認してください。';
  }
}

function render(list) {
  if (!list.length) {
    resultsEl.innerHTML = '<p style="text-align:center;color:#b0b0c0;">該当する作品がありません</p>';
    return;
  }
  resultsEl.innerHTML = list.map(w => {
    const tags = (w.tags || []).map(t => `<span class="tag">${t}</span>`).join('');
    const special = w.specialSiteUrl ? `<a href="${w.specialSiteUrl}">特設サイト</a>` : '';
    const contest = w.contest ? `<div class="meta">${w.contest}</div>` : '';
    return `
      <div class="work">
        <h3>${w.id || w.baseId + '-' + w.variant}</h3>
        <h4>${w.shortTitle || w.title}</h4>
        <p>${w.synopsis || ''}</p>
        <div class="meta">${w.genre || ''} · ${w.status || ''}</div>
        ${contest}
        <div class="tags">${tags}</div>
        <div style="margin-top:14px;">
          ${w.kakuyomuUrl ? `<a href="${w.kakuyomuUrl}" target="_blank">カクヨムで読む</a>` : ''}
          ${special}
        </div>
      </div>
    `;
  }).join('');
}

input.addEventListener('input', () => {
  const q = input.value.toLowerCase().trim();
  if (!q) {
    render(allWorks);
    return;
  }
  const filtered = allWorks.filter(w => {
    const hay = [
      w.id, w.baseId, w.variant, w.title, w.shortTitle, w.genre, w.synopsis,
      ...(w.tags || [])
    ].filter(Boolean).join(' ').toLowerCase();
    return hay.includes(q);
  });
  render(filtered);
});

loadWorks();