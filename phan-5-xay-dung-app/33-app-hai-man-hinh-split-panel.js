// App hai màn hình so ảnh trước và sau (Split Panel)
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-33-app-hai-man-hinh-split-panel/

// ===== Bước 1
// Hàm lấy ảnh Sentinel-2 trung vị, đã che mây, trong một khoảng ngày
var vungXem = ee.Geometry.Rectangle([106.95, 10.72, 107.11, 10.84]);
var s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED');
var csPlus = ee.ImageCollection('GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED');
var layBo = function(ngayDau, ngayCuoi) {
  return s2.filter(ee.Filter.bounds(vungXem)).filter(ee.Filter.date(ngayDau, ngayCuoi));
};
var layAnh = function(ngayDau, ngayCuoi) {
  return layBo(ngayDau, ngayCuoi).linkCollection(csPlus, ['cs'])
    .map(function(a) {
      var ndvi = a.normalizedDifference(['B8', 'B4']).rename('ndvi');
      return a.select(['B2', 'B3', 'B4']).addBands(ndvi)
        .updateMask(a.select('cs').gte(0.6));
    })
    .median();
};
print('Số ảnh trước (90 ngày từ 01/01/2019)', layBo('2019-01-01', '2019-04-01').size());
print('Số ảnh sau (90 ngày từ 25/11/2025)', layBo('2025-11-25', '2026-02-23').size());

// ===== Bước 2
// Hai bản đồ, nối với nhau, đặt vào màn hình chia đôi
var mauThat = {bands: ['B4', 'B3', 'B2'], min: 0, max: 2800};
var banDoTrai = ui.Map();
var banDoPhai = ui.Map();
banDoTrai.addLayer(layAnh('2019-01-01', '2019-04-01'), mauThat, 'Trước');
banDoPhai.addLayer(layAnh('2025-11-25', '2026-02-23'), mauThat, 'Sau');
// Linker: kéo hay phóng bản đồ này thì bản đồ kia đi theo
var noiBanDo = ui.Map.Linker([banDoTrai, banDoPhai]);
var manHinh = ui.SplitPanel({
  firstPanel: banDoTrai, secondPanel: banDoPhai,
  orientation: 'horizontal', wipe: true, style: {stretch: 'both'}
});
ui.root.widgets().reset([manHinh]);
banDoTrai.centerObject(vungXem, 13);

// ===== Bước 3
// Gắn cho mỗi bản đồ một thanh chọn ngày; kéo thanh thì vẽ lại ảnh bên đó
var kieuHien = mauThat;
var ganThanhNgay = function(banDo, viTri, tieuDe, ngay) {
  var nhan = ui.Label(''), lanMoi = 0;
  var ve = function(khoang) {  // khoang là ee.DateRange
    var dau = khoang.start(), cuoi = khoang.end();
    lanMoi += 1;
    var lanNay = lanMoi;
    banDo.layers().reset();
    banDo.addLayer(layAnh(dau, cuoi), kieuHien, tieuDe);
    nhan.setValue('Đang đếm ảnh...');
    ee.Dictionary({
      dau: dau.format('dd/MM/YYYY'), cuoi: cuoi.format('dd/MM/YYYY'),
      soAnh: layBo(dau, cuoi).size()
    }).evaluate(function(k, loi) {
      if (lanNay !== lanMoi) return;  // thanh đã kéo sang kỳ khác
      nhan.setValue(loi ? 'Lỗi: ' + loi :
        k.dau + ' đến ' + k.cuoi + ': ' + k.soAnh + ' ảnh');
    });
  };
  var thanh = ui.DateSlider({
    start: '2019-01-01', end: '2026-12-01', value: ngay, period: 90, onChange: ve});
  banDo.add(ui.Panel({
    widgets: [ui.Label(tieuDe, {fontWeight: 'bold'}), thanh, nhan],
    style: {position: viTri, width: '330px'}
  }));
  var veLai = function() {
    var moc = thanh.getValue();  // hai mốc thời gian tính bằng mili giây
    ve(ee.DateRange(moc[0], moc[1]));
  };
  veLai();
  return {thanh: thanh, veLai: veLai};
};
var benTrai = ganThanhNgay(banDoTrai, 'bottom-left', 'Trước', '2019-01-01');
var benPhai = ganThanhNgay(banDoPhai, 'bottom-right', 'Sau', '2025-11-25');

