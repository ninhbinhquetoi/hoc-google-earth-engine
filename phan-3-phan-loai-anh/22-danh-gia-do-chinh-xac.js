// Đánh giá độ chính xác phân loại
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-22-danh-gia-do-chinh-xac/

// ===== Bước 1a
// Khu vực học: ba xã Hưng Lộc, Lộc An, Phú Lộc của thành phố Huế
var xa = ee.FeatureCollection(
    'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025');
var khuVuc = xa.filter(ee.Filter.and(
    ee.Filter.eq('pro_name', 'Thành phố Huế'),
    ee.Filter.inList('com_name', ['Xã Hưng Lộc', 'Xã Lộc An', 'Xã Phú Lộc'])));
var vung = khuVuc.geometry();

// Sáu kênh đưa vào phân loại: lam, lục, đỏ, cận hồng ngoại, hai kênh hồng ngoại sóng ngắn
var kenh = ['B2', 'B3', 'B4', 'B8', 'B11', 'B12'];
var csPlus = ee.ImageCollection('GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED');

// Bộ ảnh Sentinel-2 mây dưới 20 % trong một khoảng ngày
var locAnh = function(tuNgay, denNgay) {
  return ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
    .filter(ee.Filter.bounds(vung))
    .filter(ee.Filter.date(tuNgay, denNgay))
    .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20));
};
// Ảnh nền: che mây từng ảnh bằng Cloud Score+ rồi lấy trung vị
var taoAnhNen = function(tuNgay, denNgay) {
  return locAnh(tuNgay, denNgay).linkCollection(csPlus, ['cs'])
    .map(function(anh) { return anh.updateMask(anh.select('cs').gte(0.6)).select(kenh); })
    .median();
};
var anhNen = taoAnhNen('2025-02-01', '2025-09-01');

// ===== Bước 1b
var rungTuNhien = ee.Geometry.MultiPoint([
  107.7270, 16.2375, 107.7388, 16.2457, 107.7492, 16.2421, 107.7557, 16.2476,
  107.7660, 16.2421, 107.7805, 16.2234, 107.8010, 16.2410, 107.8015, 16.2599,
  107.8162, 16.2557, 107.8185, 16.2127, 107.8230, 16.2415, 107.8260, 16.1947,
  107.8264, 16.2535, 107.8279, 16.1845, 107.8307, 16.2186, 107.8360, 16.1995,
  107.8387, 16.2388, 107.8397, 16.2248, 107.8432, 16.2630, 107.8546, 16.1824,
  107.8582, 16.1961, 107.8592, 16.2445, 107.8611, 16.2291, 107.8639, 16.1734,
  107.8658, 16.1980, 107.8673, 16.1832, 107.8702, 16.2292, 107.8723, 16.1861,
  107.8729, 16.2168, 107.8891, 16.2200, 107.8913, 16.2257, 107.8952, 16.2198,
  107.8978, 16.2279, 107.9003, 16.2330, 107.9056, 16.2163
]);
var rungTrong = ee.Geometry.MultiPoint([
  107.6705, 16.2718, 107.6796, 16.2828, 107.6801, 16.2644, 107.6871, 16.2733,
  107.6937, 16.2646, 107.6990, 16.3189, 107.7015, 16.2663, 107.7035, 16.3019,
  107.7035, 16.2457, 107.7046, 16.3204, 107.7066, 16.2808, 107.7207, 16.3074,
  107.7226, 16.2581, 107.7266, 16.3011, 107.7270, 16.3135, 107.7294, 16.3250,
  107.7301, 16.3056, 107.7337, 16.2796, 107.7347, 16.2610, 107.7364, 16.2935,
  107.7378, 16.2876, 107.7471, 16.2846, 107.7542, 16.2811, 107.7578, 16.2673,
  107.7602, 16.2842, 107.7818, 16.2785, 107.7925, 16.2980, 107.7963, 16.2833,
  107.8021, 16.2796, 107.8132, 16.2789, 107.8512, 16.2595, 107.9005, 16.2455,
  107.9029, 16.2767, 107.9238, 16.3434, 107.9248, 16.3146
]);
var nongNghiep = ee.Geometry.MultiPoint([
  107.7446, 16.3702, 107.7478, 16.3373, 107.7491, 16.3626, 107.7493, 16.3532,
  107.7504, 16.3321, 107.7526, 16.3683, 107.7535, 16.3484, 107.7572, 16.3317,
  107.7592, 16.3374, 107.7603, 16.3436, 107.7604, 16.3077, 107.7626, 16.3612,
  107.7627, 16.3525, 107.7654, 16.3238, 107.7677, 16.3410, 107.7693, 16.3613,
  107.7742, 16.3077, 107.7755, 16.3313, 107.7844, 16.3091, 107.7864, 16.3436,
  107.7879, 16.3211, 107.7893, 16.3333, 107.7904, 16.3076, 107.7969, 16.3067,
  107.8361, 16.2844, 107.8694, 16.2716, 107.8718, 16.2637, 107.8776, 16.2658,
  107.8877, 16.2725, 107.8925, 16.2582, 107.8938, 16.2745, 107.8946, 16.2646,
  107.8989, 16.2592, 107.9110, 16.2822, 107.9207, 16.3059
]);

