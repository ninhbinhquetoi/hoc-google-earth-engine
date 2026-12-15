// Bài thực hành: NDVI mùa khô của từng xã
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-18-bai-thuc-hanh-ndvi-mua-kho-theo-xa/

// ===== Bước 1
// Ranh giới 99 xã, phường của tỉnh Lào Cai (sau sắp xếp 2025)
var thuMuc = 'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/';
var xaLaoCai = ee.FeatureCollection(thuMuc + 'vn_3321_xa_2025')
  .filter(ee.Filter.eq('pro_name', 'Tỉnh Lào Cai'));
var vungTinh = ee.FeatureCollection(thuMuc + 'vn_34_tinh_2025')
  .filter(ee.Filter.eq('pro_name', 'Tỉnh Lào Cai')).geometry();
print('Số xã, phường', xaLaoCai.size());

// Tháng nào trời đủ quang? Tính cho 12 tháng, từ 05/2025 đến 04/2026
var csPlus = ee.ImageCollection('GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED');
var troiQuang = ee.FeatureCollection(ee.List.sequence(0, 11).map(function(k) {
  var dau = ee.Date('2025-05-01').advance(k, 'month');
  // 1 = điểm ảnh có ít nhất một lần nhìn quang trong tháng, 0 = cả tháng bị che
  var coQuang = csPlus.filter(ee.Filter.bounds(vungTinh))
    .filter(ee.Filter.date(dau, dau.advance(1, 'month')))
    .select('cs').max().gte(0.7).unmask(0);
  var tyLe = coQuang.reduceRegion({
    reducer: ee.Reducer.mean(), geometry: vungTinh, scale: 1000, maxPixels: 1e9
  }).getNumber('cs').multiply(100);
  return ee.Feature(null, {thang: dau.format('MM/YYYY'), tyLe: tyLe});
}));
print(ui.Chart.feature.byFeature(troiQuang, 'thang', ['tyLe'])
  .setChartType('ColumnChart')
  .setOptions({title: '% diện tích tỉnh có ít nhất một lần trời quang',
    legend: {position: 'none'}, colors: ['#1f6b45']}));

// ===== Bước 2
// Hàm làm trọn một mùa: lọc ảnh, che mây, tính NDVI từng ảnh, lấy trung vị
var ndviMua = function(tuNgay, denNgay, nguong) {
  return ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
    .filter(ee.Filter.bounds(vungTinh))
    .filter(ee.Filter.date(tuNgay, denNgay))
    .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 70))
    .linkCollection(csPlus, ['cs'])
    .map(function(anh) {
      return anh.updateMask(anh.select('cs').gte(nguong))
        .normalizedDifference(['B8', 'B4']);
    })
    .median().clip(vungTinh);
};
var ndviKho = ndviMua('2025-11-01', '2026-02-01', 0.7).rename('kho');
var ndviMuaMua = ndviMua('2025-05-01', '2025-10-01', 0.7).rename('mua');
// Hiệu hai mùa, chỉ có giá trị ở điểm ảnh cả hai mùa đều nhìn thấy
var chenh = ndviMuaMua.subtract(ndviKho).rename('chenh');
var anhBaKenh = ndviKho.addBands(ndviMuaMua).addBands(chenh);
// Bao nhiêu phần trăm tỉnh có dữ liệu? mask() = 1 ở điểm có, 0 ở điểm trống
print('% diện tích tỉnh có dữ liệu', anhBaKenh.mask().multiply(100).reduceRegion({
  reducer: ee.Reducer.mean(), geometry: vungTinh, scale: 500, maxPixels: 1e9
}));
var bangMau = ['#c9b38a', '#f2efc2', '#a6d96a', '#1a9641', '#00441b'];
var kieuNdvi = {min: 0.2, max: 0.9, palette: bangMau};
Map.centerObject(vungTinh, 9);
Map.addLayer(ndviKho, kieuNdvi, 'NDVI mùa khô');
Map.addLayer(ndviMuaMua, kieuNdvi, 'NDVI mùa mưa', false);

// ===== Bước 3
// Trung bình từng xã: ảnh ba kênh cho ra ba cột "kho", "mua", "chenh"
var tinhTheoXa = function(anh) {
  return anh.reduceRegions({
    collection: xaLaoCai, reducer: ee.Reducer.mean(), scale: 100, tileScale: 4
  });
};
var xaNdvi = tinhTheoXa(anhBaKenh);
// In gọn một bảng thành danh sách, mỗi dòng một xã
var inBang = function(tieuDe, bang, cot) {
  print(tieuDe, bang.reduceColumns(ee.Reducer.toList(cot.length), cot).get('list'));
};
var cao10 = xaNdvi.sort('kho', false).limit(10);
var thap10 = xaNdvi.sort('kho').limit(10);
inBang('10 xã NDVI mùa khô cao nhất', cao10, ['com_name', 'kho']);
inBang('10 xã NDVI mùa khô thấp nhất', thap10, ['com_name', 'kho']);
print('Trung bình của 99 xã, mùa khô', xaNdvi.aggregate_mean('kho'));

