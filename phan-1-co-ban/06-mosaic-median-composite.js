// Ghép ảnh Mosaic và ảnh tổng hợp Median Composite
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-6-mosaic-median-composite/

// ===== Bước 1
// Ranh tỉnh Ninh Bình mới (gộp Ninh Bình, Hà Nam, Nam Định năm 2025)
var tinh = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_34_tinh_2025');
var ninhBinh = tinh.filter(ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình'));
var vungNinhBinh = ninhBinh.geometry();
Map.centerObject(ninhBinh, 9);

// Ảnh Sentinel-2 phủ tỉnh, mùa khô 2024-2025, mây cả cảnh dưới 30 %
var anhLoc = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.bounds(vungNinhBinh))
  .filter(ee.Filter.date('2024-11-01', '2025-05-01'))
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30));
print('Số ảnh sau khi lọc', anhLoc.size());
print('Các ô lưới phủ tỉnh', anhLoc.aggregate_array('MGRS_TILE').distinct());

var mauThat = {min: 0, max: 3000, bands: ['B4', 'B3', 'B2']};
Map.addLayer(anhLoc, mauThat, 'Bộ ảnh đã lọc', false);

// ===== Bước 2
// Ghép mosaic: mỗi điểm ảnh lấy từ ảnh nằm trên cùng (ảnh mới nhất)
var anhGhep = anhLoc.mosaic();
Map.addLayer(anhGhep, mauThat, 'Mosaic', false);

// ===== Bước 3
// Ảnh tổng hợp trung vị: mỗi điểm ảnh lấy giá trị giữa của mọi ảnh phủ nó
var anhTrungVi = anhLoc.median();
Map.addLayer(anhTrungVi, mauThat, 'Median composite', false);

// Cắt theo ranh tỉnh cho gọn (cắt ảnh học kỹ ở Bài 9)
Map.addLayer(anhTrungVi.clip(ninhBinh), mauThat, 'Median, cắt theo tỉnh');
Map.addLayer(ninhBinh.style({color: 'red', fillColor: '00000000', width: 2}), {}, 'Ranh tỉnh');

// ===== Áp dụng
// Ảnh tổng hợp mùa mưa 2024 (tháng 5 đến tháng 10), nới ngưỡng mây lên 60 %
var anhMuaMua = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.bounds(vungNinhBinh))
  .filter(ee.Filter.date('2024-05-01', '2024-11-01'))
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 60));
print('Số ảnh mùa mưa', anhMuaMua.size());
Map.addLayer(anhMuaMua.median().clip(ninhBinh), mauThat, 'Median mùa mưa 2024');

// ===== Bài tập 1
// Xếp ảnh mây nhiều trước, mây ít sau: ảnh ít mây nhất nằm trên cùng khi ghép
var anhGhepItMay = anhLoc.sort('CLOUDY_PIXEL_PERCENTAGE', false).mosaic();
Map.addLayer(anhGhepItMay.clip(ninhBinh), mauThat, 'Mosaic, ảnh ít mây trên cùng');

// ===== Bài tập 2
// Gộp Landsat 8 và Landsat 9 thành một bộ rồi lấy trung vị
var landsat = ee.ImageCollection('LANDSAT/LC08/C02/T1_L2')
  .merge(ee.ImageCollection('LANDSAT/LC09/C02/T1_L2'))
  .filter(ee.Filter.bounds(vungNinhBinh))
  .filter(ee.Filter.date('2024-11-01', '2025-05-01'))
  .filter(ee.Filter.lt('CLOUD_COVER', 30));
print('Số ảnh Landsat 8 và 9', landsat.size());
var mauThatLandsat = {min: 7000, max: 14000, bands: ['SR_B4', 'SR_B3', 'SR_B2']};
Map.addLayer(landsat.median().clip(ninhBinh), mauThatLandsat, 'Landsat 8 + 9, median');

// ===== Bài tập 3
// Mỗi điểm ảnh có bao nhiêu ảnh góp vào ảnh tổng hợp
var soAnh = anhLoc.select('B2').count().clip(ninhBinh);
Map.addLayer(soAnh, {min: 0, max: 40, palette: ['white', 'green']}, 'Số ảnh mỗi điểm');
print('Số ảnh mỗi điểm: nhỏ nhất, lớn nhất',
    soAnh.reduceRegion(ee.Reducer.minMax(), vungNinhBinh, 100));