// ===== Bước 1c
var matNuoc = ee.Geometry.MultiPoint([
  107.6584, 16.2555, 107.6612, 16.2789, 107.6638, 16.2560, 107.6650, 16.2643,
  107.6691, 16.2474, 107.7634, 16.2928, 107.7698, 16.3096, 107.7836, 16.2510,
  107.7875, 16.2488, 107.7932, 16.2383, 107.7936, 16.2497, 107.7952, 16.2295,
  107.7989, 16.3196, 107.8114, 16.3083, 107.8127, 16.3444, 107.8146, 16.3329,
  107.8199, 16.3031, 107.8248, 16.3172, 107.8309, 16.3145, 107.8335, 16.3273,
  107.8410, 16.2962, 107.8482, 16.2958, 107.8492, 16.3205, 107.8509, 16.3045,
  107.8541, 16.3248, 107.8642, 16.3203, 107.8690, 16.3089, 107.8819, 16.3012,
  107.8835, 16.2852, 107.8868, 16.2963, 107.8940, 16.2924, 107.8976, 16.2856,
  107.9021, 16.3062, 107.9031, 16.2958, 107.9146, 16.3096
]);
var xayDung = ee.Geometry.MultiPoint([
  107.7258, 16.3638, 107.7269, 16.3689, 107.7345, 16.3511, 107.7355, 16.3634,
  107.7372, 16.3579, 107.7399, 16.3299, 107.7420, 16.3514, 107.7437, 16.3249,
  107.7444, 16.3343, 107.7533, 16.3144, 107.7637, 16.3261, 107.7637, 16.3378,
  107.7679, 16.3095, 107.7705, 16.3246, 107.7741, 16.3371, 107.7756, 16.3267,
  107.7800, 16.3157, 107.7816, 16.3241, 107.7845, 16.3327, 107.7877, 16.3110,
  107.7890, 16.3239, 107.8012, 16.3041, 107.8160, 16.2902, 107.8314, 16.2884,
  107.8419, 16.2872, 107.8587, 16.2870, 107.8625, 16.2765, 107.8673, 16.2707,
  107.8758, 16.2710, 107.8850, 16.2755, 107.8854, 16.2691, 107.8910, 16.2581,
  107.8981, 16.2728, 107.9094, 16.2861, 107.9536, 16.3414
]);
var datTrong = ee.Geometry.MultiPoint([
  107.6592, 16.2610, 107.6632, 16.2736, 107.6705, 16.2594, 107.6710, 16.2763,
  107.6869, 16.2615, 107.6909, 16.2984, 107.6915, 16.2678, 107.6927, 16.2424,
  107.6962, 16.2489, 107.6965, 16.3181, 107.7027, 16.3363, 107.7056, 16.2867,
  107.7090, 16.2432, 107.7167, 16.2671, 107.7167, 16.3322, 107.7198, 16.2557,
  107.7202, 16.3157, 107.7205, 16.2857, 107.7213, 16.3008, 107.7229, 16.3282,
  107.7266, 16.2777, 107.7279, 16.2668, 107.7286, 16.3085, 107.7362, 16.3185,
  107.7369, 16.2907, 107.7373, 16.2616, 107.7381, 16.3127, 107.7467, 16.2935,
  107.7628, 16.2755, 107.7688, 16.2617, 107.7717, 16.2530, 107.7813, 16.2740,
  107.8526, 16.2503, 107.9168, 16.2830, 107.9318, 16.3146
]);

