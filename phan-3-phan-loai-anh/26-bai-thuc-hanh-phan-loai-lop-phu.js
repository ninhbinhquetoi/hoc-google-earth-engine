// Bài thực hành: phân loại lớp phủ, so với Dynamic World
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-26-bai-thuc-hanh-phan-loai-lop-phu/

// ===== Bước 1
// Vùng làm bài: xã Ba Vì và xã Suối Hai, thành phố Hà Nội
var xa = ee.FeatureCollection(
    'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025');
var khuVuc = xa.filter(ee.Filter.and(
    ee.Filter.eq('pro_name', 'Thành phố Hà Nội'),
    ee.Filter.inList('com_name', ['Xã Ba Vì', 'Xã Suối Hai'])));
var vung = khuVuc.geometry();
// Một khoảng ngày dùng chung cho cả ảnh nền lẫn Dynamic World
var tuNgay = '2025-09-01';
var denNgay = '2026-01-01';

var kenh = ['B2', 'B3', 'B4', 'B8', 'B11', 'B12'];
var csPlus = ee.ImageCollection('GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED');
var boAnh = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.bounds(vung))
  .filter(ee.Filter.date(tuNgay, denNgay))
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 50));
var anhNen = boAnh.linkCollection(csPlus, ['cs'])
  .map(function(anh) { return anh.updateMask(anh.select('cs').gte(0.6)).select(kenh); })
  .median().clip(vung);
print('Số ảnh Sentinel-2', boAnh.size());
Map.centerObject(khuVuc, 12);
Map.addLayer(anhNen, {bands: ['B4', 'B3', 'B2'], min: 0, max: 1800}, 'Ảnh nền');

// ===== Bước 2
var rung = ee.Geometry.MultiPoint([
  105.3383, 21.0407, 105.3407, 21.0645, 105.3433, 21.0363, 105.3448, 21.0710,
  105.3493, 21.1005, 105.3531, 21.0991, 105.3554, 21.0546, 105.3581, 21.0256,
  105.3590, 21.0530, 105.3603, 21.0341, 105.3645, 21.0645, 105.3687, 21.0404,
  105.3689, 21.0469, 105.3695, 21.0856, 105.3740, 21.0818, 105.3750, 21.0707,
  105.3770, 21.0283, 105.3816, 21.0288, 105.3822, 21.0967, 105.3845, 21.0887
]);
var nongNghiep = ee.Geometry.MultiPoint([
  105.3041, 21.0557, 105.3051, 21.0454, 105.3108, 21.0752, 105.3130, 21.0691,
  105.3145, 21.0612, 105.3161, 21.0734, 105.3175, 21.0837, 105.3210, 21.0309,
  105.3248, 21.0706, 105.3420, 21.1018, 105.3605, 21.1100, 105.3761, 21.1109,
  105.3853, 21.1103, 105.3918, 21.1078, 105.3924, 21.1193, 105.3946, 21.1017,
  105.3948, 21.1289, 105.3963, 21.1198, 105.3989, 21.1096, 105.3991, 21.1308
]);
var matNuoc = ee.Geometry.MultiPoint([
  105.2957, 21.0482, 105.2972, 21.0398, 105.3007, 21.0690, 105.3085, 21.0223,
  105.3197, 21.1048, 105.3729, 21.1557, 105.3737, 21.1467, 105.3741, 21.1591,
  105.3801, 21.1626, 105.3828, 21.1532, 105.3841, 21.1407, 105.3843, 21.1600,
  105.3852, 21.1355, 105.3868, 21.1536, 105.3910, 21.1484, 105.3915, 21.1441,
  105.3934, 21.1517, 105.3943, 21.1369, 105.3955, 21.1485, 105.3995, 21.1449
]);
var xayDung = ee.Geometry.MultiPoint([
  105.2983, 21.0472, 105.2996, 21.0382, 105.3094, 21.0580, 105.3095, 21.0232,
  105.3115, 21.0646, 105.3122, 21.0642, 105.3140, 21.0212, 105.3336, 21.1124,
  105.3404, 21.1114, 105.3481, 21.1250, 105.3487, 21.1184, 105.3539, 21.1206,
  105.3596, 21.1262, 105.3871, 21.1205, 105.3928, 21.1247, 105.3987, 21.1231,
  105.3995, 21.1190, 105.4058, 21.1017, 105.4214, 21.1048, 105.4261, 21.1143
]);
var datTrong = ee.Geometry.MultiPoint([
  105.3016, 21.0322, 105.3042, 21.0740, 105.3052, 21.0756, 105.3058, 21.0778,
  105.3072, 21.0780, 105.3086, 21.0803, 105.3100, 21.0815, 105.3164, 21.0893,
  105.3256, 21.0297, 105.3264, 21.0310, 105.3764, 21.1321, 105.3769, 21.1301,
  105.3769, 21.1390, 105.3777, 21.1197, 105.3780, 21.1318, 105.3792, 21.1326,
  105.3794, 21.1310, 105.3801, 21.1381, 105.3819, 21.1340, 105.3828, 21.1347
]);

