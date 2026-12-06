// Tính chỉ số trên bộ sưu tập ảnh (map và ảnh tổng hợp)
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-14-tinh-toan-cac-chi-so-tren-bo-suu-tap-anh-composite/

// ===== Bước 1
// Bộ ảnh Sentinel-2 mùa khô 2024-2025 phủ tỉnh Ninh Bình (sau sắp xếp 2025), mây dưới 20 %
var tinh = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_34_tinh_2025')
  .filter(ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình'));
var vungTinh = tinh.geometry();
var boAnh = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.bounds(vungTinh))
  .filter(ee.Filter.date('2024-11-01', '2025-05-01'))
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20));
print('Số ảnh trong bộ', boAnh.size());

// Hàm nhận MỘT ảnh, trả về chính ảnh đó có thêm kênh ndvi
var themNDVI = function(anh) {
  var ndvi = anh.normalizedDifference(['B8', 'B4']).rename('ndvi');
  return anh.addBands(ndvi);
};
// Thử hàm trên một ảnh trước khi chạy cho cả bộ
var anhThu = themNDVI(boAnh.first());
print('Kênh của ảnh thử', anhThu.bandNames());

// ===== Bước 2
// map(): chạy hàm cho từng ảnh trong bộ, được một bộ ảnh mới cùng số ảnh
var boAnhNDVI = boAnh.map(themNDVI);
print('Số ảnh sau map()', boAnhNDVI.size());
var ndviTongHop = boAnhNDVI.select('ndvi').median().clip(vungTinh);
var mauNdvi = {min: 0, max: 0.8, palette: ['#c9b38a', '#f2efc2', '#a6d96a', '#1a9641', '#00441b']};
Map.centerObject(vungTinh, 9);
Map.addLayer(ndviTongHop, mauNdvi, 'NDVI tổng hợp mùa khô');
Map.addLayer(tinh.style({color: '333333', fillColor: '00000000'}), {}, 'Ranh tỉnh');

// ===== Bước 3
// Tính NDVI từng ảnh rồi lấy trung vị, hay lấy trung vị rồi mới tính NDVI: so trên Vườn quốc gia Cúc Phương
var vuon = ee.FeatureCollection('WCMC/WDPA/current/polygons')
  .filter(ee.Filter.eq('NAME', 'Cúc Phương'))
  .filter(ee.Filter.eq('DESIG', 'Vườn quốc gia')).geometry();
var trungBinh = function(anhMotKenh, vung) {
  return anhMotKenh.reduceRegion({
    reducer: ee.Reducer.mean(), geometry: vung, scale: 10, maxPixels: 1e9
  }).values().get(0);
};
var cach1 = boAnhNDVI.select('ndvi').median();
var cach2 = boAnh.median().normalizedDifference(['B8', 'B4']);
print('Cúc Phương: tính NDVI từng ảnh rồi lấy trung vị', trungBinh(cach1, vuon));
print('Cúc Phương: lấy trung vị rồi mới tính NDVI', trungBinh(cach2, vuon));

// ===== Áp dụng
// Ghi NDVI trung bình của vườn vào từng ảnh năm 2025 (không lọc mây) bằng map() và set()
var ghiNDVI = function(anh) {
  var giaTri = anh.normalizedDifference(['B8', 'B4']).reduceRegion({
    reducer: ee.Reducer.mean(), geometry: vuon, scale: 30, maxPixels: 1e9
  }).get('nd');
  return anh.set('ndvi_tb', giaTri);
};
var anhVuon2025 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.bounds(vuon))
  .filter(ee.Filter.date('2025-01-01', '2026-01-01'))
  .map(ghiNDVI);
print('Số ảnh năm 2025', anhVuon2025.size());
print('NDVI trung bình, ảnh mây dưới 20 %',
    anhVuon2025.filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20)).aggregate_mean('ndvi_tb'));
print('NDVI trung bình, ảnh mây trên 80 %',
    anhVuon2025.filter(ee.Filter.gt('CLOUDY_PIXEL_PERCENTAGE', 80)).aggregate_mean('ndvi_tb'));
print('Ngày chụp, mây (%), NDVI trung bình',
    anhVuon2025.reduceColumns(ee.Reducer.toList(3), ['system:index', 'CLOUDY_PIXEL_PERCENTAGE', 'ndvi_tb']));

// ===== Bài tập 1
// Một hàm thêm ba chỉ số, map() cho cả bộ, rồi hiện ảnh tổng hợp MNDWI
var themChiSo = function(anh) {
  var ndvi = anh.normalizedDifference(['B8', 'B4']).rename('ndvi');
  var mndwi = anh.normalizedDifference(['B3', 'B11']).rename('mndwi');
  var ndbi = anh.normalizedDifference(['B11', 'B8']).rename('ndbi');
  return anh.addBands([ndvi, mndwi, ndbi]);
};
var tongHop3 = boAnh.map(themChiSo).median().clip(vungTinh);
print('Kênh chỉ số của ảnh tổng hợp', tongHop3.bandNames().slice(-3));
Map.addLayer(tongHop3.select('mndwi'), {min: -0.6, max: 0.6, palette: ['#f7f7f7', '#9ecae1', '#08306b']}, 'MNDWI tổng hợp');

// ===== Bài tập 2
// Đổi cả bộ ảnh ra độ phản xạ (nhân 0,0001) mà vẫn giữ ngày chụp
var doiPhanXa = function(anh) {
  return anh.multiply(0.0001).copyProperties(anh, ['system:time_start']);
};
var quenGiu = boAnh.map(function(anh) { return anh.multiply(0.0001); });
print('Quên copyProperties: ngày chụp', quenGiu.first().get('system:time_start'));
var boPhanXa = boAnh.map(doiPhanXa);
print('Có copyProperties: ngày chụp',
    ee.Date(boPhanXa.first().get('system:time_start')).format('dd/MM/YYYY', 'Asia/Ho_Chi_Minh'));

// ===== Bài tập 3
// Ảnh "xanh nhất": mỗi điểm ảnh lấy từ ảnh có NDVI cao nhất tại điểm đó
var xanhNhat = boAnhNDVI.qualityMosaic('ndvi');
print('Cúc Phương: NDVI ảnh trung vị', trungBinh(cach1, vuon));
print('Cúc Phương: NDVI ảnh xanh nhất', trungBinh(xanhNhat.select('ndvi'), vuon));
Map.addLayer(xanhNhat.clip(vungTinh), {bands: ['B4', 'B3', 'B2'], min: 0, max: 2500}, 'Ảnh xanh nhất');
