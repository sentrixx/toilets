// Данные метро (заполняются из scripts.js)
var metroFeatures = [];

// Кэш адресов чтобы не делать повторных запросов
var addressCache = {};

// Считает расстояние в метрах между двумя точками (формула Haversine)
function getDistance(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

// Возвращает только название ближайшей станции (для фильтрации)
function findNearestMetroName(lat, lon) {
    if (!metroFeatures.length) return null;
    let nearest = null, minDist = Infinity;
    metroFeatures.forEach(m => {
        if (!m.geometry || !m.geometry.coordinates) return;
        let mLat = m.geometry.coordinates[1];
        let mLon = m.geometry.coordinates[0];
        let dist = getDistance(lat, lon, mLat, mLon);
        if (dist < minDist) {
            minDist = dist;
            nearest = m.properties.name;
        }
    });
    return nearest;
}

// Возвращает строку с названием и расстоянием (для попапа)
function findNearestMetro(lat, lon) {
    if (!metroFeatures.length) return '🚇 Данные метро не загружены';
    let nearest = null, minDist = Infinity;
    metroFeatures.forEach(m => {
        if (!m.geometry || !m.geometry.coordinates) return;
        let mLat = m.geometry.coordinates[1];
        let mLon = m.geometry.coordinates[0];
        let dist = getDistance(lat, lon, mLat, mLon);
        if (dist < minDist) {
            minDist = dist;
            nearest = m.properties.name;
        }
    });
    return nearest ? `🚇 ${nearest} (${Math.round(minDist)} м)` : '🚇 Метро не найдено';
}

// Создаёт уникальный id для span с адресом
function makeAddressId(lat, lon) {
    return `addr-${lat.toFixed(5).replace(/\./g,'')}-${lon.toFixed(5).replace(/\./g,'')}`;
}

// Запрашивает адрес у Nominatim по координатам
function fetchAddress(lat, lon, elementId) {
    let key = `${lat.toFixed(5)},${lon.toFixed(5)}`;
    
    // Если уже запрашивали — берём из кэша
    if (addressCache[key]) {
        let el = document.getElementById(elementId);
        if (el) el.textContent = addressCache[key];
        return;
    }
    
    let url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=19&addressdetails=1&accept-language=ru`;
    
    fetch(url)
        .then(res => res.json())
        .then(data => {
            let a = data.address || {};
            let street = a.road || a.pedestrian || a.footway || a.path || '';
            let house = a.house_number || '';
            let suburb = a.suburb || a.city_district || a.neighbourhood || '';
            
            let result;
            if (street) {
                result = `${street}${house ? ', ' + house : ''}`;
            } else if (suburb) {
                result = suburb;
            } else {
                result = 'Адрес не определён';
            }
            
            addressCache[key] = result;
            let el = document.getElementById(elementId);
            if (el) el.textContent = result;
        })
        .catch(err => {
            console.error('Ошибка геокодирования:', err);
            let el = document.getElementById(elementId);
            if (el) el.textContent = 'Адрес не определён';
        });
}

function formatHours(hours) {
    if (!hours) return 'Режим не указан';
    return hours
        .replace(/Mo/g, 'Пн').replace(/Tu/g, 'Вт').replace(/We/g, 'Ср')
        .replace(/Th/g, 'Чт').replace(/Fr/g, 'Пт').replace(/Sa/g, 'Сб')
        .replace(/Su/g, 'Вс');
}
// Формирует текст для всплывающего окна
function createPopup(feature) {
    let p = feature.properties || {};
    let street = p['addr:street'] || '';
    let house = p['addr:housenumber'] || '';
    let lat = feature.geometry.coordinates[1];
    let lon = feature.geometry.coordinates[0];
    
    let address;
    if (street) {
        address = `${street}${house ? ', ' + house : ''}`;
    } else {
        // Если адреса нет в данных — будем подгружать через Nominatim
        let id = makeAddressId(lat, lon);
        address = `<span id="${id}">Загрузка адреса...</span>`;
    }
    
    let hours = formatHours(p.opening_hours);
    let fee = p.fee === "no" ? "✅ Бесплатно" : (p.fee === "yes" ? "❌ Платно" : "❓ Неизвестно");
    let metro = findNearestMetro(lat, lon);

    return `<b>${address}</b><br>🕒 ${hours}<br>💰 ${fee}<br>${metro}`;
}

// Проверяет, что у точки есть координаты
function hasValidCoordinates(feature) {
    let coords = feature.geometry && feature.geometry.coordinates;
    if (!coords || coords.length < 2) return false;
    let lon = parseFloat(coords[0]), lat = parseFloat(coords[1]);
    return isFinite(lon) && isFinite(lat);
}

// Иконки маркеров
var iconFree = L.icon({
    iconUrl: '../../icons/free.png',
    iconSize: [28, 28], iconAnchor: [14, 28]
});
var iconPaid = L.icon({
    iconUrl: '../../icons/not_free.png',
    iconSize: [28, 28], iconAnchor: [14, 28]
});
var iconUnknown = L.icon({
    iconUrl: '../../icons/unknown.png',
    iconSize: [28, 28], iconAnchor: [14, 28]
});

// Подложки карты
var tileLayers = {
    'osm': {
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '', maxZoom: 19
    },
    'спутник': {
        url: 'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
        attribution: '', maxZoom: 19
    }
};