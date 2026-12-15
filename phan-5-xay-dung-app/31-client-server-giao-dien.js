// Client, Server và các thành phần giao diện
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-31-client-server-giao-dien/

// ===== Bước 1
// JavaScript chạy trên máy bạn (client); đối tượng ee nằm trên máy chủ Google (server)
var soMay = 10;
var soEe = ee.Number(10);
print('JavaScript: 10 + 5', soMay + 5);
print('Sai: ee.Number(10) + 5', soEe + 5);
print('Đúng: ee.Number(10).add(5)', soEe.add(5));

var thuMuc = 'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/';
var tinh = ee.FeatureCollection(thuMuc + 'vn_34_tinh_2025');
var xa = ee.FeatureCollection(thuMuc + 'vn_3321_xa_2025');
var soXaNinhBinh = xa.filter(ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình')).size();
// if của JavaScript không biết giá trị còn nằm trên máy chủ
if (soXaNinhBinh.gt(1000)) {
  print('Sai: if nói Ninh Bình có hơn 1000 xã');
}
print('Số xã thật của Ninh Bình', soXaNinhBinh);
print('Đúng: hỏi máy chủ, có hơn 1000 xã không (1 có, 0 không)', soXaNinhBinh.gt(1000));

// ===== Bước 2
// getInfo(): dừng lại chờ máy chủ trả lời rồi mới chạy dòng sau
var soXa = xa.size().getInfo();
print('1. getInfo() trả về', soXa, typeof soXa);
print('2. Dòng này phải chờ getInfo() xong');

// evaluate(): gửi câu hỏi rồi chạy tiếp, khi có kết quả thì gọi hàm bên trong
tinh.size().evaluate(function(soTinh, loi) {
  if (loi) { print('Lỗi', loi); return; }
  print('4. evaluate() trả về', soTinh, typeof soTinh);
});
print('3. Dòng này không phải chờ evaluate()');

// ===== Bước 3
// Bảng điều khiển bên trái bản đồ: một nhãn, hai ô chọn
var bang = ui.Panel({style: {width: '330px', padding: '8px'}});
ui.root.insert(0, bang);
var rong = {stretch: 'horizontal'};
var trangThai = ui.Label('Đang tải danh sách tỉnh...');
var chonTinh = ui.Select({placeholder: 'Chọn tỉnh', style: rong});
var chonXa = ui.Select({placeholder: 'Chọn xã', disabled: true, style: rong});
bang.add(ui.Label('Tra cứu xã, phường', {fontWeight: 'bold', fontSize: '20px'}));
bang.add(chonTinh).add(chonXa).add(trangThai);
Map.setCenter(105.8, 20.3, 9);

// Nạp tên 34 tỉnh vào ô chọn thứ nhất
tinh.aggregate_array('pro_name').sort().evaluate(function(ten, loi) {
  if (loi) { trangThai.setValue('Lỗi: ' + loi); return; }
  chonTinh.items().reset(ten);
  trangThai.setValue('Đã nạp ' + ten.length + ' tỉnh, thành phố');
});

// Chọn tỉnh nào thì nạp xã của tỉnh đó vào ô chọn thứ hai
var napXa = function(tenTinh) {
  chonXa.setValue(null, false);
  chonXa.items().reset([]);
  chonXa.setDisabled(true);
  trangThai.setValue('Đang tải danh sách xã...');
  var xaTinh = xa.filter(ee.Filter.eq('pro_name', tenTinh)).sort('com_name');
  var tenVaMa = xaTinh.reduceColumns(ee.Reducer.toList(2), ['com_name', 'system:index']);
  tenVaMa.evaluate(function(kq, loi) {
    if (loi) { trangThai.setValue('Lỗi: ' + loi); return; }
    if (chonTinh.getValue() !== tenTinh) return;  // người dùng đã đổi sang tỉnh khác
    chonXa.items().reset(kq.list.map(function(d) { return {label: d[0], value: d[1]}; }));
    chonXa.setDisabled(false);
    trangThai.setValue(tenTinh + ': ' + kq.list.length + ' xã, phường');
  });
};
chonTinh.onChange(napXa);

// ===== Bước 4
// Thanh trượt chọn năm, nút bấm, và khung chứa kết quả
var truotNam = ui.Slider({min: 2001, max: 2025, value: 2025, step: 1, style: rong});
var nutXem = ui.Button({label: 'Xem xã này', style: rong});
var khungKetQua = ui.Panel();
bang.add(ui.Label('Năm vẽ biểu đồ NDVI')).add(truotNam).add(nutXem).add(khungKetQua);
var lopXa = null;

var xemXa = function() {
  var ma = chonXa.getValue();
  if (!ma) { trangThai.setValue('Hãy chọn tỉnh rồi chọn xã trước'); return; }
  var nam = truotNam.getValue();
  var xaChon = xa.filter(ee.Filter.eq('system:index', ma));
  if (lopXa) Map.remove(lopXa);
  lopXa = ui.Map.Layer(
    xaChon.style({color: 'red', fillColor: '00000000'}), {}, 'Xã đang chọn');
  Map.add(lopXa);
  Map.centerObject(xaChon);
  // NDVI MODIS 16 ngày, giá trị đã nhân sẵn 10000
  var boNdvi = ee.ImageCollection('MODIS/061/MOD13Q1').select(['NDVI', 'SummaryQA'])
    .filter(ee.Filter.calendarRange(nam, nam, 'year'))
    .map(function(a) {
      return a.select('NDVI').updateMask(a.select('SummaryQA').lte(1));  // che mây
    });
  var bieuDo = ui.Chart.image.series(boNdvi, xaChon, ee.Reducer.mean(), 250)
    .setOptions({title: 'NDVI x 10000, năm ' + nam, legend: {position: 'none'},
      vAxis: {viewWindow: {min: 0, max: 10000}}, hAxis: {format: 'MM'}});
  var nhanXa = ui.Label('Đang hỏi máy chủ...');
  khungKetQua.clear();
  khungKetQua.add(nhanXa).add(bieuDo);
  xaChon.first().toDictionary().evaluate(function(d, loi) {
    nhanXa.setValue(loi ? 'Lỗi: ' + loi : d.com_name + ': ' + d.area_km2 +
      ' km². Gộp từ: ' + d.gop_tu);
  });
};
nutXem.onClick(xemXa);

// ===== Bài tập 1
// Ô đánh dấu bật, tắt lớp ranh 34 tỉnh
var lopTinh = ui.Map.Layer(
  tinh.style({color: '1F6B45', fillColor: '00000000'}), {}, 'Ranh 34 tỉnh', false);
Map.add(lopTinh);
var oRanhTinh = ui.Checkbox({label: 'Hiện ranh 34 tỉnh', value: false});
oRanhTinh.onChange(function(bat) {
  lopTinh.setShown(bat);
});
bang.add(oRanhTinh);

// ===== Áp dụng
// Bấm một điểm trên bản đồ: điểm đó thuộc xã nào, xã gộp từ những xã cũ nào
var nhanDiem = ui.Label('Bấm vào bản đồ để hỏi điểm đó thuộc xã nào');
bang.add(nhanDiem);
var timXa = function(toaDo) {
  nhanDiem.setValue('Đang tìm...');
  var diem = ee.Geometry.Point([toaDo.lon, toaDo.lat]);
  var cot = ['com_name', 'pro_name', 'gop_tu'];
  xa.filter(ee.Filter.bounds(diem)).reduceColumns(ee.Reducer.toList(3), cot)
    .evaluate(function(kq, loi) {
      if (loi) { nhanDiem.setValue('Lỗi: ' + loi); return; }
      if (kq.list.length === 0) {
        nhanDiem.setValue('Điểm nằm ngoài ranh các xã');
        return;
      }
      var d = kq.list[0];
      nhanDiem.setValue(d[0] + ', ' + d[1] + '. Gộp từ: ' + d[2]);
    });
};
Map.onClick(timXa);
Map.style().set('cursor', 'crosshair');

// ===== Bài tập 2
// Kéo thanh trượt, đếm số xã rộng hơn ngưỡng diện tích
var nhanDem = ui.Label('');
var truotDienTich = ui.Slider({min: 0, max: 600, value: 100, step: 50, style: rong});
var demXa = function(nguong) {
  nhanDem.setValue('Đang đếm...');
  xa.filter(ee.Filter.gt('area_km2', nguong)).size().evaluate(function(so, loi) {
    if (truotDienTich.getValue() !== nguong) return;  // thanh trượt đã sang số khác
    nhanDem.setValue(loi ? 'Lỗi: ' + loi : so + ' xã rộng hơn ' + nguong + ' km²');
  });
};
truotDienTich.onChange(demXa);
bang.add(ui.Label('Diện tích xã (km²)')).add(truotDienTich).add(nhanDem);
demXa(100);

// ===== Bài tập 3
// Đếm xã của 34 tỉnh bằng một câu hỏi, thay cho 34 lần getInfo() trong vòng for
xa.aggregate_histogram('pro_name').evaluate(function(dem, loi) {
  if (loi) { print('Lỗi', loi); return; }
  // Từ đây dem là đối tượng JavaScript, dùng sort, map, vòng lặp thoải mái
  var tenTinh = Object.keys(dem).sort(function(a, b) { return dem[b] - dem[a]; });
  print('Nhiều xã nhất', tenTinh[0], dem[tenTinh[0]]);
  print('Ít xã nhất', tenTinh[33], dem[tenTinh[33]]);
  var soXaTinh = tenTinh.map(function(t) { return dem[t]; });
  print(ui.Chart.array.values(soXaTinh, 0, tenTinh).setChartType('ColumnChart')
    .setOptions({title: 'Số xã, phường của từng tỉnh', legend: {position: 'none'}}));
});
