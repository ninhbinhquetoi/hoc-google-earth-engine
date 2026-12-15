// Xây dựng và đăng Earth Engine App
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-32-xay-dung-earth-engine-app/

// ===== Bước 1
// Dữ liệu và hai hàm tính toán, chưa có giao diện
var xa = ee.FeatureCollection(
  'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025');
var s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED');
var csPlus = ee.ImageCollection('GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED');

// Ảnh trung vị một năm, đã che mây, có thêm kênh ndvi
var layAnh = function(vung, nam) {
  return s2.filter(ee.Filter.bounds(vung))
    .filter(ee.Filter.calendarRange(nam, nam, 'year'))
    .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 70))
    .linkCollection(csPlus, ['cs'])
    .map(function(a) {
      var ndvi = a.normalizedDifference(['B8', 'B4']).rename('ndvi');
      return a.select(['B2', 'B3', 'B4', 'B8']).addBands(ndvi)
        .updateMask(a.select('cs').gte(0.6));
    })
    .median().clip(vung);
};
// NDVI trung bình và diện tích (ha) của bốn mức NDVI
var thongKe = function(anh, vung) {
  var n = anh.select('ndvi');
  var mucNdvi = ee.Image.cat([n.lt(0.2), n.gte(0.2).and(n.lt(0.4)),
    n.gte(0.4).and(n.lt(0.6)), n.gte(0.6)]).rename(['m1', 'm2', 'm3', 'm4']);
  var hecta = mucNdvi.multiply(ee.Image.pixelArea()).divide(10000);
  var tong = hecta.reduceRegion({
    reducer: ee.Reducer.sum(), geometry: vung, scale: 30, maxPixels: 1e9});
  return n.reduceRegion({
    reducer: ee.Reducer.mean(), geometry: vung, scale: 30, maxPixels: 1e9}).combine(tong);
};
var vungThu = xa.filter(ee.Filter.eq('com_name', 'Xã Cúc Phương')).geometry();
print('Thử hàm: xã Cúc Phương năm 2025', thongKe(layAnh(vungThu, 2025), vungThu));

// ===== Bước 2
// Bố cục: xóa giao diện mặc định, đặt bảng bên trái và bản đồ bên phải
var rong = {stretch: 'horizontal'};
var bang = ui.Panel({style: {width: '340px', padding: '8px'}});
var banDo = ui.Map();
ui.root.clear();
ui.root.add(bang);
ui.root.add(banDo);
var chonTinh = ui.Select({placeholder: 'Đang tải tỉnh...', style: rong});
var chonXa = ui.Select({placeholder: 'Chọn xã', disabled: true, style: rong});
var chonNam = ui.Select({
  items: ['2019', '2020', '2021', '2022', '2023', '2024', '2025'],
  value: '2025', style: rong});
var nutXem = ui.Button({label: 'Xem ảnh và NDVI', style: rong});
var trangThai = ui.Label('');
var khungSo = ui.Panel();
bang.add(ui.Label('NDVI theo xã', {fontSize: '22px', fontWeight: 'bold'}));
bang.add(ui.Label('Ảnh Sentinel-2, trung vị cả năm, đã che mây'));
bang.add(chonTinh).add(chonXa).add(chonNam).add(nutXem).add(trangThai).add(khungSo);

// Nạp xã của một tỉnh; maChon là xã chọn sẵn (nếu có); xong thì gọi hàm tiep
var napXa = function(tenTinh, maChon, tiep) {
  chonXa.setValue(null, false);
  chonXa.setDisabled(true);
  xa.filter(ee.Filter.eq('pro_name', tenTinh)).sort('com_name')
    .reduceColumns(ee.Reducer.toList(2), ['com_name', 'system:index'])
    .evaluate(function(kq, loi) {
      if (loi) { trangThai.setValue('Lỗi: ' + loi); return; }
      if (chonTinh.getValue() !== tenTinh) return;
      chonXa.items().reset(kq.list.map(function(d) {
        return {label: d[0], value: d[1]};
      }));
      chonXa.setDisabled(false);
      if (maChon) { chonXa.setValue(maChon, false); tiep(); }
    });
};
chonTinh.onChange(function(tenTinh) { napXa(tenTinh); });

