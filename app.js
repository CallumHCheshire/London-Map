// Colour each "Type" using a London Underground line colour — the map's visual signature.
const TYPE_COLORS = {
  "Pub": "#B36305",           // Bakerloo
  "Restaurant": "#E32017",    // Central
  "Museum": "#00782A",        // District
  "Park": "#FFD300",          // Circle
  "Café": "#F3A9BB",          // Hammersmith & City
  "Entertainment": "#0098D4", // Victoria
  "Bar": "#A0A5A9",           // Jubilee
  "Venue": "#6950A1",         // Elizabeth
  "Stadium": "#9B0056",       // Metropolitan (repurposed, more visible than black)
  "Tourism": "#003688",       // Piccadilly
  "Cinema": "#95CDBA",        // Waterloo & City
  "Takeaway": "#00A4A7",      // DLR
  "Shop": "#E21836",          // Overground (approx)
};
const DEFAULT_COLOR = "#8a8f98";

function colorFor(type) {
  return TYPE_COLORS[type] || DEFAULT_COLOR;
}

// ---- Map setup ----
const map = L.map('map', { zoomControl: true, attributionControl: true })
  .setView([51.508, -0.11], 12);

L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
  subdomains: 'abcd',
  maxZoom: 19
}).addTo(map);

const markerLayer = L.layerGroup().addTo(map);

// ---- State ----
let state = { visited: 'all', area: '', type: '', maxPrice: 4, minRating: 0, search: '' };

const pinned = PLACES.filter(p => p.lat !== undefined);
const unpinned = PLACES.filter(p => p.lat === undefined);

// ---- Populate filter dropdowns ----
function unique(arr) { return [...new Set(arr)].sort(); }

const areaSelect = document.getElementById('area');
unique(PLACES.map(p => p.area)).forEach(a => {
  const opt = document.createElement('option');
  opt.value = a; opt.textContent = a;
  areaSelect.appendChild(opt);
});

const typeSelect = document.getElementById('type');
unique(PLACES.map(p => p.type)).forEach(t => {
  const opt = document.createElement('option');
  opt.value = t; opt.textContent = t;
  typeSelect.appendChild(opt);
});

// ---- Unpinned (chain) list ----
const unpinnedWrap = document.getElementById('unpinned-wrap');
const unpinnedList = document.getElementById('unpinned-list');
if (unpinned.length) {
  unpinnedWrap.style.display = 'block';
  unpinned.forEach(p => {
    const div = document.createElement('div');
    div.className = 'unpinned-item';
    const stars = p.visited ? '★'.repeat(p.rating) + '☆'.repeat(5 - p.rating) : 'To visit';
    div.textContent = `${p.name} — ${stars}`;
    div.title = p.description;
    unpinnedList.appendChild(div);
  });
}

// ---- Rendering ----
function matches(p) {
  if (state.visited === 'visited' && !p.visited) return false;
  if (state.visited === 'togo' && p.visited) return false;
  if (state.area && p.area !== state.area) return false;
  if (state.type && p.type !== state.type) return false;
  if (p.visited && p.price > state.maxPrice) return false;
  if (p.visited && p.rating < state.minRating) return false;
  if (state.search) {
    const hay = (p.name + ' ' + p.description + ' ' + p.location).toLowerCase();
    if (!hay.includes(state.search)) return false;
  }
  return true;
}

function priceLabel(n) {
  if (n === 0) return '–';
  return '£'.repeat(n);
}

function popupHtml(p) {
  const color = colorFor(p.type);
  const stars = p.visited
    ? `<div class="popup-stars">${'★'.repeat(p.rating)}${'☆'.repeat(5 - p.rating)}</div>`
    : `<div class="popup-togo">Not visited yet</div>`;
  const priceRow = p.visited ? ` · ${priceLabel(p.price)}` : '';
  return `
    <span class="popup-type-tag" style="background:${color}">${p.type}</span>
    <p class="popup-name">${p.name}</p>
    <div class="popup-meta">${p.area} · ${p.location}${priceRow}</div>
    ${stars}
    <p class="popup-desc">${p.description || ''}</p>
  `;
}

function render() {
  markerLayer.clearLayers();
  const visible = pinned.filter(matches);
  visible.forEach(p => {
    const color = colorFor(p.type);
    const radius = p.visited ? 5 + p.rating : 6;
    const marker = L.circleMarker([p.lat, p.lng], {
      radius,
      fillColor: color,
      color: p.visited ? '#0c0e11' : color,
      weight: p.visited ? 1.5 : 2,
      dashArray: p.visited ? null : '3,3',
      fillOpacity: p.visited ? 0.9 : 0.25,
    });
    marker.bindPopup(popupHtml(p));
    marker.addTo(markerLayer);
  });

  document.getElementById('count-display').textContent =
    `Showing ${visible.length} of ${pinned.length} pinned places${unpinned.length ? ` (+${unpinned.length} chains)` : ''}`;
}

// ---- Header stats ----
const visitedCount = PLACES.filter(p => p.visited).length;
const togoCount = PLACES.filter(p => !p.visited).length;
document.getElementById('stats').textContent = `${visitedCount} visited · ${togoCount} on the list`;

// ---- Events ----
document.getElementById('search').addEventListener('input', e => {
  state.search = e.target.value.trim().toLowerCase();
  render();
});
areaSelect.addEventListener('change', e => { state.area = e.target.value; render(); });
typeSelect.addEventListener('change', e => { state.type = e.target.value; render(); });
document.getElementById('price').addEventListener('change', e => { state.maxPrice = Number(e.target.value); render(); });
document.getElementById('minrating').addEventListener('change', e => { state.minRating = Number(e.target.value); render(); });

document.querySelectorAll('#visited-toggle .chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('#visited-toggle .chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    state.visited = chip.dataset.visited;
    render();
  });
});

// ---- Legend control ----
const legend = L.control({ position: 'bottomright' });
legend.onAdd = function () {
  const div = L.DomUtil.create('div', 'legend');
  const types = unique(PLACES.map(p => p.type));
  let html = '<div class="legend-title">Type</div>';
  types.forEach(t => {
    html += `<div class="legend-row"><span class="legend-dot" style="background:${colorFor(t)}"></span>${t}</div>`;
  });
  div.innerHTML = html;
  L.DomEvent.disableClickPropagation(div);
  return div;
};
legend.addTo(map);

render();
