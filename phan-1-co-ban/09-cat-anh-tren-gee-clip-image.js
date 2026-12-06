// Cắt ảnh theo ranh (Clip image)
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-9-cat-anh-tren-gee-clip-image/

// ===== Bước 1
// Ảnh tổng hợp trung vị Sentinel-2 mùa khô 2024-2025 phủ tỉnh Ninh Bình (như Bài 6)
var tinh = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_34_tinh_2025');
var ninhBinh = tinh.filter(ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình'));
var anhLoc = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.bounds(ninhBinh.geometry()))
  .filter(ee.Filter.date('2024-11-01', '2025-05-01'))
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30));
var anhTrungVi = anhLoc.median();
var mauThat = {min: 0, max: 3000, bands: ['B4', 'B3', 'B2']};
Map.centerObject(ninhBinh, 9);
Map.addLayer(anhTrungVi, mauThat, 'Chưa cắt');

// ===== Bước 2
// Cắt ảnh theo ranh tỉnh: chỉ giữ điểm ảnh nằm trong ranh
var anhNinhBinh = anhTrungVi.clip(ninhBinh);
Map.addLayer(anhNinhBinh, mauThat, 'Cắt theo ranh tỉnh');

// ===== Bước 3
// Cắt theo ranh một xã, hiển thị tổ hợp màu giả (cận hồng ngoại, đỏ, lục): rừng hiện màu đỏ
var xa = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025');
var xaCucPhuong = xa.filter(ee.Filter.and(
    ee.Filter.eq('com_name', 'Xã Cúc Phương'),
    ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình')));
var mauGia = {min: 0, max: 4000, bands: ['B8', 'B4', 'B3']};
Map.centerObject(xaCucPhuong, 12);
Map.addLayer(anhTrungVi.clip(xaCucPhuong), mauGia, 'Xã Cúc Phương, màu giả');

// ===== Bước 4
// Cắt theo nhiều vùng một lúc: bốn khu rừng đặc dụng của Ninh Bình
var dacDung = ee.FeatureCollection('WCMC/WDPA/current/polygons')
  .filter(ee.Filter.bounds(ninhBinh.geometry()))
  .filter(ee.Filter.inList('DESIG', ['Vườn quốc gia', 'Khu Bảo tồn thiên nhiên', 'Khu Bảo vệ cảnh quan']));
var anhDacDung = anhTrungVi.clipToCollection(dacDung);
Map.centerObject(ninhBinh, 9);
Map.addLayer(anhDacDung, mauThat, 'Chỉ rừng đặc dụng');

// ===== Áp dụng
// Dải 1 km bao quanh Khu bảo tồn thiên nhiên Vân Long: vùng cần theo dõi lấn chiếm
var vanLong = dacDung.filter(ee.Filter.eq('NAME', 'Vân Long')).geometry();
var vungDem = vanLong.buffer(1000, 1).difference(vanLong, 1);
print('Diện tích Vân Long (ha)', vanLong.area(1).divide(1e4));
print('Diện tích dải 1 km bao quanh (ha)', vungDem.area(1).divide(1e4));
Map.centerObject(vanLong, 12);
Map.addLayer(anhTrungVi.clip(vungDem), mauThat, 'Dải 1 km quanh Vân Long');
Map.addLayer(ee.FeatureCollection(vanLong).style({color: 'green', fillColor: '00000000', width: 2}), {}, 'Ranh Vân Long');

// ===== Bài tập 1
// Cắt theo một vùng chữ nhật cho bằng tọa độ
var vungChuNhat = ee.Geometry.Rectangle([105.85, 20.20, 105.95, 20.28]);
print('Diện tích vùng chữ nhật (ha)', vungChuNhat.area(1).divide(1e4));
Map.centerObject(vungChuNhat, 13);
Map.addLayer(anhTrungVi.clip(vungChuNhat), mauThat, 'Vùng chữ nhật');

// ===== Bài tập 2
// ImageCollection không có hàm clip(): cắt từng ảnh bằng map()
var catTungAnh = anhLoc.map(function(anh) {
  return anh.clip(xaCucPhuong);
});
print('Số ảnh đã cắt', catTungAnh.size());
Map.centerObject(xaCucPhuong, 12);
Map.addLayer(catTungAnh.first(), mauThat, 'Ảnh đầu tiên, đã cắt');

// ===== Bài tập 3
// Dải 2 km bao quanh Vườn quốc gia Cúc Phương và các xã nằm trong dải đó
var cucPhuong = dacDung.filter(ee.Filter.eq('NAME', 'Cúc Phương')).geometry();
var dai2km = cucPhuong.buffer(2000, 1).difference(cucPhuong, 1);
print('Diện tích dải 2 km (ha)', dai2km.area(1).divide(1e4));
print('Các xã chạm dải 2 km', xa.filterBounds(dai2km).aggregate_array('com_name'));
Map.addLayer(anhTrungVi.clip(dai2km), mauThat, 'Dải 2 km quanh Cúc Phương');
