// Xuất kết quả và tính diện tích theo xã
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-25-xuat-ket-qua-tinh-dien-tich/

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
// Gắn mã lớp, lấy mẫu, huấn luyện, phân loại (như Bài 21)
var ganMa = function(nhomDiem, ma) {
  return ee.FeatureCollection(nhomDiem.coordinates().map(function(toaDo) {
    return ee.Feature(ee.Geometry.Point(toaDo), {lop: ma});
  }));
};
var diemMau = ganMa(rungTuNhien, 0).merge(ganMa(rungTrong, 1)).merge(ganMa(nongNghiep, 2))
  .merge(ganMa(matNuoc, 3)).merge(ganMa(xayDung, 4)).merge(ganMa(datTrong, 5));
var bangHoc = anhNen.sampleRegions({
  collection: diemMau, properties: ['lop'], scale: 10, geometries: true
});
var mayHoc = ee.Classifier.smileRandomForest({numberOfTrees: 100, seed: 21})
  .train({features: bangHoc, classProperty: 'lop', inputProperties: kenh});
var phanLoai = anhNen.clip(vung).classify(mayHoc);

// Mảnh dưới 30 điểm ảnh (0,3 ha) coi là vụn: thay bằng lớp chiếm đa số chung quanh
var soO = phanLoai.connectedPixelCount({maxSize: 30, eightConnected: true});
var lopDaSo = phanLoai.focalMode({radius: 2, kernelType: 'square', units: 'pixels'});
var lopGon = phanLoai.where(soO.lt(30), lopDaSo);

var mauLop = ['#00501e', '#7cb342', '#ffe066', '#2b7bba', '#d7301f', '#c08a5a'];
var kieuLop = {min: 0, max: 5, palette: mauLop};
Map.centerObject(khuVuc, 11);
Map.addLayer(phanLoai, kieuLop, 'Phân loại gốc', false);
Map.addLayer(lopGon, kieuLop, 'Phân loại đã làm gọn');
Map.addLayer(khuVuc.style({color: 'black', fillColor: '00000000'}), {}, 'Ranh xã');

// ===== Bước 3
// Ảnh hai kênh: kênh 0 là diện tích mỗi điểm ảnh (ha), kênh 1 là mã lớp
var haVaLop = function(anhLop) {
  return ee.Image.pixelArea().divide(10000).addBands(anhLop);
};
// Hàm tổng hợp có nhóm: cộng kênh 0, gom theo giá trị của kênh 1
var congTheoLop = ee.Reducer.sum().group({groupField: 1, groupName: 'lop'});
// Thử với một xã, bản đã làm gọn, điểm ảnh 10 m
var hungLoc = khuVuc.filter(ee.Filter.eq('com_name', 'Xã Hưng Lộc'));
print('Xã Hưng Lộc, từng lớp (ha)', haVaLop(lopGon).reduceRegion({
  reducer: congTheoLop, geometry: hungLoc.geometry(),
  scale: 10, crs: 'EPSG:32648', maxPixels: 1e9
}).get('groups'));

// ===== Bước 4
// Tên cột theo đúng thứ tự mã 0 đến 5
var cotLop = ['rungTuNhien', 'rungTrong', 'nongNghiep', 'matNuoc', 'xayDung', 'datTrong'];
// Đổi danh sách nhóm thành sáu cột; xã không có lớp nào thì cột đó ghi 0
var thanhCot = function(cacNhom) {
  var ten = ee.List(cacNhom).map(function(nhom) {
    return ee.List(cotLop).get(ee.Dictionary(nhom).getNumber('lop').int());
  });
  var ha = ee.List(cacNhom).map(function(nhom) { return ee.Dictionary(nhom).get('sum'); });
  return ee.Dictionary.fromLists(cotLop, [0, 0, 0, 0, 0, 0])
    .combine(ee.Dictionary.fromLists(ten, ha));
};
// Bảng diện tích ba xã cho một bản đồ và một scale bất kỳ
var taoBang = function(anhLop, scale) {
  return haVaLop(anhLop).reduceRegions({
    collection: khuVuc, reducer: congTheoLop, scale: scale, crs: 'EPSG:32648'
  }).map(function(motXa) {
    var cot = thanhCot(motXa.get('groups'));
    return ee.Feature(motXa.geometry(), cot).set({
      com_name: motXa.get('com_name'), tong: cot.values().reduce(ee.Reducer.sum())
    });
  });
};
// Xem nhanh trên màn hình: bản gốc, scale 30 m
var xemNhanh = taoBang(phanLoai, 30);
var cotIn = ['com_name'].concat(cotLop).concat(['tong']);
print('Xem nhanh từng xã (ha)', xemNhanh.reduceColumns(
    ee.Reducer.toList(cotIn.length), cotIn).get('list'));
// Biểu đồ cột chồng: mỗi xã một cột, mỗi màu một lớp
var tenLop = ['Rừng tự nhiên', 'Rừng trồng', 'Nông nghiệp',
  'Mặt nước', 'Xây dựng', 'Đất trống'];
print(ui.Chart.feature.byFeature(xemNhanh, 'com_name', cotLop)
  .setSeriesNames(tenLop).setChartType('ColumnChart')
  .setOptions({title: 'Diện tích lớp phủ từng xã, 2025', isStacked: true,
    colors: mauLop, vAxis: {title: 'ha'}}));

// ===== Bước 5
// Ảnh: điểm ngoài ranh ghi 255, vì số 0 đã là mã của rừng tự nhiên
Export.image.toDrive({
  image: lopGon.unmask(255, false).toByte(),
  description: 'lop_phu_2025_anh',
  folder: 'GEE_bandolamnghiep',
  fileNamePrefix: 'lop_phu_3xa_hue_2025',
  region: vung, scale: 10, crs: 'EPSG:32648', maxPixels: 1e9,
  formatOptions: {noData: 255}
});
// Bảng để báo cáo: bản đã làm gọn, scale 10 m, mỗi xã một dòng
Export.table.toDrive({
  collection: taoBang(lopGon, 10),
  description: 'lop_phu_2025_bang',
  folder: 'GEE_bandolamnghiep',
  fileNamePrefix: 'dien_tich_lop_phu_3xa_hue_2025',
  fileFormat: 'CSV',
  selectors: cotIn
});

// ===== Áp dụng
// Ma trận sai số của Bài 22: hàng là lớp thật, cột là lớp trên bản đồ
var maTran = ee.Array([
  [9, 1, 1, 0, 0, 0], [3, 12, 0, 0, 0, 0], [5, 1, 11, 0, 0, 0],
  [0, 0, 0, 10, 0, 0], [0, 0, 0, 0, 6, 2], [0, 0, 0, 0, 2, 11]
]);
// Mỗi cột chia cho tổng cột: chỗ bản đồ ghi lớp này thì thật ra là những lớp gì
var tyLe = maTran.divide(maTran.reduce(ee.Reducer.sum(), [0]).repeat(0, 6));
// Nhân với diện tích đếm trên bản đồ (bảng ở Bước 5) để chia lại cho các lớp thật
var haDem = ee.Array([[12446.4], [7319.0], [4796.3], [7515.7], [3259.1], [3904.2]]);
var haSua = tyLe.matrixMultiply(haDem);
print('Sau khi bù sai số, chỉ minh họa (ha)', haSua.project([0]));
