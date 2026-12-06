// Hàm tổng hợp Reducers (reduce, reduceRegion)
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-16-ham-tong-hop-reducers/
// Các bước đầu chỉnh từ code khóa End-to-End Google Earth Engine, (c) Ujaval Gandhi, giấy phép MIT.

// Tính thống kê trên một danh sách (List)
var myList = ee.List.sequence(1, 10);
print(myList);

// Dùng reducer để tính giá trị trung bình
var mean = myList.reduce(ee.Reducer.mean());
print(mean);

// Ranh giới 3321 xã mới (sau sắp xếp 2025)
var xa = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025');
var cucPhuong = xa.filter(ee.Filter.eq('com_name', 'Xã Cúc Phương'));
var geometry = cucPhuong.geometry();
Map.centerObject(cucPhuong, 12);
Map.addLayer(cucPhuong, {color: 'red'}, 'Xã Cúc Phương');

var s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED');

// Áp reducer lên cả bộ sưu tập ảnh
var filtered = s2.filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30))
  .filter(ee.Filter.date('2024-01-01', '2025-01-01'))
  .filter(ee.Filter.bounds(geometry))
  .select('B.*');

print(filtered.size());
var collMean = filtered.reduce(ee.Reducer.mean());
print('Reducer trên bộ sưu tập', collMean);

// Ảnh Sentinel-2 ngày 27/04/2024
var image = ee.Image('COPERNICUS/S2_SR_HARMONIZED/20240427T032521_20240427T034116_T48QWH');
var rgbVis = {min: 0, max: 2000, bands: ['B4', 'B3', 'B2']};
Map.addLayer(image, rgbVis, 'Sentinel-2 27/04/2024');

// Muốn giá trị trung bình từng band trong xã: dùng reduceRegion
var stats = image.select('B.*').reduceRegion({
  reducer: ee.Reducer.mean(),
  geometry: geometry,
  scale: 10,
  maxPixels: 1e10
});
print(stats);

// Kết quả là một Dictionary, lấy từng giá trị bằng getNumber()
print('Giá trị trung bình band B4', stats.getNumber('B4'));

var ndvi = image.normalizedDifference(['B8', 'B4']).rename('ndvi');
Map.addLayer(ndvi, {min: 0, max: 0.9, palette: ['#a50026', '#fee08b', '#1a9850']}, 'NDVI');

// Lời giải: NDVI trung bình của xã Cúc Phương
var ndviStats = ndvi.reduceRegion({
  reducer: ee.Reducer.mean(),
  geometry: geometry,
  scale: 10,
  maxPixels: 1e10
});
print('NDVI trung bình', ndviStats.getNumber('ndvi'));

// NDVI trung bình mùa khô 2024 của 129 xã tỉnh Ninh Bình
var ninhBinh = xa.filter(ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình'));
var anh = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filterBounds(ninhBinh)
  .filterDate('2024-01-01', '2024-05-01')
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30))
  .median();
var ndviNB = anh.normalizedDifference(['B8', 'B4']).rename('ndvi');

// reduceRegions: tính cho từng xã, mỗi xã thêm cột 'mean'
var ketQua = ndviNB.reduceRegions({
  collection: ninhBinh.select(['com_name']),
  reducer: ee.Reducer.mean(),
  scale: 30,
  tileScale: 4
});
print('5 xã NDVI cao nhất', ketQua.sort('mean', false).limit(5));
Export.table.toDrive({collection: ketQua, description: 'NDVI_xa_NinhBinh_2024', fileFormat: 'CSV'});

var dayRung = ndvi.gte(0.6)                 // 1 = NDVI >= 0,6; 0 = còn lại
  .multiply(ee.Image.pixelArea())           // diện tích mỗi pixel (m2)
  .divide(1e4).rename('ha');                // đổi sang ha
var dt = dayRung.reduceRegion({
  reducer: ee.Reducer.sum(),
  geometry: geometry,
  scale: 10,
  maxPixels: 1e10
});
var dtXa = geometry.area(1).divide(1e4);
print('Diện tích NDVI >= 0,6 (ha)', dt.get('ha'));
print('Tỷ lệ (%)', ee.Number(dt.get('ha')).divide(dtXa).multiply(100));

var muaKho = function(nam) {
  return ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
    .filterBounds(ninhBinh)
    .filterDate(nam + '-01-01', nam + '-05-01')
    .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30))
    .median()
    .normalizedDifference(['B8', 'B4']);
};
var chenh = muaKho(2024).subtract(muaKho(2019)).rename('dndvi');
var kqChenh = chenh.reduceRegions({
  collection: ninhBinh.select(['com_name', 'tinh_cu']),
  reducer: ee.Reducer.mean(),
  scale: 30,
  tileScale: 4
});
print('5 xã NDVI giảm nhiều nhất', kqChenh.sort('mean').limit(5));

var tinh = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_34_tinh_2025');
var modis = ee.ImageCollection('MODIS/061/MOD13Q1')
  .filterDate('2024-01-01', '2025-01-01')
  .select('NDVI');
var ndviNam = modis.mean().multiply(0.0001).rename('ndvi');   // 23 ảnh 16 ngày
var kqTinh = ndviNam.reduceRegions({
  collection: tinh.select(['pro_name']),
  reducer: ee.Reducer.mean(),
  scale: 250,
  tileScale: 4
});
print('5 tỉnh cao nhất', kqTinh.sort('mean', false).limit(5));
print('3 tỉnh thấp nhất', kqTinh.sort('mean').limit(3));
