// Xuất dữ liệu từ GEE (Export)
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-10-xuat-du-lieu-tren-gee/

// ===== Bước 1
// Ảnh tổng hợp mùa khô 2024-2025 cho xã Cúc Phương, giữ 4 kênh xanh lam, lục, đỏ, cận hồng ngoại
var xa = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025');
var xaCucPhuong = xa.filter(ee.Filter.and(
    ee.Filter.eq('com_name', 'Xã Cúc Phương'),
    ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình')));
var vung = xaCucPhuong.geometry();
var anhTrungVi = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.bounds(vung))
  .filter(ee.Filter.date('2024-11-01', '2025-05-01'))
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30))
  .median();
var anhXuat = anhTrungVi.select(['B2', 'B3', 'B4', 'B8']);
print('Kiểu dữ liệu sau median', anhXuat.bandTypes());

// Đổi về số nguyên 16 bit như ảnh gốc Sentinel-2 cho tệp nhẹ hơn, cắt theo ranh xã
var anhXuatGon = anhXuat.toUint16().clip(xaCucPhuong);
print('Kiểu dữ liệu sau toUint16', anhXuatGon.bandTypes());
var mauThat = {min: 0, max: 3000, bands: ['B4', 'B3', 'B2']};
Map.centerObject(xaCucPhuong, 12);
Map.addLayer(anhXuatGon, mauThat, 'Ảnh sẽ xuất');

// ===== Bước 2
// Xuất ảnh giữ nguyên giá trị phản xạ ra Google Drive, hệ tọa độ UTM vùng 48N
Export.image.toDrive({
  image: anhXuatGon,
  description: 'S2_CucPhuong_2025_goc',
  folder: 'GEE_bandolamnghiep',
  fileNamePrefix: 's2_cucphuong_2025_goc',
  region: vung,
  scale: 10,
  crs: 'EPSG:32648',
  maxPixels: 1e10
});

// ===== Bước 3
// Xuất ảnh đã tô màu (3 kênh RGB, 8 bit) để chèn vào bản đồ, báo cáo; không dùng để phân tích
var anhMau = anhXuatGon.visualize(mauThat);
Export.image.toDrive({
  image: anhMau,
  description: 'S2_CucPhuong_2025_mau',
  folder: 'GEE_bandolamnghiep',
  fileNamePrefix: 's2_cucphuong_2025_mau',
  region: vung,
  scale: 10,
  crs: 'EPSG:32648',
  maxPixels: 1e10
});

// ===== Bước 4
// Xuất bảng diện tích 129 xã Ninh Bình ra CSV để mở bằng Excel
var xaNinhBinh = xa.filter(ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình'))
  .map(function(motXa) {
    return motXa.set('dtHa', motXa.geometry().area(10).divide(1e4));
  });
print('Số dòng sẽ xuất', xaNinhBinh.size());
Export.table.toDrive({
  collection: xaNinhBinh,
  description: 'Dien_tich_xa_Ninh_Binh',
  folder: 'GEE_bandolamnghiep',
  fileNamePrefix: 'dien_tich_xa_ninh_binh',
  fileFormat: 'CSV',
  selectors: ['com_name', 'pro_name', 'gop_tu', 'dtHa']
});

// ===== Áp dụng
// Gói dữ liệu cho tổ tuần tra: dải 1 km quanh Vân Long (shapefile) và ảnh của dải đó (GeoTIFF)
var dacDung = ee.FeatureCollection('WCMC/WDPA/current/polygons')
  .filter(ee.Filter.eq('NAME', 'Vân Long'))
  .filter(ee.Filter.eq('DESIG', 'Khu Bảo tồn thiên nhiên'));
var vanLong = dacDung.geometry();
var vungDem = vanLong.buffer(1000, 1).difference(vanLong, 1);
var lopVungDem = ee.FeatureCollection([
  ee.Feature(vungDem, {ten: 'Dai 1 km quanh Van Long', dtHa: vungDem.area(1).divide(1e4)})
]);
Export.table.toDrive({
  collection: lopVungDem,
  description: 'Dai_1km_Van_Long_SHP',
  folder: 'GEE_bandolamnghiep',
  fileNamePrefix: 'dai_1km_van_long',
  fileFormat: 'SHP'
});

var anhVanLong = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.bounds(vungDem))
  .filter(ee.Filter.date('2024-11-01', '2025-05-01'))
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30))
  .median()
  .select(['B2', 'B3', 'B4', 'B8'])
  .toUint16()
  .clip(vungDem);
Export.image.toDrive({
  image: anhVanLong,
  description: 'S2_Dai_1km_Van_Long',
  folder: 'GEE_bandolamnghiep',
  fileNamePrefix: 's2_dai_1km_van_long',
  region: vungDem,
  scale: 10,
  crs: 'EPSG:32648',
  maxPixels: 1e10
});
Map.centerObject(vanLong, 12);
Map.addLayer(anhVanLong, mauThat, 'Ảnh dải 1 km quanh Vân Long');

// ===== Bài tập 1
// Ước số điểm ảnh mỗi kênh trước khi xuất: diện tích chia cho diện tích một điểm ảnh
var dienTich = vung.area(10);
print('Số điểm ảnh mỗi kênh ở 10 m', dienTich.divide(10 * 10).round());
print('Số điểm ảnh mỗi kênh ở 30 m', dienTich.divide(30 * 30).round());

// ===== Bài tập 2
// Xuất ranh bốn khu rừng đặc dụng ra KML để mở bằng Google Earth
var tinh = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_34_tinh_2025');
var ninhBinh = tinh.filter(ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình'));
var bonKhu = ee.FeatureCollection('WCMC/WDPA/current/polygons')
  .filter(ee.Filter.bounds(ninhBinh.geometry()))
  .filter(ee.Filter.inList('DESIG', ['Vườn quốc gia', 'Khu Bảo tồn thiên nhiên', 'Khu Bảo vệ cảnh quan']));
print('Số khu sẽ xuất', bonKhu.size());
Export.table.toDrive({
  collection: bonKhu,
  description: 'Rung_dac_dung_Ninh_Binh_KML',
  folder: 'GEE_bandolamnghiep',
  fileNamePrefix: 'rung_dac_dung_ninh_binh',
  fileFormat: 'KML',
  selectors: ['NAME', 'DESIG', 'STATUS_YR']
});

// ===== Bài tập 3
// Lưu ảnh tổng hợp thành asset để lần sau gọi lại ngay, không phải tính lại
// Thay ten-du-an-cua-ban bằng tên dự án Cloud của bạn
Export.image.toAsset({
  image: anhXuatGon,
  description: 'S2_CucPhuong_2025_asset',
  assetId: 'projects/ten-du-an-cua-ban/assets/s2_cucphuong_2025',
  region: vung,
  scale: 10,
  maxPixels: 1e10
});