// ===== Bước 3
// Chú giải: dải màu NDVI đặt góc dưới bên phải bản đồ
var mauThat = {bands: ['B4', 'B3', 'B2'], min: 0, max: 2500};
var mauNdvi = {min: 0, max: 0.9,
  palette: ['c9b38a', 'f2efc2', 'a6d96a', '1a9641', '00441b']};
var chuGiai = ui.Panel({style: {position: 'bottom-right', padding: '6px 10px'}});
chuGiai.add(ui.Label('NDVI', {fontWeight: 'bold', margin: '2px 8px'}));
chuGiai.add(ui.Thumbnail({
  image: ee.Image.pixelLonLat().select('longitude'),
  params: {bbox: [0, 0, 1, 0.1], dimensions: '200x16', format: 'png',
    min: 0, max: 1, palette: mauNdvi.palette},
  style: {margin: '0 8px', width: '200px', height: '16px'}
}));
chuGiai.add(ui.Panel({
  layout: ui.Panel.Layout.flow('horizontal'),
  widgets: [ui.Label('0'), ui.Label('0,45', {textAlign: 'center', stretch: 'horizontal'}),
    ui.Label('0,9')]
}));
banDo.add(chuGiai);

// ===== Bước 4
// Bấm nút: vẽ ảnh, tính số, ghi xã và năm vào đường link
var dangXem = null;  // nhớ ảnh và vùng đang hiện, các bài tập sau dùng lại
var xemXa = function() {
  var ma = chonXa.getValue(), nam = Number(chonNam.getValue());
  if (!ma) { trangThai.setValue('Hãy chọn tỉnh rồi chọn xã'); return; }
  var ranh = xa.filter(ee.Filter.eq('system:index', ma));
  var vung = ranh.geometry();
  var anh = layAnh(vung, nam);
  var lanNay = {anh: anh, vung: vung, nam: nam};
  dangXem = lanNay;
  banDo.layers().reset();
  banDo.addLayer(anh, mauThat, 'Màu thật ' + nam);
  banDo.addLayer(anh.select('ndvi'), mauNdvi, 'NDVI ' + nam);
  banDo.addLayer(ranh.style({color: 'red', fillColor: '00000000'}), {}, 'Ranh xã');
  banDo.centerObject(ranh);
  ui.url.set('xa', 'x' + ma);  // thêm chữ x để mã toàn chữ số không bị đổi thành số
  ui.url.set('nam', nam);
  khungSo.clear();
  trangThai.setValue('Đang tính...');
  thongKe(anh, vung).evaluate(function(k, loi) {
    if (dangXem !== lanNay) return;  // người dùng đã bấm xem xã khác
    if (loi) { trangThai.setValue('Lỗi: ' + loi); return; }
    trangThai.setValue('Năm ' + nam + ', NDVI trung bình: ' + k.ndvi.toFixed(3));
    var ten = ['dưới 0,2', '0,2 đến 0,4', '0,4 đến 0,6', 'từ 0,6 trở lên'];
    [k.m1, k.m2, k.m3, k.m4].forEach(function(ha, i) {
      khungSo.add(ui.Label('NDVI ' + ten[i] + ': ' + Math.round(ha) + ' ha'));
    });
  });
};
nutXem.onClick(xemXa);

