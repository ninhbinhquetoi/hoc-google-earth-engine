// Tính chỉ số NDVI, MNDWI, SAVI, NDBI trên GEE
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-13-tinh-toan-cac-chi-so-ndvi-mndwi-savi-ndbi-tren-gee/

// ===== Bước 1
// Vùng học: ba phường Hoa Lư (đô thị), Nam Hoa Lư (Tràng An) và Tây Hoa Lư, tỉnh Ninh Bình
var xa = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025');
var cacXa = ['Phường Hoa Lư', 'Phường Nam Hoa Lư', 'Phường Tây Hoa Lư'];
var vungXa = xa.filter(ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình'))
  .filter(ee.Filter.inList('com_name', cacXa));
var vung = vungXa.geometry();
Map.centerObject(vung, 11);

// Ảnh tổng hợp mùa khô 2024-2025: trung vị các ảnh Sentinel-2 mây dưới 20 %
var boAnh = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.bounds(vung))
  .filter(ee.Filter.date('2024-11-01', '2025-05-01'))
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20));
print('Số ảnh ghép', boAnh.size());
var anh = boAnh.median().clip(vung);
Map.addLayer(anh, {bands: ['B4', 'B3', 'B2'], min: 0, max: 2500}, 'Màu thật');
Map.addLayer(vungXa.style({color: 'yellow', fillColor: '00000000'}), {}, 'Ranh xã');

// Hàm tính giá trị trung bình của một ảnh một kênh trong vùng (học kỹ ở bài Reducers)
var trungBinh = function(anhMotKenh, vungTinh) {
  return anhMotKenh.reduceRegion({
    reducer: ee.Reducer.mean(), geometry: vungTinh, scale: 10, maxPixels: 1e9
  }).values().get(0);
};

// ===== Bước 2
// NDVI = (NIR - Red) / (NIR + Red). Sentinel-2: NIR là kênh B8, Red là kênh B4
var nir = anh.select('B8');
var red = anh.select('B4');
var ndviTuTinh = nir.subtract(red).divide(nir.add(red));
// Cách ngắn: normalizedDifference(['A', 'B']) tính đúng (A - B) / (A + B)
var ndvi = anh.normalizedDifference(['B8', 'B4']).rename('ndvi');
print('NDVI trung bình, tự viết công thức', trungBinh(ndviTuTinh, vung));
print('NDVI trung bình, normalizedDifference', trungBinh(ndvi, vung));
var mauNdvi = {min: 0, max: 0.8, palette: ['#c9b38a', '#f2efc2', '#a6d96a', '#1a9641', '#00441b']};
Map.addLayer(ndvi, mauNdvi, 'NDVI');

// ===== Bước 3
// MNDWI = (Green - SWIR1) / (Green + SWIR1): kênh B3 và B11. Nước cho giá trị dương
var mndwi = anh.normalizedDifference(['B3', 'B11']).rename('mndwi');
Map.addLayer(mndwi, {min: -0.6, max: 0.6, palette: ['#f7f7f7', '#9ecae1', '#08306b']}, 'MNDWI');
// Diện tích vùng có MNDWI lớn hơn một ngưỡng: đếm điểm ảnh, mỗi điểm 10 m x 10 m = 100 m2 = 0,01 ha
var dienTichNuoc = function(nguong) {
  var soDiem = mndwi.gt(nguong).selfMask().reduceRegion({
    reducer: ee.Reducer.count(), geometry: vung, scale: 10, maxPixels: 1e9
  }).get('mndwi');
  return ee.Number(soDiem).divide(100).round();
};
print('Mặt nước, ngưỡng MNDWI > 0 (ha)', dienTichNuoc(0));
print('Mặt nước, ngưỡng MNDWI > 0,2 (ha)', dienTichNuoc(0.2));
Map.addLayer(mndwi.gt(0).selfMask(), {palette: ['#ffd500']}, 'MNDWI > 0');
Map.addLayer(mndwi.gt(0.2).selfMask(), {palette: ['#0050ff']}, 'MNDWI > 0,2');

// ===== Bước 4
// SAVI = 1,5 x (NIR - Red) / (NIR + Red + 0,5). Hệ số 0,5 tính cho độ phản xạ 0-1,
// nên đổi số trong ảnh Sentinel-2 ra độ phản xạ bằng cách nhân 0,0001 trước
var phanXa = anh.multiply(0.0001);
var savi = phanXa.expression('1.5 * (b("B8") - b("B4")) / (b("B8") + b("B4") + 0.5)').rename('savi');
print('SAVI trung bình', trungBinh(savi, vung));
Map.addLayer(savi, mauNdvi, 'SAVI');