var veCot = function(bang, tieuDe, mau) {
  return ui.Chart.feature.byFeature(bang, 'com_name', ['kho'])
    .setChartType('BarChart')
    .setOptions({title: tieuDe, legend: {position: 'none'}, colors: [mau],
      hAxis: {viewWindow: {min: 0, max: 1}}, height: 320});
};
print(veCot(cao10, '10 xã NDVI mùa khô cao nhất', '#1a9641'));
print(veCot(thap10, '10 xã NDVI mùa khô thấp nhất', '#b07a2e'));

// ===== Bước 4
// Bản đồ tô màu theo xã: paint() tô mỗi xã bằng giá trị trong cột đã chọn
var veXa = function(cot) {
  return ee.Image().float().paint(xaNdvi, cot);
};
Map.addLayer(veXa('kho'), {min: 0.5, max: 0.85, palette: bangMau},
  'NDVI mùa khô theo xã');
Map.addLayer(veXa('chenh'),
  {min: -0.1, max: 0.1, palette: ['#8c510a', '#f5f5f5', '#01665e']},
  'Mùa mưa trừ mùa khô', false);
Map.addLayer(xaLaoCai.style({color: '555555', width: 1, fillColor: '00000000'}),
  {}, 'Ranh xã');

// So hai mùa
print('Trung bình của 99 xã: mùa mưa trừ mùa khô', xaNdvi.aggregate_mean('chenh'));
print('Số xã mùa mưa xanh hơn', xaNdvi.filter(ee.Filter.gt('chenh', 0)).size());
var cotSo = ['com_name', 'kho', 'chenh'];
inBang('5 xã mùa mưa xanh hơn nhiều nhất', xaNdvi.sort('chenh', false).limit(5), cotSo);
inBang('5 xã mùa mưa thấp hơn nhiều nhất', xaNdvi.sort('chenh').limit(5), cotSo);

// ===== Bước 5
// Xuất bảng CSV: sau khi Run, mở thẻ Tasks và bấm RUN ở dòng vừa hiện ra
Export.table.toDrive({
  collection: xaNdvi.sort('kho', false),
  description: 'ndvi_mua_kho_xa_lao_cai',
  folder: 'GEE',
  fileNamePrefix: 'ndvi_mua_kho_xa_lao_cai_2025_2026',
  fileFormat: 'CSV',
  selectors: ['comm_id', 'com_name', 'tinh_cu', 'kho', 'mua', 'chenh']
});

// ===== Bài tập 1
// Cùng mùa, năm trước: 11/2024 đến hết 01/2025
var khoTruoc = ndviMua('2024-11-01', '2025-02-01', 0.7);
var doi = ndviKho.subtract(khoTruoc).rename('doi');
var xaHaiNam = tinhTheoXa(khoTruoc.rename('truoc').addBands(doi));
print('Trung bình của 99 xã: năm nay trừ năm trước', xaHaiNam.aggregate_mean('doi'));
print('Số xã giảm', xaHaiNam.filter(ee.Filter.lt('doi', 0)).size());
var cotDoi = ['com_name', 'truoc', 'doi'];
inBang('5 xã giảm nhiều nhất', xaHaiNam.sort('doi').limit(5), cotDoi);
inBang('5 xã tăng nhiều nhất', xaHaiNam.sort('doi', false).limit(5), cotDoi);

// ===== Bài tập 2
// Bỏ điểm ảnh có nước từ 50 % số lần quan sát trở lên (JRC Global Surface Water)
var coNuoc = ee.Image('JRC/GSW1_4/GlobalSurfaceWater')
  .select('occurrence').unmask(0).gte(50);
var ndviCan = ndviKho.updateMask(coNuoc.not()).rename('can');
var xaCan = tinhTheoXa(ndviKho.addBands(ndviCan)).map(function(f) {
  return f.set('lech', f.getNumber('can').subtract(f.getNumber('kho')));
});
inBang('5 xã đổi nhiều nhất khi bỏ mặt nước', xaCan.sort('lech', false).limit(5),
  ['com_name', 'kho', 'can']);
inBang('10 xã thấp nhất sau khi bỏ mặt nước', xaCan.sort('can').limit(10),
  ['com_name', 'can']);

// ===== Bài tập 3
// Làm lại mùa khô với ngưỡng che mây 0,6 rồi so với ngưỡng 0,7
var kho06 = ndviMua('2025-11-01', '2026-02-01', 0.6).rename('kho06');
var xaNguong = tinhTheoXa(ndviKho.addBands(kho06)).map(function(f) {
  return f.set('lech', f.getNumber('kho').subtract(f.getNumber('kho06')));
});
print('Trung bình của 99 xã, ngưỡng 0,6', xaNguong.aggregate_mean('kho06'));
print('Số xã lệch trên 0,02', xaNguong.filter(ee.Filter.gt('lech', 0.02)).size());
inBang('5 xã lệch nhiều nhất', xaNguong.sort('lech', false).limit(5),
  ['com_name', 'kho06', 'kho']);
