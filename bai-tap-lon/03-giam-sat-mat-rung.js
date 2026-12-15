// Bài tập lớn GEE 3 – Giám sát mất rừng: từ cảnh báo vệ tinh tới danh sách đi kiểm tra
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/bai-tap-lon-gee-3-giam-sat-mat-rung/

// ===== Bước 1
// Bốn xã của huyện Đam Rông cũ, tỉnh Lâm Đồng (ranh giới sau sắp xếp năm 2025)
var xa = ee.FeatureCollection(
    'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025')
  .filter(ee.Filter.eq('pro_name', 'Tỉnh Lâm Đồng'))
  .filter(ee.Filter.inList('com_name',
    ['Xã Đam Rông 1', 'Xã Đam Rông 2', 'Xã Đam Rông 3', 'Xã Đam Rông 4']))
  .select(['com_name']);
var vung = xa.geometry();
// Kiểu rừng năm 2020 của JRC: 1 tái sinh tự nhiên, 10 nguyên sinh, 20 rừng trồng
var jrc = ee.Image('JRC/GFC2020_subtypes/V2').unmask(0);
var namMat = ee.Image('UMD/hansen/global_forest_change_2025_v1_13')
  .select('lossyear').unmask(0);
// Rừng gốc: JRC coi là rừng tự nhiên VÀ Hansen không ghi mất cây trong 2001 - 2020
var jrcTuNhien = jrc.eq(1).or(jrc.eq(10));
var tungMat = namMat.gte(1).and(namMat.lte(20));
var rungGoc = jrcTuNhien.and(tungMat.not());
var ha = ee.Image.pixelArea().divide(10000);
var bangRung = ee.Image.cat([
  ha.rename('1_dien_tich'), ha.multiply(rungGoc).rename('2_rung_goc'),
  ha.multiply(jrc.eq(20)).rename('3_rung_trong'),
  ha.multiply(jrcTuNhien.and(tungMat)).rename('4_bo_ra')
]).reduceRegions({collection: xa, reducer: ee.Reducer.sum(), scale: 30});
print('Xã, diện tích, rừng gốc, rừng trồng, bỏ ra (ha)', bangRung.sort('com_name')
  .reduceColumns(ee.Reducer.toList(5),
    ['com_name', '1_dien_tich', '2_rung_goc', '3_rung_trong', '4_bo_ra']).get('list'));
Map.centerObject(xa, 11);
Map.addLayer(rungGoc.selfMask().clip(vung), {palette: ['#1b7837']}, 'Rừng gốc 2020');
Map.addLayer(xa.style({color: 'ffffff', fillColor: '00000000'}), {}, 'Ranh xã');

// ===== Bước 2
// Mất tán 2021 - 2025 theo Hansen: tất cả và riêng phần nằm trong rừng gốc
var haMat = ha.rename('tat_ca').addBands(ha.multiply(rungGoc).rename('rung_goc'))
  .updateMask(namMat.gte(21));
var theoNam = ee.List(haMat.addBands(namMat.add(2000))
  .updateMask(namMat.gte(21)).reduceRegion({
  reducer: ee.Reducer.sum().repeat(2).group({groupField: 2, groupName: 'nam'}),
  geometry: vung, scale: 30, maxPixels: 1e9
}).get('groups'));
print('Năm: [mất tán tất cả, mất tán trong rừng gốc] (ha)', theoNam);
var bangNam = ee.FeatureCollection(theoNam.map(function(d) {
  var so = ee.List(ee.Dictionary(d).get('sum'));
  return ee.Feature(null, {nam: ee.Number(ee.Dictionary(d).get('nam')).format('%d'),
    'Tất cả': so.get(0), 'Trong rừng gốc': so.get(1)});
}));
print(ui.Chart.feature.byFeature(bangNam, 'nam', ['Tất cả', 'Trong rừng gốc'])
  .setChartType('ColumnChart').setOptions({title: 'Mất tán theo Hansen (ha)'}));
print('Xã: mất tán 2021 - 2025 (ha)', haMat.reduceRegions({
  collection: xa, reducer: ee.Reducer.sum(), scale: 30
}).sort('com_name').reduceColumns(ee.Reducer.toList(3),
  ['com_name', 'tat_ca', 'rung_goc']).get('list'));
Map.addLayer(namMat.updateMask(namMat.gte(21).and(rungGoc)).clip(vung),
  {min: 21, max: 25, palette: ['#ffffb2', '#fd8d3c', '#bd0026']},
  'Hansen 2021 - 2025', false);

// ===== Bước 3
// Cảnh báo radar RADD: kênh Alert (2 chờ xác nhận, 3 đã xác nhận), kênh Date (YYDDD)
var cacBanRadd = ee.ImageCollection('projects/radar-wur/raddalert/v1')
  .filter(ee.Filter.stringStartsWith('system:index', 'asia_'));