// ===== Bài tập 1
// Nút đổi giữa kiểu vuốt và kiểu hai bản đồ cạnh nhau
var nutKieu = ui.Button({
  label: 'Đổi: vuốt / cạnh nhau', style: {position: 'top-center'}});
nutKieu.onClick(function() {
  manHinh.setWipe(!manHinh.getWipe());
});
banDoTrai.add(nutKieu);

// ===== Áp dụng
// Nơi trước xanh (NDVI từ 0,5) mà sau trơ đất hoặc thành công trình (NDVI dưới 0,3)
var nhanMat = ui.Label('');
var nutMat = ui.Button('Tính diện tích mất thảm xanh');
nutMat.onClick(function() {
  var t = benTrai.thanh.getValue(), p = benPhai.thanh.getValue();
  var ndviTruoc = layAnh(t[0], t[1]).select('ndvi');
  var ndviSau = layAnh(p[0], p[1]).select('ndvi');
  var mat = ndviTruoc.gte(0.5).and(ndviSau.lt(0.3)).selfMask();
  banDoPhai.layers().set(1, ui.Map.Layer(mat, {palette: ['ff00ff']}, 'Mất thảm xanh'));
  nhanMat.setValue('Đang tính...');
  mat.multiply(ee.Image.pixelArea()).divide(10000).rename('ha').reduceRegion({
    reducer: ee.Reducer.sum(), geometry: vungXem, scale: 20, maxPixels: 1e9
  }).get('ha').evaluate(function(ha, loi) {
    var nam = function(ms) { return new Date(ms).getUTCFullYear(); };
    nhanMat.setValue(loi ? 'Lỗi: ' + loi : 'Từ kỳ bắt đầu năm ' + nam(t[0]) +
      ' đến kỳ bắt đầu năm ' + nam(p[0]) + ': ' + Math.round(ha) + ' ha');
  });
});
banDoPhai.add(ui.Panel({
  widgets: [nutMat, nhanMat], style: {position: 'top-right', width: '330px'}}));

// ===== Bài tập 2
// Ô chọn kiểu hiển thị chung cho hai bên
var cacKieu = {
  'Màu thật': mauThat,
  'NDVI': {bands: ['ndvi'], min: 0, max: 0.9,
    palette: ['c9b38a', 'f2efc2', 'a6d96a', '1a9641', '00441b']}
};
var chonKieu = ui.Select({items: Object.keys(cacKieu), value: 'Màu thật'});
chonKieu.style().set('position', 'top-left');
chonKieu.onChange(function(ten) {
  kieuHien = cacKieu[ten];
  benTrai.veLai();
  benPhai.veLai();
});
banDoTrai.add(chonKieu);

// ===== Bài tập 3
// Ô chọn nơi cần xem: đổi vùng, vẽ lại hai bên, đưa bản đồ tới nơi đó
var cacNoi = {
  'Sân bay Long Thành (Đồng Nai)': [106.95, 10.72, 107.11, 10.84],
  'Đảo Vũ Yên (Hải Phòng)': [106.69, 20.83, 106.79, 20.90],
  'Vườn quốc gia Cúc Phương': [105.50, 20.22, 105.72, 20.40]
};
var chonNoi = ui.Select({
  items: Object.keys(cacNoi), value: 'Sân bay Long Thành (Đồng Nai)'});
chonNoi.style().set('position', 'top-left');
chonNoi.onChange(function(ten) {
  vungXem = ee.Geometry.Rectangle(cacNoi[ten]);
  benTrai.veLai();
  benPhai.veLai();
  nhanMat.setValue('');
  banDoTrai.centerObject(vungXem, 13);
});
banDoTrai.add(chonNoi);
