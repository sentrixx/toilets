// Формирует текст для всплывающего окна
function createPopup(feature) {
    let p = feature.properties || {};
    let address = p.address || p.name || "Адрес не указан";
    let hours = p.opening_hours || p.hours || "Режим не указан";
    let fee = p.fee === "no" ? "✅ Бесплатно" : (p.fee === "yes" ? "❌ Платно" : "❓ Уточните");
    let district = p.district || p.admin_district || "Округ не указан";

    return `<b>${address}</b><br>🕒 ${hours}<br>💰 ${fee}<br>📍 ${district}`;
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
    iconUrl: 'https://cdn-icons-png.flaticon.com/512/2991/2991139.png',
    iconSize: [26, 26], iconAnchor: [13, 26]
});
var iconPaid = L.icon({
    iconUrl: 'https://cdn-icons-png.flaticon.com/512/2991/2991140.png',
    iconSize: [26, 26], iconAnchor: [13, 26]
});

// Подложки карты
var tileLayers = {
    'osm': {
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '© OpenStreetMap', maxZoom: 19
    },
    'yandex': {
        url: 'https://core-renderer-tiles.maps.yandex.net/tiles?l=map&x={x}&y={y}&z={z}',
        attribution: '© Яндекс Карты', maxZoom: 19
    }
};