// Tạo mặt nạ đám mây (Cloud Masking)
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-15-tao-mat-na-dam-may-tren-gee-cloud-masking/

// ===== Bước 1
// Xã Cúc Phương (tỉnh Ninh Bình) và ảnh Sentinel-2 mức 1C ngày 11/07/2024 có vài đám mây nhỏ
var xa = ee.FeatureCollection('projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025');
var cucPhuong = xa.filter(ee.Filter.and(
    ee.Filter.eq('com_name', 'Xã Cúc Phương'),
    ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình')));
var vungXa = cucPhuong.geometry();
var anh = ee.Image('COPERNICUS/S2_HARMONIZED/20240711T032519_20240711T033258_T48QWH');
var mauThat = {bands: ['B4', 'B3', 'B2'], min: 0, max: 3000};
Map.centerObject(cucPhuong, 12);
Map.addLayer(anh, mauThat, 'Ảnh gốc 11/07/2024', false);

// Kênh QA60 ghi mây theo bit: bit 10 (giá trị 1024) là mây dày, bit 11 (giá trị 2048) là mây ti
var cheMayQA60 = function(anhS2) {
  var qa = anhS2.select('QA60');
  var khongMayDay = qa.bitwiseAnd(1024).eq(0);
  var khongMayTi = qa.bitwiseAnd(2048).eq(0);
  return anhS2.updateMask(khongMayDay.and(khongMayTi));
};
var anhQA60 = cheMayQA60(anh);
Map.addLayer(anhQA60, mauThat, 'Che mây bằng QA60');

// Phần trăm diện tích xã bị che: mask() bằng 1 ở điểm còn giữ, 0 ở điểm bị che
var tyLeChe = function(anhDaChe) {
  var conGiu = anhDaChe.select('B4').mask().reduceRegion({
    reducer: ee.Reducer.mean(), geometry: vungXa, scale: 10, maxPixels: 1e9
  }).values().get(0);
  return ee.Number(1).subtract(conGiu).multiply(100);
};
print('QA60: % diện tích xã bị che', tyLeChe(anhQA60));
Map.addLayer(cucPhuong.style({color: 'red', fillColor: '00000000'}), {}, 'Ranh xã');

// ===== Bước 2
// Cloud Score+: mỗi điểm ảnh một điểm cs từ 0 (bị mây, bóng mây che) đến 1 (quang hẳn)
var csPlus = ee.ImageCollection('GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED');
// linkCollection() tìm ảnh Cloud Score+ cùng mã cảnh và gắn kênh cs vào ảnh Sentinel-2
var anhCoCs = anh.linkCollection(csPlus, ['cs']);
// Giữ điểm ảnh có cs từ ngưỡng trở lên
var cheMayCs = function(anhS2, nguong) {
  return anhS2.updateMask(anhS2.select('cs').gte(nguong));
};
var anhCs = cheMayCs(anhCoCs, 0.6);
Map.addLayer(anhCs, mauThat, 'Che mây bằng Cloud Score+');
print('Cloud Score+ (cs >= 0,6): % diện tích xã bị che', tyLeChe(anhCs));

// ===== Áp dụng
// Ảnh tổng hợp mùa mưa 2024 (tháng 6 đến hết tháng 9) quanh xã Cúc Phương, nới 5 km
var vung = vungXa.buffer(5000).bounds();
var muaMua = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.date('2024-06-01', '2024-10-01'))
  .filter(ee.Filter.bounds(vung));
print('Số ảnh mùa mưa', muaMua.size());
// Không che mây: lấy trung vị luôn
var khongChe = muaMua.median();
// Có che mây: gắn kênh cs cho từng ảnh, che từng ảnh bằng map(), rồi mới lấy trung vị.
// map() chỉ truyền một tham số (ảnh), nên bọc cheMayCs trong một hàm một tham số
var coChe = muaMua
  .linkCollection(csPlus, ['cs'])
  .map(function(a) { return cheMayCs(a, 0.6); })
  .median();
Map.addLayer(khongChe.clip(vung), mauThat, 'Mùa mưa, không che mây');
Map.addLayer(coChe.clip(vung), mauThat, 'Mùa mưa, có che mây');
print('Ảnh có che mây: % diện tích xã còn trống', tyLeChe(coChe));

// ===== Bài tập 1
// So ba ngưỡng cs trên ảnh ngày 11/07/2024
var cacNguong = [0.5, 0.6, 0.65];
print('% diện tích xã bị che theo ngưỡng 0,5 / 0,6 / 0,65', cacNguong.map(function(n) {
  return tyLeChe(cheMayCs(anhCoCs, n));
}));
cacNguong.forEach(function(n) {
  Map.addLayer(cheMayCs(anhCoCs, n), mauThat, 'cs >= ' + n, false);
});

// ===== Bài tập 2
// Ảnh mức 2A cùng cảnh: che theo kênh phân loại cảnh SCL
var anhSR = ee.Image('COPERNICUS/S2_SR_HARMONIZED/20240711T032519_20240711T033258_T48QWH');
// Mã SCL cần che: 3 bóng mây, 8 mây trung bình, 9 mây dày, 10 mây ti. remap() đổi các mã này thành 1, mã khác thành 0
var cheMaySCL = function(anhS2) {
  var laMay = anhS2.select('SCL').remap([3, 8, 9, 10], [1, 1, 1, 1], 0);
  return anhS2.updateMask(laMay.eq(0));
};
var anhSCL = cheMaySCL(anhSR);
Map.addLayer(anhSCL, mauThat, 'Che mây bằng SCL');
print('SCL: % diện tích xã bị che', tyLeChe(anhSCL));

// ===== Bài tập 3
// Landsat 8 và 9 mức 2, mùa mưa 2024, cùng vùng
var landsat = ee.ImageCollection('LANDSAT/LC09/C02/T1_L2')
  .merge(ee.ImageCollection('LANDSAT/LC08/C02/T1_L2'))
  .filter(ee.Filter.date('2024-06-01', '2024-10-01'))
  .filter(ee.Filter.bounds(vung));
print('Số ảnh Landsat 8 và 9 mùa mưa', landsat.size());
// QA_PIXEL: bit 1 mây giãn biên (2), bit 3 mây (8), bit 4 bóng mây (16). 2 + 8 + 16 = 26:
// bitwiseAnd(26) bằng 0 nghĩa là cả ba bit đều tắt
var cheMayLandsat = function(anhL) {
  var sach = anhL.select('QA_PIXEL').bitwiseAnd(26).eq(0);
  // Đổi số nguyên ra độ phản xạ theo hệ số của Landsat Collection 2 mức 2
  var phanXa = anhL.select('SR_B.').multiply(0.0000275).add(-0.2);
  return phanXa.updateMask(sach);
};
var landsatMuaMua = landsat.map(cheMayLandsat).median();
Map.addLayer(landsatMuaMua.clip(vung), {bands: ['SR_B4', 'SR_B3', 'SR_B2'], min: 0, max: 0.3},
    'Landsat mùa mưa, có che mây');
