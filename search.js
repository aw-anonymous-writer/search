const input = document.getElementById('search');
const results = document.getElementById('results');

function render(list) {
  results.innerHTML = list.map(w => `
    <div class="work">
      <h3>${w.id} <span style="color:#ff7ce6">★${w.stars}</span></h3>
      <h4>${w.title}</h4>
      <p>${w.synopsis}</p>
      <p>${w.genre} · ${w.status}</p>
      <a href="${w.link}" target="_blank">カクヨムで読む</a>
      ${w.special ? `<a href="${w.special}">特設サイト</a>` : ''}
    </div>
  `).join('');
}

input.addEventListener('input', () => {
  const q = input.value.toLowerCase();
  const filtered = works.filter(w =>
    w.id.toLowerCase().includes(q) ||
    w.title.toLowerCase().includes(q) ||
    w.genre.toLowerCase().includes(q) ||
    w.synopsis.toLowerCase().includes(q)
  );
  render(filtered);
});

render(works);