print('Bản RADD mới nhất', cacBanRadd.aggregate_array('system:index').sort().get(-1));
// Bài dùng cố định một bản để ai chạy cũng ra số giống nhau
var radd = ee.Image('projects/radar-wur/raddalert/v1/asia_20261125');
var maNgay = radd.select('Date').unmask(0);
var TU_NGAY = 26001;                       // ngày thứ 001 của năm 2026
var canhBao = maNgay.gte(TU_NGAY).and(rungGoc);
// Đổi ngày trong năm (DDD) ra tháng: đếm xem đã qua bao nhiêu ngày cuối tháng
var ddd = maNgay.mod(1000);
var thang = ee.Image(1);
[31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334].forEach(function(cuoiThang) {
  thang = thang.add(ddd.gt(cuoiThang));
});
var daXacNhan = radd.select('Alert').unmask(0).eq(3);
print('Tháng: [ha cảnh báo, ha đã xác nhận]', ha.addBands(ha.multiply(daXacNhan))
  .addBands(thang).updateMask(canhBao).reduceRegion({
    reducer: ee.Reducer.sum().repeat(2).group({groupField: 2, groupName: 'thang'}),
    geometry: vung, scale: 10, maxPixels: 1e9
  }).get('groups'));
Map.addLayer(thang.updateMask(canhBao).clip(vung),
  {min: 1, max: 11, palette: ['#ffeda0', '#feb24c', '#f03b20', '#7a0177']},
  'RADD 2026 theo tháng', false);

// ===== Bước 4
// Gộp điểm ảnh liền nhau thành vệt: lấp khe 1 điểm ảnh, đổi ra vùng, bỏ vệt dưới 0,3 ha
var HA_NHO_NHAT = 0.3;
var lienNhau = canhBao.focalMax(1).focalMin(1);
var moiVung = lienNhau.selfMask().reduceToVectors({
  geometry: vung, scale: 10, crs: 'EPSG:32649', eightConnected: true,
  maxPixels: 1e9, tileScale: 2
}).map(function(f) {
  return f.set('ha', f.area(1).divide(10000));
});
var vet = moiVung.filter(ee.Filter.gte('ha', HA_NHO_NHAT));
print('Số vùng trước khi lọc, tổng ha', moiVung.size(), moiVung.aggregate_sum('ha'));
print('Số vệt từ 0,3 ha, tổng ha', vet.size(), vet.aggregate_sum('ha'));
Map.addLayer(vet.style({color: 'ffff00', fillColor: '00000000', width: 1}), {},
  'Vệt cảnh báo từ 0,3 ha', false);

// ===== Bước 5
// Ảnh Sentinel-2 trước và sau, che mây bằng Cloud Score+ (giữ điểm ảnh từ 0,6)
var diemMay = ee.ImageCollection('GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED');
var ghepAnh = function(tuNgay, denNgay) {
  return ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
    .filter(ee.Filter.bounds(vung)).filter(ee.Filter.date(tuNgay, denNgay))
    .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 60))
    .linkCollection(diemMay, ['cs_cdf'])
    .map(function(anh) {
      return anh.select(['B4', 'B8', 'B11', 'B12'])
        .updateMask(anh.select('cs_cdf').gte(0.6));
    }).median();
};
var truoc = ghepAnh('2025-11-01', '2026-01-01');      // ngay trước kỳ giám sát
var sauKho = ghepAnh('2026-03-15', '2026-05-15');     // cuối mùa khô, đất còn trống
var sauMua = ghepAnh('2026-11-01', '2026-12-08');     // cuối mùa mưa, cùng mùa ảnh trước
var nbr = function(anh) { return anh.normalizedDifference(['B8', 'B12']); };
var nbrTruoc = nbr(truoc).rename('nbr_truoc');
var giamKho = nbrTruoc.subtract(nbr(sauKho)).rename('giam_mua');
var giamMua = nbrTruoc.subtract(nbr(sauMua)).rename('giam_mua');
// Lấy mức giảm lớn hơn trong hai lần so; thiếu một ảnh thì dùng ảnh còn lại
var giam = ee.ImageCollection([giamKho, giamMua]).max().rename('giam');
// Đối chứng: rừng gốc không có cảnh báo nào, từ trước tới nay
var doiChung = rungGoc.and(maNgay.eq(0));
print('Rừng đối chứng: phân vị 5, 50, 95', nbrTruoc.addBands(giam).updateMask(doiChung)
  .reduceRegion({reducer: ee.Reducer.percentile([5, 50, 95]), geometry: vung,
    scale: 200, maxPixels: 1e9}));
var mauGia = {bands: ['B11', 'B8', 'B4'], min: 0, max: [4000, 5000, 3000]};
Map.addLayer(truoc.clip(vung), mauGia, 'Ảnh 11-12/2025', false);
Map.addLayer(sauKho.clip(vung), mauGia, 'Ảnh 3-5/2026', false);

// ===== Bước 6
// Đo từng vệt: ngày phát hiện, NBR trước, mức giảm, độ dốc, tỷ lệ mất tán xung quanh
var doDoc = ee.Terrain.slope(ee.ImageCollection('COPERNICUS/DEM/GLO30')
  .filter(ee.Filter.bounds(vung)).select('DEM').mosaic()
  .setDefaultProjection('EPSG:4326', null, 30)).rename('doc');
