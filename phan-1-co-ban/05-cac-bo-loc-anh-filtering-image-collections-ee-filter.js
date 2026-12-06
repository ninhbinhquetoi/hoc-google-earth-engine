// Các bộ lọc ảnh (Filtering Image Collections, ee.Filter)
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-5-cac-bo-loc-anh-filtering-image-collections-ee-filter/

// ===== Bước 1
// Ranh xã Cúc Phương từ lớp 3.321 xã mới (dùng chung cả loạt bài)
var xa = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025');
var cucPhuong = xa.filter(ee.Filter.eq('com_name', 'Xã Cúc Phương'));
var vungCucPhuong = cucPhuong.geometry();
Map.centerObject(cucPhuong, 11);
Map.addLayer(cucPhuong, {color: 'red'}, 'Xã Cúc Phương');

// Bộ sưu tập ảnh Sentinel-2 mức 2A (Bài 4)
var anhSentinel = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED');

// Lọc theo vị trí: giữ các ảnh chạm vào ranh xã
var theoViTri = anhSentinel.filter(ee.Filter.bounds(vungCucPhuong));
print('1. Phủ xã Cúc Phương', theoViTri.size());

// ===== Bước 2
// Lọc theo thời gian: mùa khô từ 01/11/2024 tới hết 30/04/2025 (ngày cuối không tính)
var theoNgay = theoViTri.filter(ee.Filter.date('2024-11-01', '2025-05-01'));
print('2. Thêm: mùa khô 2024-2025', theoNgay.size());

// ===== Bước 3
// Lọc theo thuộc tính: phần trăm mây của cả cảnh ảnh dưới 10
var itMay = theoNgay.filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 10));
print('3. Thêm: mây dưới 10 %', itMay.size());
print('Mã các ảnh còn lại', itMay.aggregate_array('system:index'));

// ===== Bước 4
// Viết nối ba bộ lọc thành một chuỗi
var anhLoc = anhSentinel
  .filter(ee.Filter.bounds(vungCucPhuong))
  .filter(ee.Filter.date('2024-11-01', '2025-05-01'))
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 10));
print('Nối chuỗi, cùng kết quả', anhLoc.size());

// Xếp theo lượng mây tăng dần rồi lấy ảnh đầu tiên
var anhQuangNhat = anhLoc.sort('CLOUDY_PIXEL_PERCENTAGE').first();
print('Ảnh ít mây nhất', anhQuangNhat.date(), anhQuangNhat.get('CLOUDY_PIXEL_PERCENTAGE'));
var mauThat = {min: 0, max: 3000, bands: ['B4', 'B3', 'B2']};
Map.addLayer(anhQuangNhat, mauThat, 'Ảnh ít mây nhất mùa khô');

// ===== Áp dụng
// Ảnh năm 2024 phủ xã Cúc Phương
var nam2024 = theoViTri.filter(ee.Filter.date('2024-01-01', '2025-01-01'));
// Mùa khô: tháng 11 đến tháng 4; mùa mưa: tháng 5 đến tháng 10
var muaKho = nam2024.filter(ee.Filter.or(
    ee.Filter.calendarRange(11, 12, 'month'),
    ee.Filter.calendarRange(1, 4, 'month')));
var muaMua = nam2024.filter(ee.Filter.calendarRange(5, 10, 'month'));
// Một bộ lọc đặt vào biến để dùng lại nhiều lần
var anhQuang = ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 10);
print('Mùa khô 2024: tổng, quang', muaKho.size(), muaKho.filter(anhQuang).size());
print('Mùa mưa 2024: tổng, quang', muaMua.size(), muaMua.filter(anhQuang).size());

// ===== Bài tập 1
var quangNhat2024 = nam2024.sort('CLOUDY_PIXEL_PERCENTAGE').first();
print('Ảnh ít mây nhất năm 2024', quangNhat2024.date(), quangNhat2024.get('CLOUDY_PIXEL_PERCENTAGE'));

// ===== Bài tập 2
var quangNhatMuaMua = muaMua.sort('CLOUDY_PIXEL_PERCENTAGE').first();
print('Ảnh ít mây nhất mùa mưa 2024', quangNhatMuaMua.date(),
    quangNhatMuaMua.get('CLOUDY_PIXEL_PERCENTAGE'));
Map.addLayer(quangNhatMuaMua, mauThat, 'Ảnh ít mây nhất mùa mưa 2024');

// ===== Bài tập 3
var landsat9 = ee.ImageCollection('LANDSAT/LC09/C02/T1_L2')
  .filter(ee.Filter.bounds(vungCucPhuong))
  .filter(ee.Filter.date('2024-11-01', '2025-05-01'));
print('Landsat 9 mùa khô', landsat9.size());
// Thuộc tính mây của Landsat tên là CLOUD_COVER
print('Phần trăm mây từng cảnh', landsat9.aggregate_array('CLOUD_COVER'));
print('Landsat 9 mây dưới 10 %', landsat9.filter(ee.Filter.lt('CLOUD_COVER', 10)).size());
