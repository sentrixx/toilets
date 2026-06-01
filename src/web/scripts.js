var allFeatures = [], map, currentLayer = null, tileLayer = null;

function switchTileLayer(name) {
    let key = name.toLowerCase().trim();
    if (key.includes('спутник')) key = 'спутник';
    else key = 'osm';

    let layer = tileLayers[key];
    if (!layer) return;
    if (tileLayer) map.removeLayer(tileLayer);
    tileLayer = L.tileLayer(layer.url, {
        attribution: layer.attribution, maxZoom: layer.maxZoom || 19
    }).addTo(map);
}

function createMap() {
    map = L.map('map', { attributionControl: false }).setView([55.7558, 37.6173], 11);
    switchTileLayer('osm');
}

function extractStreet(feature) {
    return feature.properties['addr:street'] || 'Улица не указана';
}

function loadGeoJSON(url) {
    fetch(url)
        .then(res => {
            if (!res.ok) throw new Error('Файл не найден. Проверь путь и Live Server.');
            return res.json();
        })
        .then(data => {
            if (data.features) allFeatures = allFeatures.concat(data.features);
            buildStreetFilter();
            buildMetroFilter();
            applyFilters();
        })
        .catch(err => {
            console.error('Ошибка загрузки данных:', err);
            alert('Не удалось загрузить toilets.geojson.');
        });
}

function loadMetro(url) {
    fetch(url)
        .then(res => {
            if (!res.ok) throw new Error('metro.geojson не найден');
            return res.json();
        })
        .then(data => {
            if (data.features) metroFeatures = data.features;
            console.log('Метро загружено:', metroFeatures.length, 'станций');
        })
        .catch(err => {
            console.error('Ошибка загрузки метро:', err);
        });
}

function buildStreetFilter() {
    let streets = new Set();
    allFeatures.forEach(f => {
        let s = extractStreet(f);
        if (s !== 'Улица не указана') streets.add(s);
    });

    let select = document.getElementById('street-filter');
    select.innerHTML = '<option value="All">Все улицы</option>';
    Array.from(streets).sort().forEach(s => {
        let opt = document.createElement('option');
        opt.value = s;
        opt.textContent = s;
        select.appendChild(opt);
    });
}

function buildMetroFilter() {
    let stations = new Set();
    metroFeatures.forEach(m => {
        let name = m.properties && m.properties.name;
        if (name) stations.add(name);
    });

    let select = document.getElementById('metro-filter');
    select.innerHTML = '<option value="All">Все станции</option>';
    Array.from(stations).sort().forEach(s => {
        let opt = document.createElement('option');
        opt.value = s;
        opt.textContent = s;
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
        let icon = f.properties.fee === "yes" ? iconPaid : 
                   f.properties.fee === "no" ? iconFree : iconUnknown;

        let marker = L.marker([lat, lon], { icon: icon })
            .bindPopup(createPopup(f));

        // Если адрес не указан в данных — подгружаем через Nominatim при открытии
        if (!f.properties['addr:street']) {
            marker.on('popupopen', function() {
                fetchAddress(lat, lon, makeAddressId(lat, lon));
            });
        }

        marker.addTo(clusterGroup);
    });

    currentLayer = clusterGroup;
    currentLayer.addTo(map);
}

function applyFilters() {
    let selectedStreet = document.getElementById('street-filter').value;
    let selectedMetro = document.getElementById('metro-filter').value;

    let filtered = allFeatures.filter(f => {
        if (selectedStreet !== 'All') {
            if (extractStreet(f) !== selectedStreet) return false;
        }
        if (selectedMetro !== 'All') {
            let lat = f.geometry.coordinates[1];
            let lon = f.geometry.coordinates[0];
            let nearest = findNearestMetroName(lat, lon);
            if (nearest !== selectedMetro) return false;
        }
        return true;
    });

    renderMarkers(filtered);
}

function toggleControls() {
    let body = document.getElementById('controls-body');
    let arrow = document.getElementById('controls-arrow');
    body.classList.toggle('open');
    arrow.classList.toggle('open');
}

document.addEventListener('DOMContentLoaded', function () {
    createMap();
    loadMetro('../../data/metro.geojson');
    loadGeoJSON('../../data/toilets.geojson');

    document.getElementById('street-filter').addEventListener('change', applyFilters);
    document.getElementById('metro-filter').addEventListener('change', applyFilters);
    document.querySelectorAll('.layer-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTileLayer(btn.innerText));
    });
});