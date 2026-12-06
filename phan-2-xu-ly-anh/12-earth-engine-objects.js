// Các đối tượng trong Earth Engine (Earth Engine Objects)
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-12-earth-engine-objects/

// ===== Bước 1
// ee.Number: số nằm trên máy chủ. Diện tích xã Cúc Phương và phần nằm trong Vườn quốc gia
var xa = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025');
var xaCucPhuong = xa.filter(ee.Filter.and(
    ee.Filter.eq('com_name', 'Xã Cúc Phương'),
    ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình'))).first();
var vuon = ee.FeatureCollection('WCMC/WDPA/current/polygons')
  .filter(ee.Filter.eq('NAME', 'Cúc Phương'))
  .filter(ee.Filter.eq('DESIG', 'Vườn quốc gia')).first();

var dtXa = xaCucPhuong.geometry().area(1).divide(1e4);
var dtTrongVuon = xaCucPhuong.geometry().intersection(vuon.geometry(), 1).area(1).divide(1e4);
print('Diện tích xã (ha)', dtXa);
print('Phần trong vườn quốc gia (ha)', dtTrongVuon);
print('Cộng bằng dấu + của JavaScript', dtXa + 1);
print('Tỷ lệ trong vườn (%)', dtTrongVuon.divide(dtXa).multiply(100));

// ===== Bước 2
// ee.List: danh sách trên máy chủ. Tên bốn khu rừng đặc dụng của Ninh Bình
var tinh = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_34_tinh_2025');
var ninhBinh = tinh.filter(ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình'));
var dacDung = ee.FeatureCollection('WCMC/WDPA/current/polygons')
  .filter(ee.Filter.bounds(ninhBinh.geometry()))
  .filter(ee.Filter.inList('DESIG', ['Vườn quốc gia', 'Khu Bảo tồn thiên nhiên', 'Khu Bảo vệ cảnh quan']));
var tenKhu = dacDung.aggregate_array('NAME');
print('Tên các khu', tenKhu);
print('Số khu', tenKhu.size());
print('Xếp theo vần', tenKhu.sort());

// Phần tử lấy ra bằng get() chưa rõ kiểu: ép kiểu bằng ee.String() rồi mới dùng hàm của chuỗi
var khuDau = ee.String(tenKhu.get(0));
print('Khu đầu tiên, viết hoa', khuDau.toUpperCase());

// ===== Bước 3
// ee.Dictionary: từ điển trên máy chủ. Thuộc tính của vườn quốc gia
var thongTin = vuon.toDictionary(['NAME', 'DESIG', 'STATUS_YR', 'REP_AREA']);
print('Thông tin vườn', thongTin);
var namThanhLap = ee.Number(thongTin.get('STATUS_YR'));
print('Số năm tính đến 2026', ee.Number(2026).subtract(namThanhLap));

// ===== Bước 4
// ee.Date: ngày tháng trên máy chủ. Ảnh Sentinel-2 mới nhất phủ vườn
var anhVuon = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.bounds(vuon.geometry()));
var anhMoiNhat = anhVuon.sort('system:time_start', false).first();
var ngayChup = anhMoiNhat.date();
// format() mặc định theo giờ UTC; thêm múi giờ Việt Nam để ra đúng ngày giờ địa phương
print('Ngày chụp ảnh mới nhất', ngayChup.format('dd/MM/YYYY HH:mm', 'Asia/Ho_Chi_Minh'));
print('Mây cả cảnh của ảnh đó (%)', anhMoiNhat.get('CLOUDY_PIXEL_PERCENTAGE'));

// Giờ hiện tại chỉ máy của bạn biết: lấy bằng JavaScript rồi đổi sang ee.Date
var homNay = ee.Date(Date.now());
print('Cách hôm nay (ngày)', homNay.difference(ngayChup, 'day').floor());
print('30 ngày trước là', homNay.advance(-30, 'day').format('dd/MM/YYYY', 'Asia/Ho_Chi_Minh'));

// ===== Áp dụng
// Lịch ảnh ít mây năm 2025 của Vườn quốc gia Cúc Phương: đếm ảnh mây dưới 20 % theo từng tháng
var demTheoThang = function(thang) {
  var dau = ee.Date.fromYMD(2025, thang, 1);
  var soAnh = anhVuon
    .filter(ee.Filter.date(dau, dau.advance(1, 'month')))
    .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20))
    .size();
  return soAnh;
};
var cacThang = ee.List.sequence(1, 12);
var soAnhTheoThang = cacThang.map(demTheoThang);
print('Số ảnh ít mây từng tháng 2025', soAnhTheoThang);
var lich = ee.Dictionary.fromLists(cacThang.map(function(t) {
  return ee.String('Tháng ').cat(ee.Number(t).format('%d'));
}), soAnhTheoThang);
print('Lịch ảnh ít mây 2025', lich);

// ===== Bài tập 1
// Đổi diện tích khai báo của bốn khu từ km² sang ha bằng map() trên ee.List
var dtKm2 = dacDung.aggregate_array('REP_AREA');
var dtHa = dtKm2.map(function(x) {
  return ee.Number(x).multiply(100);
});
print('Diện tích khai báo (ha)', dtHa);
print('Tổng (ha)', dtHa.reduce(ee.Reducer.sum()));

// ===== Bài tập 2
// Ghép chuỗi: câu giới thiệu vườn quốc gia từ thuộc tính
var cau = ee.String('Vườn quốc gia ')
  .cat(ee.String(thongTin.get('NAME')))
  .cat(' thành lập năm ')
  .cat(namThanhLap.format('%d'));
print(cau);

// ===== Bài tập 3
// Hàm trả về số ảnh ít mây của mùa khô kết thúc vào năm cho trước (1/11 năm trước đến hết tháng 4)
var demMuaKho = function(nam) {
  var batDau = ee.Date.fromYMD(ee.Number(nam).subtract(1), 11, 1);
  var ketThuc = batDau.advance(6, 'month');
  return anhVuon
    .filter(ee.Filter.date(batDau, ketThuc))
    .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20))
    .size();
};
var cacNam = ee.List.sequence(2019, 2025);
print('Số ảnh ít mây mỗi mùa khô 2019-2025', ee.Dictionary.fromLists(
    cacNam.map(function(n) { return ee.Number(n).format('%d'); }),
    cacNam.map(demMuaKho)));