// Tỷ lệ (%) đất quanh đó, bán kính 150 m, đã mất tán trong 2021 - 2025
var lanTiep = namMat.gte(21).focalMean(150, 'circle', 'meters').multiply(100)
  .rename('lan');
var dddVet = ddd.updateMask(canhBao).rename('ddd');
var vetTho = ee.Image.cat([
  dddVet, nbrTruoc, giam, giamMua, doDoc, lanTiep
]).reduceRegions({
  collection: vet.select(['ha']), reducer: ee.Reducer.mean(),
  scale: 20, crs: 'EPSG:32649'
});

// ===== Bước 6 tiếp
// Xếp nhóm từng vệt, ghi xã, tọa độ tâm và ngày phát hiện trung bình
var duAnh = ee.Filter.notNull(['ddd', 'nbr_truoc', 'giam', 'doc']);
var vetDo = vetTho.filter(duAnh).map(function(f) {
  var conRung = f.getNumber('nbr_truoc').gte(0.45);
  var coGiam = f.getNumber('giam').gte(0.2);
  var tam = f.geometry().centroid(1);
  return f.set({
    nhom: ee.Algorithms.If(conRung, ee.Algorithms.If(coGiam, 'A', 'C'), 'B'),
    xa: xa.filter(ee.Filter.bounds(tam)).first().get('com_name'),
    kinh_do: tam.coordinates().get(0), vi_do: tam.coordinates().get(1),
    ngay: ee.Date('2026-01-01').advance(f.getNumber('ddd').round().subtract(1), 'day')
      .format('dd/MM/yyyy')
  });
});
var tongNhom = ee.Reducer.count().combine(ee.Reducer.sum(), '', true)
  .group({groupField: 1, groupName: 'nhom'});
print('Nhóm: số vệt, ha | nhóm A nếu chỉ so ảnh cuối năm | vệt thiếu ảnh', ee.List([
  vetDo.reduceColumns(tongNhom, ['ha', 'nhom']).get('groups'),
  vetDo.filter(ee.Filter.eq('nhom', 'A')).filter(ee.Filter.gte('giam_mua', 0.2)).size(),
  vetTho.filter(duAnh.not()).size()
]));

// ===== Bước 7
// Chấm điểm ưu tiên nhóm A: mỗi tiêu chí 1 đến 3 điểm, tối đa 12
var diem = function(so, muc2, muc3) {
  return ee.Number(1).add(ee.Number(so).gte(muc2)).add(ee.Number(so).gte(muc3));
};
var nhomA = vetDo.filter(ee.Filter.eq('nhom', 'A'));
var uuTien = nhomA.map(function(f) {
  var tong = diem(f.get('ha'), 0.5, 1)               // vệt to
    .add(diem(f.get('giam'), 0.3, 0.4))              // ảnh đổi mạnh
    .add(diem(f.get('lan'), 10, 30))                 // sát nơi mất 2021 - 2025
    .add(diem(f.get('ddd'), 91, 182));               // mới: từ 01/4, từ 01/7
  return f.set({diem: tong,
    muc: ee.Number(3).subtract(tong.gte(7)).subtract(tong.gte(9))});   // 1 là gấp nhất
});
var xepHang = uuTien.sort('ha', false).sort('diem', false);
print('Số vệt từng mức; số vệt ở chỗ dốc từ 30 độ', ee.List([
  uuTien.aggregate_histogram('muc'), uuTien.filter(ee.Filter.gte('doc', 30)).size()]));
print('Mức 1: xã, điểm, ha, ngày, giảm NBR, dốc, lấn, kinh độ, vĩ độ', xepHang
  .filter(ee.Filter.eq('muc', 1)).reduceColumns(ee.Reducer.toList(9), ['xa', 'diem',
    'ha', 'ngay', 'giam', 'doc', 'lan', 'kinh_do', 'vi_do']).get('list'));

// ===== Bước 8
// Bảng theo xã, bản đồ mức ưu tiên và tệp mang đi thực địa
print('Từng xã, từng mức: số vệt, ha', uuTien.reduceColumns(
  ee.Reducer.count().combine(ee.Reducer.sum(), '', true)
    .group({groupField: 1, groupName: 'muc'}).group({groupField: 2, groupName: 'xa'}),
  ['ha', 'muc', 'xa']).get('groups'));
// Màu viền: đỏ mức 1, cam mức 2, vàng mức 3
var mauMuc = ee.List(['#e31a1c', '#ff7f00', '#ffff33']);
var veUuTien = uuTien.map(function(f) {
  var mau = mauMuc.getString(f.getNumber('muc').subtract(1));
  return f.set('kieu', {color: mau, fillColor: '00000000', width: 2});
});
Map.addLayer(veUuTien.style({styleProperty: 'kieu'}), {}, 'Vệt cần kiểm tra');
Export.table.toDrive({
  collection: xepHang, description: 'vet_can_kiem_tra_2026', fileFormat: 'KML'});
Export.table.toDrive({
  collection: xepHang, description: 'bang_vet_can_kiem_tra_2026', fileFormat: 'CSV',
  selectors: ['xa', 'muc', 'diem', 'ha', 'ngay', 'giam', 'doc', 'kinh_do', 'vi_do']
});