// ===== Bước 5
// NDBI = (SWIR1 - NIR) / (SWIR1 + NIR): kênh B11 và B8. Nhà cửa, đường, đất trống cho giá trị cao
var ndbi = anh.normalizedDifference(['B11', 'B8']).rename('ndbi');
Map.addLayer(ndbi, {min: -0.5, max: 0.2, palette: ['#1a9641', '#f7f7f7', '#d7301f']}, 'NDBI');
// NDBI trung bình từng phường: map() trên danh sách tên như Bài 12
var ndbiTungXa = ee.Dictionary.fromLists(cacXa, ee.List(cacXa).map(function(ten) {
  var mot = vungXa.filter(ee.Filter.eq('com_name', ten)).geometry();
  return trungBinh(ndbi, mot);
}));
print('NDBI trung bình từng phường', ndbiTungXa);

// ===== Áp dụng
// Phân vùng nhanh bằng ngưỡng chỉ số: 1 thực vật dày, 2 xây dựng và đất trống, 3 mặt nước
var lop = ee.Image(0)
  .where(ndvi.gt(0.5), 1)
  .where(ndbi.gt(0).and(ndvi.lt(0.3)), 2)
  .where(mndwi.gt(0.2), 3)
  .clip(vung).rename('lop');
Map.addLayer(lop.selfMask(), {min: 1, max: 3, palette: ['#1a9641', '#d7301f', '#1c7ed6']}, 'Phân vùng');
var dienTichLop = ee.List([1, 2, 3]).map(function(k) {
  var so = lop.eq(ee.Number(k)).selfMask().reduceRegion({
    reducer: ee.Reducer.count(), geometry: vung, scale: 10, maxPixels: 1e9
  }).get('lop');
  return ee.Number(so).divide(100).round();
});
print('Diện tích (ha): thực vật dày, xây dựng và đất trống, mặt nước',
    dienTichLop);
print('Tổng diện tích vùng (ha)', vung.area(1).divide(1e4).round());

// ===== Bài tập 1
// EVI = 2,5 x (NIR - Red) / (NIR + 6 x Red - 7,5 x Blue + 1), tính trên độ phản xạ
var evi = phanXa.expression('2.5 * (NIR - RED) / (NIR + 6 * RED - 7.5 * BLUE + 1)', {
  NIR: phanXa.select('B8'),
  RED: phanXa.select('B4'),
  BLUE: phanXa.select('B2')
}).rename('evi');
print('EVI trung bình', trungBinh(evi, vung));
Map.addLayer(evi, mauNdvi, 'EVI');

// ===== Bài tập 2
// Hàm tạo ảnh tổng hợp mùa khô bắt đầu từ 1/11 của năm cho trước, rồi so NDVI hai mùa khô
var ndviMuaKho = function(namBatDau) {
  var batDau = ee.Date.fromYMD(namBatDau, 11, 1);
  return ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
    .filter(ee.Filter.bounds(vung))
    .filter(ee.Filter.date(batDau, batDau.advance(6, 'month')))
    .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20))
    .median().clip(vung)
    .normalizedDifference(['B8', 'B4']);
};
print('NDVI trung bình mùa khô 2019-2020', trungBinh(ndviMuaKho(2019), vung));
print('NDVI trung bình mùa khô 2024-2025', trungBinh(ndviMuaKho(2024), vung));

// ===== Bài tập 3
// Mặt nước mùa khô 2024-2025 trong Vườn quốc gia Xuân Thủy
var xuanThuy = ee.FeatureCollection('WCMC/WDPA/current/polygons')
  .filter(ee.Filter.eq('NAME', 'Xuân Thủy'))
  .filter(ee.Filter.eq('DESIG', 'Vườn quốc gia')).geometry();
var mndwiXT = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.bounds(xuanThuy))
  .filter(ee.Filter.date('2024-11-01', '2025-05-01'))
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20))
  .median().clip(xuanThuy)
  .normalizedDifference(['B3', 'B11']).rename('mndwi');
var soDiemXT = mndwiXT.gt(0.2).selfMask().reduceRegion({
  reducer: ee.Reducer.count(), geometry: xuanThuy, scale: 10, maxPixels: 1e9
}).get('mndwi');
print('Xuân Thủy: mặt nước, MNDWI > 0,2 (ha)', ee.Number(soDiemXT).divide(100).round());
print('Xuân Thủy: diện tích vườn (ha)', xuanThuy.area(1).divide(1e4).round());
Map.addLayer(mndwiXT.gt(0.2).selfMask(), {palette: ['#1c7ed6']}, 'Mặt nước Xuân Thủy');
