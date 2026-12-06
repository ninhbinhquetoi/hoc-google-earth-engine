// Làm việc với bộ sưu tập ảnh (Image Collections)
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-4-lam-viec-voi-bo-suu-tap-anh-image-collections/

// ===== Bước 2
// Tải bộ sưu tập ảnh Sentinel-2 mức 2A (đã hiệu chỉnh khí quyển)
var anhSentinel = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED');

// Tham số hiển thị màu thật: band đỏ (B4), lục (B3), lam (B2)
var mauThat = {min: 0, max: 3000, bands: ['B4', 'B3', 'B2']};

// Đưa bản đồ tới xã Cúc Phương: kinh độ, vĩ độ, mức phóng
Map.setCenter(105.655, 20.298, 11);
Map.addLayer(anhSentinel, mauThat, 'Sentinel-2, cả bộ sưu tập');

// ===== Bước 3
// Một điểm ở giữa xã Cúc Phương
var diemCucPhuong = ee.Geometry.Point([105.655, 20.298]);

// Giữ các ảnh phủ điểm này (lọc theo vị trí sẽ học kỹ ở Bài 5)
var anhPhuDiem = anhSentinel.filterBounds(diemCucPhuong);
print('Số ảnh Sentinel-2 phủ điểm', anhPhuDiem.size());
print('Ảnh đầu tiên', anhPhuDiem.first());

// ===== Bước 4
// Gọi một ảnh theo ID: ID bộ sưu tập + '/' + system:index của ảnh
var anhNgay12 = ee.Image('COPERNICUS/S2_SR_HARMONIZED/20250112T033111_20250112T033408_T48QWH');
print('Ngày chụp', anhNgay12.date());
print('Tên các band', anhNgay12.bandNames());
Map.addLayer(anhNgay12, mauThat, 'Ảnh 12/01/2025, màu thật');

// Màu giả hồng ngoại: B8 (cận hồng ngoại), B4 (đỏ), B3 (lục); cây xanh hiện màu đỏ
var mauGia = {min: 0, max: 4000, bands: ['B8', 'B4', 'B3']};
Map.addLayer(anhNgay12, mauGia, 'Ảnh 12/01/2025, màu giả');

// ===== Áp dụng
// Hai điểm mẫu: một điểm rừng trong vườn quốc gia, một điểm ruộng phía đông xã
var diemRung = ee.Geometry.Point([105.62, 20.31]);
var diemRuong = ee.Geometry.Point([105.7708, 20.3021]);
var bandCanXem = anhNgay12.select(['B8', 'B4', 'B3']);
print('Rừng: B8, B4, B3', bandCanXem.reduceRegion(ee.Reducer.first(), diemRung, 10));
print('Ruộng: B8, B4, B3', bandCanXem.reduceRegion(ee.Reducer.first(), diemRuong, 10));
Map.addLayer(diemRung, {color: 'yellow'}, 'Điểm rừng');
Map.addLayer(diemRuong, {color: 'cyan'}, 'Điểm ruộng');

// ===== Bài tập 1
// Tâm Vườn quốc gia Bạch Mã (Huế), lấy từ ranh WDPA
Map.setCenter(107.782, 16.137, 11);

// ===== Bài tập 2
var anhLandsat9 = ee.ImageCollection('LANDSAT/LC09/C02/T1_L2');
print('Số ảnh Landsat 9 phủ điểm', anhLandsat9.filterBounds(diemCucPhuong).size());
// Landsat mức 2 lưu số nguyên, khoảng hiển thị khác Sentinel-2
var mauThatLandsat = {min: 7000, max: 14000, bands: ['SR_B4', 'SR_B3', 'SR_B2']};
Map.addLayer(anhLandsat9, mauThatLandsat, 'Landsat 9, cả bộ sưu tập');

// ===== Bài tập 3
var anhRadar = ee.ImageCollection('COPERNICUS/S1_GRD');
var radarCucPhuong = anhRadar.filterBounds(diemCucPhuong);
print('Số ảnh Sentinel-1 phủ điểm', radarCucPhuong.size());
// Chỉ chọn band VV sau khi đã giữ ảnh phủ Cúc Phương: ảnh ở vùng cực không có band này
Map.addLayer(radarCucPhuong.select('VV'), {min: -25, max: 0}, 'Sentinel-1, band VV');