// ===== Bước 2
// Gộp 210 điểm, lấy giá trị sáu kênh tại từng điểm (như Bài 21)
var ganMa = function(nhomDiem, ma) {
  return ee.FeatureCollection(nhomDiem.coordinates().map(function(toaDo) {
    return ee.Feature(ee.Geometry.Point(toaDo), {lop: ma});
  }));
};
var diemMau = ganMa(rungTuNhien, 0).merge(ganMa(rungTrong, 1)).merge(ganMa(nongNghiep, 2))
  .merge(ganMa(matNuoc, 3)).merge(ganMa(xayDung, 4)).merge(ganMa(datTrong, 5));
var bangMau = anhNen.sampleRegions({
  collection: diemMau, properties: ['lop'], scale: 10, geometries: true
});

// Gắn cho mỗi điểm một số ngẫu nhiên từ 0 đến 1; seed cố định để chia lại y hệt
var bangSo = bangMau.randomColumn({columnName: 'so', seed: 22});
var phanHoc = bangSo.filter(ee.Filter.lt('so', 0.7));
var phanKiem = bangSo.filter(ee.Filter.gte('so', 0.7));
print('Số điểm để học', phanHoc.size());
print('Số điểm để kiểm', phanKiem.size());
print('Điểm kiểm của từng lớp', phanKiem.aggregate_histogram('lop'));

// ===== Bước 3
// Học bằng phần học, rồi cho máy đoán lớp của các điểm kiểm mà nó chưa từng thấy
var hoc = function(bang) {
  return ee.Classifier.smileRandomForest({numberOfTrees: 100, seed: 21})
    .train({features: bang, classProperty: 'lop', inputProperties: kenh});
};
var mayHoc = hoc(phanHoc);
var daDoan = phanKiem.classify(mayHoc);
// Ma trận sai số: hàng là lớp thật, cột là lớp máy đoán, theo thứ tự mã 0 đến 5
var cacMa = [0, 1, 2, 3, 4, 5];
var maTran = daDoan.errorMatrix('lop', 'classification', cacMa);
print('Ma trận sai số', maTran.array());

// ===== Bước 4
print('Độ chính xác chung', maTran.accuracy());
// Theo hàng: trong các điểm thật sự thuộc lớp này, máy nhận ra bao nhiêu
print('Độ chính xác nhà sản xuất', maTran.producersAccuracy().project([0]));
// Theo cột: trong các điểm máy gán vào lớp này, bao nhiêu điểm đúng
print('Độ chính xác người dùng', maTran.consumersAccuracy().project([1]));
print('Hệ số kappa', maTran.kappa());

// ===== Bước 5
// Bẫy: chấm bài bằng chính những điểm đã cho máy học
print('Chấm bằng điểm đã học', mayHoc.confusionMatrix().accuracy());