// ===== Bước 5
// Khi mở app: đọc xã và năm trong đường link, không có thì lấy xã Cúc Phương năm 2025
var maDau = String(ui.url.get('xa', 'x000000000000000002f6')).slice(1);
chonNam.setValue(String(ui.url.get('nam', 2025)), false);
var tinhDau = xa.filter(ee.Filter.eq('system:index', maDau)).first().get('pro_name');
ee.Dictionary({
  ten: xa.aggregate_array('pro_name').distinct().sort(), dau: tinhDau
}).evaluate(function(kq, loi) {
  if (loi) { trangThai.setValue('Lỗi: ' + loi); return; }
  chonTinh.items().reset(kq.ten);
  chonTinh.setPlaceholder('Chọn tỉnh');
  chonTinh.setValue(kq.dau, false);
  napXa(kq.dau, maDau, xemXa);
});

// ===== Bài tập 1
// Thanh trượt làm mờ lớp NDVI để nhìn ảnh màu thật bên dưới
var truotMo = ui.Slider({min: 0, max: 1, value: 1, step: 0.1, style: rong});
truotMo.onChange(function(doDam) {
  if (banDo.layers().length() > 1) banDo.layers().get(1).setOpacity(doDam);
});
nutXem.onClick(function() { truotMo.setValue(1, false); });  // ảnh mới thì về 1
bang.add(ui.Label('Độ đậm của lớp NDVI')).add(truotMo);

// ===== Áp dụng
// NDVI trung bình của xã qua từng năm, vẽ biểu đồ cột
var khungBieuDo = ui.Panel();
var nutNhieuNam = ui.Button({label: 'NDVI từ 2019 đến 2025', style: rong});
nutNhieuNam.onClick(function() {
  if (!dangXem) return;
  var vung = dangXem.vung;
  var cacNam = [2019, 2020, 2021, 2022, 2023, 2024, 2025].map(function(nam) {
    var tb = layAnh(vung, nam).select('ndvi').reduceRegion({
      reducer: ee.Reducer.mean(), geometry: vung, scale: 100, maxPixels: 1e9});
    return ee.Feature(null, {nam: String(nam), ndvi: tb.get('ndvi')});
  });
  var bieuDo = ui.Chart.feature.byFeature(ee.FeatureCollection(cacNam), 'nam', ['ndvi'])
    .setChartType('ColumnChart')
    .setOptions({title: 'NDVI trung bình từng năm', legend: {position: 'none'},
      vAxis: {viewWindow: {min: 0, max: 1}}, colors: ['1a9641']});
  khungBieuDo.clear();
  khungBieuDo.add(bieuDo);
});
bang.add(nutNhieuNam).add(khungBieuDo);

// ===== Bài tập 2
// Ô chọn kiểu màu cho lớp ảnh
var kieuMau = {
  'Màu thật': mauThat,
  'Hồng ngoại (rừng màu đỏ)': {bands: ['B8', 'B4', 'B3'], min: 0, max: 4000}
};
var chonMau = ui.Select({items: Object.keys(kieuMau), value: 'Màu thật', style: rong});
chonMau.onChange(function(ten) {
  if (banDo.layers().length() === 0) return;
  banDo.layers().get(0).setVisParams(kieuMau[ten]);
  banDo.layers().get(1).setShown(false);  // tắt lớp NDVI để thấy ảnh
});
nutXem.onClick(function() { chonMau.setValue('Màu thật', false); });
bang.add(ui.Label('Kiểu màu của ảnh')).add(chonMau);

// ===== Bài tập 3
// Tạo link tải ảnh NDVI đang xem (app không có thẻ Tasks nên không dùng được Export)
var nutTai = ui.Button({label: 'Tạo link tải ảnh NDVI', style: rong});
var nhanTai = ui.Label('');
nutTai.onClick(function() {
  if (!dangXem) return;
  nhanTai.setValue('Đang tạo link...');
  nhanTai.setUrl(null);
  dangXem.anh.select('ndvi').visualize(mauNdvi).getThumbURL(
    {region: dangXem.vung.bounds(), dimensions: 1000, format: 'png'},
    function(link, loi) {
      nhanTai.setValue(loi ? 'Lỗi: ' + loi : 'Bấm để mở ảnh PNG');
      if (!loi) nhanTai.setUrl(link);
    });
});
bang.add(nutTai).add(nhanTai);
