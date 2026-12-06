// Chào thế giới (Hello World)
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-goolge-earth-engine-chao-the-gioi-hello-world/

// ===== Bước 1
// Dòng code đầu tiên: in một câu ra tab Console
print('Xin chào Google Earth Engine');

// ===== Bước 2
// Biến kiểu chuỗi (chữ) đặt trong dấu nháy đơn
var tenXa = 'Xã Cúc Phương';
var tenTinh = 'Tỉnh Ninh Bình';
print(tenXa, tenTinh);

// Biến kiểu số: diện tích tự nhiên của xã, đơn vị ha
var dienTichHa = 13244;
print(dienTichHa);

// Ghép các chuỗi bằng dấu +
print(tenXa + ' thuộc ' + tenTinh);

// ===== Bước 3
// Danh sách: ba tỉnh có đất của Vườn quốc gia Cúc Phương
var cacTinh = ['Tỉnh Ninh Bình', 'Tỉnh Phú Thọ', 'Tỉnh Thanh Hóa'];
print(cacTinh);
print('Số tỉnh', cacTinh.length);
print('Tỉnh thứ nhất', cacTinh[0]);

// ===== Bước 4
// Từ điển: gom thông tin của xã vào một biến, mỗi mục là một cặp khóa: giá trị
var thongTinXa = {
  'ten': tenXa,
  'tinh': tenTinh,
  'dienTichHa': dienTichHa,
  'gopTu': ['Xã Văn Phương', 'Xã Cúc Phương']
};
print(thongTinXa);
print('Diện tích (ha)', thongTinXa['dienTichHa']);
print('Gộp từ', thongTinXa.gopTu);

// ===== Bước 5
// Hàm một tham số: đổi ha sang km² (1 km² = 100 ha)
var doiRaKm2 = function(soHa) {
  return soHa / 100;
};
print('Diện tích (km²)', doiRaKm2(dienTichHa));

// Hàm hai tham số: ghép tên xã và tên tỉnh
var gioiThieu = function(xa, tinh) {
  return xa + ' (' + tinh + ')';
};
print(gioiThieu(tenXa, tenTinh));
print(gioiThieu('Xã Gia Viễn', 'Tỉnh Ninh Bình'));

// ===== Áp dụng
// Phiếu thông tin Vườn quốc gia Cúc Phương (số liệu từ bộ WDPA)
var vuonCucPhuong = {
  'ten': 'Vườn quốc gia Cúc Phương',
  'namThanhLap': 1962,
  'dienTichKm2': 224.08,
  'hangIUCN': 'II',
  'cacTinh': cacTinh
};

// Hàm tính số năm từ khi thành lập tới một năm cho trước
var soNam = function(namThanhLap, namNay) {
  return namNay - namThanhLap;
};

var phieu = vuonCucPhuong.ten + ': thành lập năm ' + vuonCucPhuong.namThanhLap +
    ', ' + vuonCucPhuong.dienTichKm2 + ' km², trải trên ' +
    vuonCucPhuong.cacTinh.length + ' tỉnh';
print(phieu);
print('Số năm tính tới 2026', soNam(vuonCucPhuong.namThanhLap, 2026));

// ===== Xem trước
// Các số trên lấy từ bộ dữ liệu khu bảo tồn thế giới WDPA có sẵn trong Earth Engine
var khuBaoTon = ee.FeatureCollection('WCMC/WDPA/current/polygons');
var vuon = khuBaoTon.filter(ee.Filter.eq('NAME', 'Cúc Phương'));
print('Bản ghi WDPA', vuon.first().toDictionary(['NAME', 'DESIG', 'STATUS_YR', 'REP_AREA', 'IUCN_CAT']));
Map.centerObject(vuon, 11);
Map.addLayer(vuon, {color: 'green'}, 'Vườn quốc gia Cúc Phương');

// ===== Bài tập 1
var xaCuaToi = 'Xã Gia Viễn';
var tinhCuaToi = 'Tỉnh Ninh Bình';
print('Tôi ở ' + xaCuaToi + ', ' + tinhCuaToi);

// ===== Bài tập 2
// Sáu xã có trên 1.000 ha nằm trong Vườn quốc gia Cúc Phương
var cacXaTrongVuon = ['Xã Cúc Phương', 'Xã Yên Thủy', 'Xã Thành Vinh',
    'Xã Thạch Quảng', 'Xã Đại Đồng', 'Xã Yên Trị'];
print('Số xã', cacXaTrongVuon.length);
print('Xã đầu danh sách', cacXaTrongVuon[0]);
print('Xã cuối danh sách', cacXaTrongVuon[cacXaTrongVuon.length - 1]);

// ===== Bài tập 3
// Hàm tính tỷ lệ phần trăm, làm tròn một chữ số thập phân
var tyLePhanTram = function(phan, tong) {
  return Math.round(phan / tong * 1000) / 10;
};
// Phần đất của xã Cúc Phương nằm trong vườn: 11.356 ha
print('% diện tích xã nằm trong vườn', tyLePhanTram(11356, 13244));
print('% diện tích vườn thuộc xã', tyLePhanTram(11356, 22410));
