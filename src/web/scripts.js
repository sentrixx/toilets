var allFeatures = [], map, currentLayer = null, tileLayer = null;

function switchTileLayer(name) {
    let key = name.toLowerCase().trim();
    if (key.includes('яндекс') || key.includes('yandex')) key = 'yandex';
    else key = 'osm';

    let layer = tileLayers[key];
    if (!layer) return;
    if (tileLayer) map.removeLayer(tileLayer);
    tileLayer = L.tileLayer(layer.url, {
        attribution: layer.attribution, maxZoom: layer.maxZoom || 19
    }).addTo(map);
}

function createMap() {
    map = L.map('map').setView([55.7558, 37.6173], 11);
    switchTileLayer('osm');
}

// Функция "умного" поиска района в данных OSM
function extractDistrict(feature) {
    let p = feature.properties;
    // Пробуем разные поля, где OSM может хранить район
    return p['addr:suburb'] || p['is_in'] || p['addr:city'] || 'Не указан';
}

function loadGeoJSON(url) {
    // ВАЖНО: Путь исправлен относительно папки src/web/
    fetch(url)
        .then(res => {
            if (!res.ok) throw new Error('Файл не найден. Проверь путь и Live Server.');
            return res.json();
        })
        .then(data => {
            if (data.features) allFeatures = allFeatures.concat(data.features);
            buildDistrictFilter(); // Строим фильтр после загрузки
            applyFilters();
        })
        .catch(err => {
            console.error('Ошибка загрузки данных:', err);
            alert('Не удалось загрузить toilets.geojson. Убедись, что используешь Live Server, а не просто открыл файл.');
        });
}

function buildDistrictFilter() {
    // Собираем все уникальные районы из загруженных точек
    let districts = new Set();
    allFeatures.forEach(f => {
        let d = extractDistrict(f);
        if (d && d !== 'Москва') districts.add(d);
    });

    let select = document.getElementById('district-filter');
    select.innerHTML = '<option value="All">Все районы</option>';
    Array.from(districts).sort().forEach(d => {
        let opt = document.createElement('option');
        opt.value = d;
        opt.textContent = d;
        select.appendChild(opt);
    });
}

function renderMarkers(features) {
    if (currentLayer) map.removeLayer(currentLayer);
    let valid = features.filter(hasValidCoordinates);
    let clusterGroup = L.markerClusterGroup({ maxClusterRadius: 50 });

    valid.forEach(f => {
        let lat = f.geometry.coordinates[1];
        let lon = f.geometry.coordinates[0];
        let isPaid = f.properties.fee === "yes";
        let icon = isPaid ? iconPaid : iconFree;

        L.marker([lat, lon], { icon: icon })
         .bindPopup(createPopup(f))
         .addTo(clusterGroup);
    });

    currentLayer = clusterGroup;
    currentLayer.addTo(map);
}

function applyFilters() {
    let selectedDistrict = document.getElementById('district-filter').value;
    let filtered = allFeatures.filter(f => {
        if (selectedDistrict !== 'All') {
            let d = extractDistrict(f);
            if (d !== selectedDistrict) return false;
        }
        return true;
    });
    renderMarkers(filtered);
}

document.addEventListener('DOMContentLoaded', function () {
    createMap();
    // Путь к файлу теперь правильный: 2 уровня вверх из src/web/ в data/
    loadGeoJSON('../../data/toilets.geojson');

    document.getElementById('district-filter').addEventListener('change', applyFilters);
    document.querySelectorAll('.layer-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTileLayer(btn.innerText));
    });
});