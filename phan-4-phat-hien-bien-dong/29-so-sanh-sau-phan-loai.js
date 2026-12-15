// So sánh sau phân loại và dữ liệu mất rừng Hansen
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-29-so-sanh-sau-phan-loai/

// ===== Bước 1
// Hai bản đồ lớp phủ Dynamic World (mùa khô 2020 và 2026) cùng cách làm, hai xã ở Bài 28
var xa = ee.FeatureCollection(
  'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025');
var haiXa = xa.filter(ee.Filter.eq('pro_name', 'Tỉnh Đồng Nai'))
  .filter(ee.Filter.inList('com_name', ['Xã Long Thành', 'Xã Bình An']));
var vung = haiXa.geometry();
// Gộp 9 lớp gốc: 1 nước, 2 cây gỗ, 3 cỏ và cây bụi, 4 cây trồng, 5 xây dựng và đất trống
var lopGoc = [0, 1, 2, 3, 4, 5, 6, 7, 8];
var lopMoi = [1, 2, 3, 1, 4, 3, 5, 5, 5];
var lopPhu = function(tuNgay, denNgay) {
  var bo = ee.ImageCollection('GOOGLE/DYNAMICWORLD/V1')
    .filter(ee.Filter.bounds(vung))
    .filter(ee.Filter.date(tuNgay, denNgay))
    .select('label');
  print('Số ảnh Dynamic World từ ' + tuNgay, bo.size());
  return bo.mode().remap(lopGoc, lopMoi).rename('lop').clip(vung);
};
var nam2020 = lopPhu('2020-01-01', '2020-04-01');
var nam2026 = lopPhu('2026-01-01', '2026-04-01');
var mau5Lop = ['#419bdf', '#397d49', '#dfc35a', '#e49635', '#c4281b'];
var mauLop = {min: 1, max: 5, palette: mau5Lop};
Map.centerObject(vung, 12);
Map.addLayer(nam2020, mauLop, 'Lớp phủ 2020');
Map.addLayer(nam2026, mauLop, 'Lớp phủ 2026');

// ===== Bước 2
// Mã chuyển đổi = lớp 2020 x 10 + lớp 2026. Ví dụ 25: từ cây gỗ sang xây dựng, đất trống
var chuyenDoi = nam2020.multiply(10).add(nam2026).rename('ma');
var haTheoMa = function(anhMa, vungTinh, scale) {
  var nhom = ee.Image.pixelArea().divide(10000).addBands(anhMa).reduceRegion({
    reducer: ee.Reducer.sum().group({groupField: 1, groupName: 'ma'}),
    geometry: vungTinh, scale: scale, maxPixels: 1e10, tileScale: 4
  }).get('groups');
  return ee.List(nhom).map(function(d) {
    return [ee.Number(ee.Dictionary(d).get('ma')).format('%d'),
      ee.Dictionary(d).get('sum')];
  });
};
var bangMa = ee.Dictionary(haTheoMa(chuyenDoi, vung, 20).flatten());
// Xếp lại thành ma trận: hàng là lớp năm 2020, cột là lớp năm 2026, đơn vị ha
var maTran = ee.List.sequence(1, 5).map(function(h) {
  return ee.List.sequence(1, 5).map(function(c) {
    var ma = ee.Number(h).multiply(10).add(c).format('%d');
    return ee.Number(bangMa.get(ma, 0)).round();
  });
});
print('Ma trận chuyển đổi (ha), hàng 2020, cột 2026', maTran);

// ===== Bước 3
// Chỉ hiện chỗ cây gỗ 2020 đã thành xây dựng, đất trống (mã 25); tổng diện tích đổi lớp
var cayThanhDat = chuyenDoi.eq(25).selfMask();
Map.addLayer(cayThanhDat, {palette: ['#ff00ff']}, 'Cây gỗ thành xây dựng, đất trống');
var haDoiLop = function(truoc, sau) {
  return truoc.neq(sau).multiply(ee.Image.pixelArea()).divide(10000).reduceRegion({
    reducer: ee.Reducer.sum(), geometry: vung, scale: 20, maxPixels: 1e9
  }).values().get(0);
};
print('Diện tích đổi lớp 2020 - 2026 (ha)', haDoiLop(nam2020, nam2026));
// Sai số nhân lên: hai bản đồ cùng đúng thì so sánh mới chắc đúng
[0.95, 0.90, 0.85, 0.80].forEach(function(p) {
  print('Mỗi bản đồ đúng ' + p * 100 + ' %: cả hai cùng đúng (%)',
    Math.round(p * p * 1000) / 10);
});