// ===== Bài tập 1
// Lặp lại việc chia điểm với 10 seed khác nhau, xem độ chính xác dao động bao nhiêu
var chamTheoSeed = function(seed) {
  var bang = bangMau.randomColumn({columnName: 'so', seed: seed});
  var may = hoc(bang.filter(ee.Filter.lt('so', 0.7)));
  return bang.filter(ee.Filter.gte('so', 0.7)).classify(may)
    .errorMatrix('lop', 'classification', cacMa).accuracy();
};
var muoiLan = ee.List([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(chamTheoSeed));
print('Độ chính xác chung của 10 lần chia', muoiLan);
print('Thấp nhất, cao nhất', muoiLan.reduce(ee.Reducer.minMax()));
print('Trung bình 10 lần', muoiLan.reduce(ee.Reducer.mean()));

// ===== Áp dụng
// Giả sử người lấy mẫu vẽ vùng thay vì chấm điểm: nới mỗi điểm thành vòng tròn 25 m
var vungVe = bangSo.map(function(diem) { return diem.buffer(25); });
// Lấy mọi điểm ảnh trong vòng tròn; cột so là số ngẫu nhiên chung của cả vòng
var nhieuDiem = anhNen.sampleRegions({
  collection: vungVe, properties: ['lop', 'so'], scale: 10
}).randomColumn({columnName: 'so2', seed: 22});
print('Số điểm ảnh lấy được', nhieuDiem.size());
var chamTheoCot = function(cot) {
  var may = hoc(nhieuDiem.filter(ee.Filter.lt(cot, 0.7)));
  return nhieuDiem.filter(ee.Filter.gte(cot, 0.7)).classify(may)
    .errorMatrix('lop', 'classification', cacMa).accuracy();
};
print('Chia lẻ từng điểm ảnh (sai)', chamTheoCot('so2'));
print('Chia nguyên cả vòng tròn (đúng)', chamTheoCot('so'));

// ===== Bài tập 2
// Gộp hai lớp rừng trong kết quả đoán (không học lại), tính lại ma trận
var gop = function(bang) {
  return bang.remap([0, 1, 2, 3, 4, 5], [0, 0, 1, 2, 3, 4], 'lop')
    .remap([0, 1, 2, 3, 4, 5], [0, 0, 1, 2, 3, 4], 'classification');
};
var maTran5 = gop(daDoan).errorMatrix('lop', 'classification', [0, 1, 2, 3, 4]);
print('Năm lớp: ma trận sai số', maTran5.array());
print('Năm lớp: độ chính xác chung', maTran5.accuracy());

// ===== Bài tập 3
// Hiện các điểm kiểm bị đoán sai lên bản đồ để đi tìm nguyên nhân
var diemSai = daDoan.filter(
    ee.Filter.notEquals({leftField: 'lop', rightField: 'classification'}));
print('Số điểm kiểm đoán sai', diemSai.size());
print('Mã lớp thật và mã máy đoán', diemSai.reduceColumns({
  reducer: ee.Reducer.toList(2), selectors: ['lop', 'classification']
}).get('list'));
Map.centerObject(khuVuc, 11);
Map.addLayer(anhNen.clip(vung), {bands: ['B4', 'B3', 'B2'], min: 0, max: 1800},
    'Ảnh nền 2025');
Map.addLayer(diemSai, {color: 'red'}, 'Điểm kiểm đoán sai');

// ===== Bài tập 4
// Chia theo ô vuông 0,05 độ (hơn 5 km) tô xen kẽ như bàn cờ: ô đen mã 0, ô trắng mã 1
var ganO = function(diem) {
  var toaDo = diem.geometry().coordinates();
  var cot = ee.Number(toaDo.get(0)).subtract(107).divide(0.05).floor();
  var hang = ee.Number(toaDo.get(1)).subtract(16).divide(0.05).floor();
  return diem.set('o', cot.add(hang).mod(2));
};
var bangO = bangMau.map(ganO);
var oDen = bangO.filter(ee.Filter.eq('o', 0));
var oTrang = bangO.filter(ee.Filter.eq('o', 1));
// Học ô này, kiểm ô kia, rồi đổi vai; gộp hai lượt thành một ma trận đủ 210 điểm
var haiLuot = oTrang.classify(hoc(oDen)).merge(oDen.classify(hoc(oTrang)));
var maTranO = haiLuot.errorMatrix('lop', 'classification', cacMa);
print('Chia theo ô: số điểm hai nhóm', bangO.aggregate_histogram('o'));
print('Chia theo ô: độ chính xác chung', maTranO.accuracy());
print('Chia theo ô: ma trận sai số', maTranO.array());
// So công bằng: cũng hai nửa đổi vai, nhưng chia ngẫu nhiên
var nuaA = bangSo.filter(ee.Filter.lt('so', 0.5));
var nuaB = bangSo.filter(ee.Filter.gte('so', 0.5));
var doiVai = nuaB.classify(hoc(nuaA)).merge(nuaA.classify(hoc(nuaB)));
print('Chia ngẫu nhiên hai nửa: độ chính xác chung',
    doiVai.errorMatrix('lop', 'classification', cacMa).accuracy());
