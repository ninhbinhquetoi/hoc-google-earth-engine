// Làm việc với dữ liệu vector
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-7-lam-viec-voi-du-lieu-vector/

// ===== Bước 1
// Hai lớp ranh giới hành chính sau sắp xếp năm 2025
var tinh = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_34_tinh_2025');
var xa = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025');
print('Số tỉnh', tinh.size());
print('Số xã, phường', xa.size());
print('Một xã mẫu', xa.first());
Map.setCenter(106.0, 16.5, 5);
Map.addLayer(tinh, {color: 'gray'}, '34 tỉnh');

// ===== Bước 2
// Lọc các xã của tỉnh Ninh Bình theo thuộc tính pro_name
var xaNinhBinh = xa.filter(ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình'));
print('Số xã, phường Ninh Bình', xaNinhBinh.size());
Map.centerObject(xaNinhBinh, 9);
Map.addLayer(xaNinhBinh, {color: 'blue'}, 'Xã Ninh Bình');

// Tô viền, bỏ nền bằng style(): màu viền, màu nền trong suốt, độ dày viền
var xaVien = xaNinhBinh.style({color: 'black', fillColor: '00000000', width: 1});
Map.addLayer(xaVien, {}, 'Xã Ninh Bình, chỉ viền');

// ===== Bước 3
// Tính diện tích từ ranh của từng xã (km²) rồi ghi thành thuộc tính mới dtKm2
var themDienTich = function(motXa) {
  return motXa.set('dtKm2', motXa.geometry().area(10).divide(1e6));
};
var xaCoDienTich = xaNinhBinh.map(themDienTich);

// Lọc theo số: các xã rộng trên 80 km²
var xaLon = xaCoDienTich.filter(ee.Filter.gt('dtKm2', 80));
print('Xã rộng trên 80 km²', xaLon.aggregate_array('com_name'));
Map.addLayer(xaLon.style({color: 'red', fillColor: 'ff000055', width: 2}), {}, 'Xã trên 80 km²');

// ===== Bước 4
// Xếp các xã theo diện tích giảm dần, lấy 5 xã đầu
var namXaLonNhat = xaCoDienTich.sort('dtKm2', false).limit(5);
print('5 xã rộng nhất', namXaLonNhat.aggregate_array('com_name'),
    namXaLonNhat.aggregate_array('dtKm2'));
print('Tổng diện tích 129 xã (km²)', xaCoDienTich.aggregate_sum('dtKm2'));

// ===== Áp dụng
// Rừng đặc dụng trong bộ khu bảo tồn WDPA: vườn quốc gia, khu bảo tồn thiên nhiên, khu bảo vệ cảnh quan
var khuBaoTon = ee.FeatureCollection('WCMC/WDPA/current/polygons');
var dacDung = khuBaoTon
  .filter(ee.Filter.bounds(xaNinhBinh.geometry()))
  .filter(ee.Filter.inList('DESIG', ['Vườn quốc gia', 'Khu Bảo tồn thiên nhiên', 'Khu Bảo vệ cảnh quan']));
print('Rừng đặc dụng ở Ninh Bình', dacDung.aggregate_array('NAME'), dacDung.aggregate_array('DESIG'));
Map.addLayer(dacDung, {color: 'green'}, 'Rừng đặc dụng');

// Xã nào của Ninh Bình chạm vào rừng đặc dụng
var xaCoDacDung = xaNinhBinh.filter(ee.Filter.bounds(dacDung.geometry()));
print('Xã chạm rừng đặc dụng', xaCoDacDung.size(), xaCoDacDung.aggregate_array('com_name'));
Map.addLayer(xaCoDacDung.style({color: 'yellow', fillColor: '00000000', width: 2}), {}, 'Xã có rừng đặc dụng');

// ===== Bài tập 1
var xaLamDong = xa.filter(ee.Filter.eq('pro_name', 'Tỉnh Lâm Đồng'));
print('Số xã, phường Lâm Đồng', xaLamDong.size());
Map.addLayer(xaLamDong.style({color: 'purple', fillColor: '00000000', width: 1}), {}, 'Xã Lâm Đồng');

// ===== Bài tập 2
// Bốn xã có đất Khu bảo tồn thiên nhiên đất ngập nước Vân Long
var xaVanLong = xaNinhBinh.filter(ee.Filter.inList('com_name',
    ['Xã Gia Trấn', 'Xã Gia Viễn', 'Xã Gia Hưng', 'Xã Gia Vân']));
print('Số xã lọc được', xaVanLong.size());
Map.addLayer(xaVanLong, {color: 'cyan'}, 'Bốn xã quanh Vân Long');

// ===== Bài tập 3
var thanhSon = xa.filter(ee.Filter.eq('com_name', 'Xã Thanh Sơn'));
print('Xã Thanh Sơn có ở các tỉnh', thanhSon.aggregate_array('pro_name'));
// Ghép hai điều kiện bằng ee.Filter.and() để lấy đúng một xã
var thanhSonNinhBinh = xa.filter(ee.Filter.and(
    ee.Filter.eq('com_name', 'Xã Thanh Sơn'),
    ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình')));
print('Xã Thanh Sơn của Ninh Bình', thanhSonNinhBinh.size());
Map.addLayer(thanhSonNinhBinh, {color: 'orange'}, 'Xã Thanh Sơn (Ninh Bình)');