// ===== Bước 3
// Gắn mã 0 đến 4, lấy giá trị sáu kênh tại 100 điểm
var ganMa = function(nhomDiem, ma) {
  return ee.FeatureCollection(nhomDiem.coordinates().map(function(toaDo) {
    return ee.Feature(ee.Geometry.Point(toaDo), {lop: ma});
  }));
};
var diemMau = ganMa(rung, 0).merge(ganMa(nongNghiep, 1)).merge(ganMa(matNuoc, 2))
  .merge(ganMa(xayDung, 3)).merge(ganMa(datTrong, 4));
var bangMau = anhNen.sampleRegions({
  collection: diemMau, properties: ['lop'], scale: 10, geometries: true
});
var hoc = function(bang) {
  return ee.Classifier.smileRandomForest({numberOfTrees: 100, seed: 26})
    .train({features: bang, classProperty: 'lop', inputProperties: kenh});
};
// Chấm: học 70 %, kiểm 30 %, lặp 10 lần với 10 seed
var cacMa = [0, 1, 2, 3, 4];
var cham = function(seed) {
  var bang = bangMau.randomColumn({columnName: 'so', seed: seed});
  return bang.filter(ee.Filter.gte('so', 0.7))
    .classify(hoc(bang.filter(ee.Filter.lt('so', 0.7))));
};
var muoiLan = ee.FeatureCollection([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(cham)).flatten();
var maTran = muoiLan.errorMatrix('lop', 'classification', cacMa);
print('Ma trận sai số, gộp 10 lần', maTran.array());
print('Độ chính xác chung', maTran.accuracy());
// Bản đồ cuối: học bằng đủ 100 điểm
var phanLoai = anhNen.classify(hoc(bangMau));
var kieuLop = {min: 0, max: 4,
  palette: ['#1b7837', '#ffe066', '#2b7bba', '#d7301f', '#c08a5a']};
Map.addLayer(phanLoai, kieuLop, 'Bản đồ của ta');

// ===== Bước 4
// Dynamic World cùng khoảng ngày: lấy nhãn gặp nhiều nhất tại mỗi điểm ảnh
var boDw = ee.ImageCollection('GOOGLE/DYNAMICWORLD/V1')
  .filter(ee.Filter.bounds(vung))
  .filter(ee.Filter.date(tuNgay, denNgay));
print('Số ảnh Dynamic World', boDw.size());
// Đổi nhãn của Dynamic World về năm lớp của ta:
// 0 nước, 1 cây, 2 cỏ, 3 cây ngập nước, 4 cây trồng, 5 cây bụi, 6 xây dựng, 7 đất trống
var dw = boDw.select('label').mode()
  .remap([0, 1, 2, 3, 4, 5, 6, 7], [2, 0, 1, 1, 1, 1, 3, 4])
  .rename('dw').clip(vung);
Map.addLayer(dw, kieuLop, 'Dynamic World');
Map.addLayer(khuVuc.style({color: 'black', fillColor: '00000000'}), {}, 'Ranh xã');

// ===== Bước 5
// Mã cặp = mã của ta x 10 + mã Dynamic World (DW)
// Ví dụ 13: ta ghi nông nghiệp, DW ghi xây dựng
var capLop = phanLoai.multiply(10).add(dw).rename('cap');
var doiChieu = function(anhCap) {
  return ee.List(ee.Image.pixelArea().divide(10000).addBands(anhCap).reduceRegion({
    reducer: ee.Reducer.sum().group({groupField: 1, groupName: 'cap'}),
    geometry: vung, scale: 10, crs: 'EPSG:32648', maxPixels: 1e9
  }).get('groups'));
};
// Xếp thành ma trận 5 x 5 (ha): hàng là bản đồ của ta, cột là Dynamic World
var thanhMaTran = function(nhom) {
  var khoa = nhom.map(function(n) {
    return ee.Dictionary(n).getNumber('cap').int().format('%d');
  });
  var ha = ee.Dictionary.fromLists(khoa, nhom.map(function(n) {
    return ee.Dictionary(n).get('sum');
  }));
  // Cặp nào không có thì ghi 0
  return ee.Array(cacMa.map(function(hang) {
    return cacMa.map(function(cot) { return ha.get(String(hang * 10 + cot), 0); });
  }));
};
// Phần trăm giống nhau: tổng đường chéo chia tổng cả ma trận
var phanTramGiong = function(mt) {
  var cheo = mt.matrixDiagonal().reduce(ee.Reducer.sum(), [0]).get([0, 0]);
  var tong = mt.reduce(ee.Reducer.sum(), [0, 1]).get([0, 0]);
  return cheo.divide(tong).multiply(100);
};
var maTranHa = thanhMaTran(doiChieu(capLop));
print('Ma trận đối chiếu (ha)', maTranHa);
print('Giống nhau (%)', phanTramGiong(maTranHa));

// ===== Bước 6
// Ba kiểu lệch lớn nhất: 13, 10 và 3 (ta ghi rừng, DW ghi xây dựng)
var kieuLech = capLop.remap([13, 10, 3], [1, 2, 3]);
Map.addLayer(kieuLech, {min: 1, max: 3, palette: ['#e7298a', '#ff7f00', '#6a3d9a']},
    'Ba kiểu lệch lớn nhất');
// Chỗ lệch trông thế nào? NDVI và độ dốc trung bình của từng cặp
var ndvi = anhNen.normalizedDifference(['B8', 'B4']).rename('ndvi');
var doDoc = ee.Terrain.slope(ee.ImageCollection('COPERNICUS/DEM/GLO30_2024_1')
  .filter(ee.Filter.bounds(vung)).select('DEM').mosaic()
  .setDefaultProjection('EPSG:32648', null, 30)).rename('doDoc');
var dacDiem = function(ma) {
  return ndvi.addBands(doDoc).updateMask(capLop.eq(ma)).reduceRegion({
    reducer: ee.Reducer.mean(), geometry: vung,
    scale: 20, crs: 'EPSG:32648', maxPixels: 1e9
  });
};
print('Cả hai ghi nông nghiệp (11)', dacDiem(11));
print('Cả hai ghi xây dựng (33)', dacDiem(33));
print('Ta nông nghiệp, DW xây dựng (13)', dacDiem(13));
print('Ta nông nghiệp, DW rừng (10)', dacDiem(10));

// ===== Bài tập 1
// Cho Dynamic World thi trên chính 100 điểm giải đoán của ta
var dwThi = dw.sampleRegions({collection: diemMau, properties: ['lop'], scale: 10})
  .errorMatrix('lop', 'dw', cacMa);
print('Dynamic World trên 100 điểm: ma trận', dwThi.array());
print('Dynamic World trên 100 điểm: đúng', dwThi.accuracy());

// ===== Bài tập 2
// Xác suất của lớp cao nhất, trung bình các ảnh: thấp là Dynamic World đang phân vân
var cacLopDw = ['water', 'trees', 'grass', 'flooded_vegetation', 'crops',
  'shrub_and_scrub', 'built', 'bare', 'snow_and_ice'];
var tuTin = boDw.select(cacLopDw).mean().reduce(ee.Reducer.max());
var chacChan = tuTin.gte(0.6);
print('% diện tích Dynamic World chắc chắn', chacChan.clip(vung).reduceRegion({
  reducer: ee.Reducer.mean(), geometry: vung, scale: 20, maxPixels: 1e9
}).getNumber('max').multiply(100));
var giong2 = thanhMaTran(doiChieu(capLop.updateMask(chacChan)));
print('Giống nhau ở chỗ chắc chắn (%)', phanTramGiong(giong2));
var giong3 = thanhMaTran(doiChieu(capLop.updateMask(chacChan.not())));
print('Giống nhau ở chỗ phân vân (%)', phanTramGiong(giong3));
