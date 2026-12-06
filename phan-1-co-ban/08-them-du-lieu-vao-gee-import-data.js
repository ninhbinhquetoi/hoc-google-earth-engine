// Thêm dữ liệu vào GEE (Import data)
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-8-them-du-lieu-vao-gee-import-data/

// ===== Bước 3
// Gọi một lớp vector đã tải lên Earth Engine bằng đường dẫn asset (Asset ID)
// Với lớp của bạn, thay bằng 'projects/<tên-dự-án>/assets/<tên-lớp>'
var tinh = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_34_tinh_2025');
print('Số đối tượng', tinh.size());
print('Các cột thuộc tính', tinh.first().propertyNames());
Map.setCenter(106.0, 16.5, 5);
Map.addLayer(tinh, {color: 'gray'}, 'Lớp 34 tỉnh đã tải lên');

// ===== Bước 5
// Tạo lớp điểm ngay trong code: mỗi điểm là một Feature gồm hình (Point) và thuộc tính
var diem = ee.FeatureCollection([
  ee.Feature(ee.Geometry.Point([105.62, 20.31]), {ten: 'D1'}),
  ee.Feature(ee.Geometry.Point([105.83, 20.38]), {ten: 'D2'}),
  ee.Feature(ee.Geometry.Point([105.90, 20.25]), {ten: 'D3'}),
  ee.Feature(ee.Geometry.Point([106.55, 20.22]), {ten: 'D4'}),
  ee.Feature(ee.Geometry.Point([105.97, 20.25]), {ten: 'D5'}),
  ee.Feature(ee.Geometry.Point([105.85, 21.03]), {ten: 'D6'})
]);
print('Số điểm', diem.size());
Map.centerObject(diem, 8);
Map.addLayer(diem, {color: 'red'}, 'Điểm GPS');

// ===== Áp dụng
// Tra cứu từng điểm: thuộc xã nào, tỉnh nào, có nằm trong rừng đặc dụng không
var xa = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025');
var dacDung = ee.FeatureCollection('WCMC/WDPA/current/polygons')
  .filter(ee.Filter.bounds(diem.geometry()))
  .filter(ee.Filter.inList('DESIG', ['Vườn quốc gia', 'Khu Bảo tồn thiên nhiên', 'Khu Bảo vệ cảnh quan']));

var traCuu = function(motDiem) {
  var xaChua = xa.filterBounds(motDiem.geometry()).first();
  var khu = dacDung.filterBounds(motDiem.geometry());
  return motDiem.set({
    xa: xaChua.get('com_name'),
    tinh: xaChua.get('pro_name'),
    dacDung: khu.aggregate_array('NAME').join(', ')
  });
};
var ketQua = diem.map(traCuu);
print('Điểm', ketQua.aggregate_array('ten'));
print('Xã', ketQua.aggregate_array('xa'));
print('Tỉnh', ketQua.aggregate_array('tinh'));
print('Rừng đặc dụng', ketQua.aggregate_array('dacDung'));
Map.addLayer(xa.filter(ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình'))
    .style({color: 'black', fillColor: '00000000', width: 1}), {}, 'Ranh xã Ninh Bình');
Map.addLayer(dacDung, {color: 'green'}, 'Rừng đặc dụng');

// ===== Bài tập 1
// Một vùng chữ nhật cho bằng tọa độ: [kinh độ tây, vĩ độ nam, kinh độ đông, vĩ độ bắc]
var vung = ee.Geometry.Rectangle([105.55, 20.25, 105.70, 20.35]);
print('Diện tích vùng (ha)', vung.area(1).divide(1e4));
print('Các xã chạm vùng', xa.filterBounds(vung).aggregate_array('com_name'));
Map.addLayer(vung, {color: 'orange'}, 'Vùng chữ nhật');

// ===== Bài tập 2
var trongDacDung = ketQua.filter(ee.Filter.neq('dacDung', ''));
print('Số điểm trong rừng đặc dụng', trongDacDung.size(), trongDacDung.aggregate_array('ten'));

// ===== Bài tập 3
print('Số điểm theo tỉnh', ketQua.aggregate_histogram('tinh'));
