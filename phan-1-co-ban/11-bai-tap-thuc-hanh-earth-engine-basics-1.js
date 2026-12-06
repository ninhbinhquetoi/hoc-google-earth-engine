// Bài thực hành tổng hợp phần cơ bản
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-11-bai-tap-thuc-hanh-earth-engine-basics-1/

// ===== Bước 1
// Ranh Vườn quốc gia Xuân Thủy trong bộ khu bảo tồn WDPA (ôn Bài 7)
var xuanThuy = ee.FeatureCollection('WCMC/WDPA/current/polygons')
  .filter(ee.Filter.eq('NAME', 'Xuân Thủy'))
  .filter(ee.Filter.eq('DESIG', 'Vườn quốc gia'));
var vung = xuanThuy.geometry();
print('Số khu tìm được', xuanThuy.size());
print('Diện tích theo ranh (ha)', vung.area(1).divide(1e4));
Map.centerObject(xuanThuy, 12);
Map.addLayer(xuanThuy.style({color: 'yellow', fillColor: '00000000', width: 2}), {}, 'Ranh VQG Xuân Thủy');

// ===== Bước 2
// Ảnh Sentinel-2 hai mùa khô cách nhau 5 năm, mây cả cảnh dưới 20 % (ôn Bài 4, Bài 5)
var s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.bounds(vung))
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20));
var anh2020 = s2.filter(ee.Filter.date('2019-11-01', '2020-05-01'));
var anh2025 = s2.filter(ee.Filter.date('2024-11-01', '2025-05-01'));
print('Số ảnh mùa khô 2019-2020', anh2020.size());
print('Số ảnh mùa khô 2024-2025', anh2025.size());

// ===== Bước 3
// Ảnh tổng hợp trung vị, cắt theo ranh, tổ hợp màu giả: thực vật màu đỏ (ôn Bài 6, Bài 9)
var tongHop2020 = anh2020.median().clip(xuanThuy);
var tongHop2025 = anh2025.median().clip(xuanThuy);
var mauGia = {min: 0, max: 3000, bands: ['B8', 'B4', 'B3']};
Map.addLayer(tongHop2020, mauGia, 'Mùa khô 2019-2020');
Map.addLayer(tongHop2025, mauGia, 'Mùa khô 2024-2025');

// ===== Bước 4
// Các xã có đất trong vườn quốc gia (ôn Bài 7, Bài 8)
var xa = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025');
var xaTrongVuon = xa.filterBounds(vung);
print('Xã chạm ranh vườn', xaTrongVuon.aggregate_array('com_name'), xaTrongVuon.aggregate_array('pro_name'));

// ===== Bước 5
// Xuất hai ảnh và bảng xã về Google Drive (ôn Bài 10)
Export.image.toDrive({
  image: tongHop2020.select(['B2', 'B3', 'B4', 'B8']).toUint16(),
  description: 'Xuan_Thuy_2020',
  folder: 'GEE_bandolamnghiep',
  fileNamePrefix: 'xuan_thuy_mua_kho_2020',
  region: vung,
  scale: 10,
  crs: 'EPSG:32648',
  maxPixels: 1e10
});
Export.image.toDrive({
  image: tongHop2025.select(['B2', 'B3', 'B4', 'B8']).toUint16(),
  description: 'Xuan_Thuy_2025',
  folder: 'GEE_bandolamnghiep',
  fileNamePrefix: 'xuan_thuy_mua_kho_2025',
  region: vung,
  scale: 10,
  crs: 'EPSG:32648',
  maxPixels: 1e10
});
Export.table.toDrive({
  collection: xaTrongVuon,
  description: 'Xa_Xuan_Thuy',
  folder: 'GEE_bandolamnghiep',
  fileNamePrefix: 'xa_cham_vqg_xuan_thuy',
  fileFormat: 'CSV',
  selectors: ['com_name', 'pro_name', 'gop_tu']
});

// ===== Bài tập 1
// Ngày chụp của các ảnh góp vào ảnh tổng hợp 2024-2025
var ghiNgay = function(anh) {
  return anh.set('ngay', anh.date().format('YYYY-MM-dd'));
};
print('Ngày chụp 2024-2025', anh2025.map(ghiNgay).aggregate_array('ngay'));

// ===== Bài tập 2
// Mùa mưa 2025 (tháng 5 đến tháng 10): bao nhiêu ảnh, bao nhiêu ảnh mây dưới 20 %
var muaMua = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.bounds(vung))
  .filter(ee.Filter.date('2025-05-01', '2025-11-01'));
print('Ảnh mùa mưa 2025', muaMua.size());
print('Trong đó mây dưới 20 %', muaMua.filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20)).size());

// ===== Bài tập 3
// Làm lại cho Vườn quốc gia Cúc Phương: chỉ cần đổi tên khu
var cucPhuong = ee.FeatureCollection('WCMC/WDPA/current/polygons')
  .filter(ee.Filter.eq('NAME', 'Cúc Phương'))
  .filter(ee.Filter.eq('DESIG', 'Vườn quốc gia'));
var anhCucPhuong = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.bounds(cucPhuong.geometry()))
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20));
print('Cúc Phương: số ảnh 2019-2020', anhCucPhuong.filter(ee.Filter.date('2019-11-01', '2020-05-01')).size());
print('Cúc Phương: số ảnh 2024-2025', anhCucPhuong.filter(ee.Filter.date('2024-11-01', '2025-05-01')).size());
print('Cúc Phương: số xã chạm ranh', xa.filterBounds(cucPhuong.geometry()).size());
Map.addLayer(anhCucPhuong.filter(ee.Filter.date('2024-11-01', '2025-05-01')).median().clip(cucPhuong),
    mauGia, 'Cúc Phương 2024-2025');