// ===== Bước 4
// Hansen bản 1.13 (2001-2025): năm mất tán che, chỉ xét nơi tán che năm 2000 từ 30 %
var hansen = ee.Image('UMD/hansen/global_forest_change_2025_v1_13');
var coCay = hansen.select('treecover2000').gte(30);
var namMat = hansen.select('lossyear').updateMask(coCay).selfMask();
var tinh = ee.FeatureCollection(
  'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_34_tinh_2025');
var langSon = tinh.filter(ee.Filter.eq('pro_name', 'Tỉnh Lạng Sơn'));
var daiNam = ['#ffffb2', '#fecc5c', '#fd8d3c', '#f03b20', '#7a0177'];
Map.addLayer(namMat.clip(langSon.geometry()), {min: 1, max: 25, palette: daiNam},
  'Lạng Sơn: năm mất tán che', false);
var matTheoNam = haTheoMa(namMat, langSon.geometry(), 30);
print('Lạng Sơn: [năm 20xx, ha mất tán che]', matTheoNam);
var bangNam = ee.FeatureCollection(ee.List(matTheoNam).map(function(d) {
  return ee.Feature(null, {
    nam: ee.Number.parse(ee.List(d).get(0)).add(2000).format('%d'), ha: ee.List(d).get(1)
  });
}));
print(ui.Chart.feature.byFeature(bangNam, 'nam', 'ha').setChartType('ColumnChart')
  .setOptions({title: 'Lạng Sơn: mất tán che theo năm (ha)',
    legend: {position: 'none'}}));

// ===== Bài tập 1
// Đối chứng: tháng 1 và tháng 3 cùng năm 2026, thực địa gần như chưa đổi
var thang1 = lopPhu('2026-01-01', '2026-02-01');
var thang3 = lopPhu('2026-03-01', '2026-04-01');
print('Đổi lớp giữa tháng 1 và tháng 3/2026 (ha)', haDoiLop(thang1, thang3));

// ===== Áp dụng
// Mất tán che 2021-2025 của 34 tỉnh, xếp từ nhiều tới ít (chạy khoảng nửa phút)
var ha5Nam = ee.Image.pixelArea().divide(10000).updateMask(namMat.gte(21)).rename('ha');
var bangTinh = ha5Nam.reduceRegions({
  collection: tinh.select(['pro_name']), reducer: ee.Reducer.sum(),
  scale: 30, tileScale: 4
}).sort('sum', false);
print('Mất tán che 2021-2025 theo tỉnh (ha)',
  bangTinh.reduceColumns(ee.Reducer.toList(2), ['pro_name', 'sum']).get('list'));

// ===== Bài tập 2
// Mười xã của Lạng Sơn mất tán che nhiều nhất năm 2025
var xaLangSon = xa.filter(ee.Filter.eq('pro_name', 'Tỉnh Lạng Sơn'));
var ha2025 = ee.Image.pixelArea().divide(10000).updateMask(namMat.eq(25)).rename('ha');
var top10 = ha2025.reduceRegions({
  collection: xaLangSon.select(['com_name']), reducer: ee.Reducer.sum(), scale: 30
}).sort('sum', false).limit(10);
print('Mười xã mất tán che nhiều nhất 2025 (ha)',
  top10.reduceColumns(ee.Reducer.toList(2), ['com_name', 'sum']).get('list'));

// ===== Bài tập 3
// Cùng một con số, ba độ phân giải: Lạng Sơn mất tán che 2021-2025
[30, 90, 300].forEach(function(scale) {
  print('Lạng Sơn 2021-2025, scale ' + scale + ' (ha)', ha5Nam.reduceRegion({
    reducer: ee.Reducer.sum(), geometry: langSon.geometry(),
    scale: scale, maxPixels: 1e10, tileScale: 4
  }).get('ha'));
});
