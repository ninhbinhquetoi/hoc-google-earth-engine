// Phát hiện biến động: khoảng cách phổ và phân loại trực tiếp
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-28-phat-hien-bien-dong/

// ===== Bước 1
// Hai xã quanh sân bay Long Thành, tỉnh Đồng Nai: ảnh mùa khô trước (2020) và sau (2026)
var xa = ee.FeatureCollection(
  'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025')
  .filter(ee.Filter.eq('pro_name', 'Tỉnh Đồng Nai'))
  .filter(ee.Filter.inList('com_name', ['Xã Long Thành', 'Xã Bình An']));
var vung = xa.geometry();
var kenh = ['B2', 'B3', 'B4', 'B8', 'B11', 'B12'];
// Chỉ giữ điểm ảnh SCL 4 đến 7 (cây, đất trống, nước, chưa rõ), đổi ra độ phản xạ
var cheMay = function(anh) {
  var scl = anh.select('SCL');
  return anh.select(kenh).updateMask(scl.gte(4).and(scl.lte(7))).divide(10000);
};
var ghepAnh = function(tuNgay, denNgay) {
  var bo = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
    .filter(ee.Filter.bounds(vung))
    .filter(ee.Filter.inList('MGRS_TILE', ['48PYS', '48PYT']))
    .filter(ee.Filter.date(tuNgay, denNgay))
    .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 40));
  print('Số ảnh từ ' + tuNgay + ' đến trước ' + denNgay, bo.size());
  return bo.map(cheMay).median().clip(vung);
};
var truoc = ghepAnh('2020-01-01', '2020-04-01');
var sau = ghepAnh('2026-01-01', '2026-04-01');
var mauGia = {bands: ['B11', 'B8', 'B4'], min: 0, max: [0.45, 0.5, 0.3]};
Map.centerObject(vung, 12);
Map.addLayer(truoc, mauGia, 'Ảnh trước (2020)');
Map.addLayer(sau, mauGia, 'Ảnh sau (2026)');

// ===== Bước 2
// Khoảng cách phổ: mỗi điểm ảnh là một véc tơ 6 kênh, đo hai véc tơ khác nhau bao nhiêu
var gocPho = truoc.spectralDistance(sau, 'sam').rename('goc');
var euclid = truoc.spectralDistance(sau, 'sed').sqrt().rename('euclid');
var daiMau = ['#000004', '#51127c', '#b73779', '#fc8961', '#fcfdbf'];
Map.addLayer(gocPho, {min: 0, max: 0.6, palette: daiMau}, 'Góc phổ (radian)');
Map.addLayer(euclid, {min: 0, max: 0.4, palette: daiMau}, 'Khoảng cách Euclid', false);
// Thử: làm tối chính ảnh 2020 còn 70 %, rồi so với ảnh gốc tại một lô cây
var anhToi = truoc.multiply(0.7);
var diemThu = ee.Geometry.Point([107.0486, 10.8762]);
print('Ảnh tối đi 30 % so với ảnh gốc',
  truoc.spectralDistance(anhToi, 'sam').rename('goc').addBands(
    truoc.spectralDistance(anhToi, 'sed').sqrt().rename('euclid'))
  .reduceRegion({reducer: ee.Reducer.first(), geometry: diemThu, scale: 10}));

// Cắt ngưỡng góc phổ 0,35 radian (khoảng 20 độ) rồi tính diện tích
var bienDong = gocPho.gt(0.35).rename('ha');
Map.addLayer(bienDong.selfMask(), {palette: ['red']}, 'Biến động (góc > 0,35)', false);
var dienTich = function(anhMotLop) {
  return anhMotLop.multiply(ee.Image.pixelArea()).divide(10000).reduceRegion({
    reducer: ee.Reducer.sum(), geometry: vung, scale: 30, maxPixels: 1e9
  }).values().get(0);
};
print('Diện tích hai xã (ha)', vung.area(10).divide(10000));
print('Diện tích biến động, góc phổ > 0,35 (ha)', dienTich(bienDong));

// ===== Bước 3
// 13 điểm mẫu mỗi lớp, đã soi trên cả hai ảnh 2020 và 2026 (kinh độ, vĩ độ)
var giuXanh = [
  [107.0486, 10.8762], [107.0018, 10.8632], [107.0015, 10.8208], [106.9645, 10.7355],
  [107.0191, 10.8147], [107.0552, 10.8499], [106.9952, 10.8210], [107.0805, 10.8023],
  [107.0081, 10.8381], [107.0044, 10.8490], [107.0451, 10.8600], [107.0683, 10.8483],
  [107.0651, 10.8201]];
var khongCay = [
  [107.0051, 10.8074], [106.9512, 10.7914], [106.9846, 10.8435], [107.0390, 10.8210],
  [106.9864, 10.8413], [106.9623, 10.7664], [106.9819, 10.7964], [107.0006, 10.8095],
  [107.0006, 10.8040], [106.9842, 10.7921], [106.9661, 10.8185], [106.9479, 10.7973],
  [106.9686, 10.8172]];
var matXanh = [
  [107.0094, 10.7565], [107.0246, 10.7619], [107.0633, 10.7860], [107.0329, 10.8237],
  [107.0317, 10.7608], [107.0376, 10.7416], [107.0439, 10.8219], [107.0266, 10.7682],
  [107.0539, 10.7986], [107.0575, 10.8034], [107.0455, 10.7718], [107.0306, 10.7835],
  [106.9999, 10.7923]];
var themXanh = [
  [106.9672, 10.8065], [107.0106, 10.7811], [107.0547, 10.8138], [106.9900, 10.8302],
  [107.0396, 10.7969], [107.0177, 10.8383], [107.0106, 10.7738], [107.0194, 10.7880],
  [107.0246, 10.7975], [107.0358, 10.8650], [107.0275, 10.8526], [107.0282, 10.8390],
  [107.0331, 10.7968]];
var taoDiem = function(toaDo, lop) {
  return ee.FeatureCollection(toaDo.map(function(td) {
    return ee.Feature(ee.Geometry.Point(td), {lop: lop});
  }));
};
var diemMau = taoDiem(giuXanh, 1).merge(taoDiem(khongCay, 2))
  .merge(taoDiem(matXanh, 3)).merge(taoDiem(themXanh, 4));
print('Số điểm mẫu từng lớp', diemMau.aggregate_histogram('lop'));

// ===== Bước 4
// Chồng 6 kênh trước + 6 kênh sau thành ảnh 12 kênh, phân loại một lần ra biến động
var kenhTruoc = ['t_B2', 't_B3', 't_B4', 't_B8', 't_B11', 't_B12'];
var kenhSau = ['s_B2', 's_B3', 's_B4', 's_B8', 's_B11', 's_B12'];
var anhChong = truoc.rename(kenhTruoc).addBands(sau.rename(kenhSau));
print('Kênh của ảnh chồng', anhChong.bandNames());
var mau = anhChong.sampleRegions({collection: diemMau, properties: ['lop'], scale: 10});
var rungNgauNhien = ee.Classifier.smileRandomForest({numberOfTrees: 100, seed: 28})
  .train({features: mau, classProperty: 'lop', inputProperties: anhChong.bandNames()});
var banDo = anhChong.classify(rungNgauNhien).rename('lop');
var mauLop = {min: 1, max: 4, palette: ['#1b7837', '#bdbdbd', '#e31a1c', '#1f78b4']};
Map.addLayer(banDo, mauLop, '1 giữ xanh, 2 không cây, 3 mất xanh, 4 thêm xanh');
var haTheoLop = function(anhLop, vungTinh) {
  return ee.Image.pixelArea().divide(10000).addBands(anhLop).reduceRegion({
    reducer: ee.Reducer.sum().group({groupField: 1, groupName: 'lop'}),
    geometry: vungTinh, scale: 30, maxPixels: 1e9
  }).get('groups');
};
print('Diện tích từng lớp (ha)', haTheoLop(banDo, vung));

// ===== Bài tập 1
// 60 điểm rải ngẫu nhiên, gán nhãn bằng mắt trên hai ảnh, không dùng để huấn luyện
var ktGiuXanh = [
  [106.9657, 10.7910], [107.0657, 10.8483], [107.0269, 10.8333], [106.9706, 10.8258],
  [106.9621, 10.7362], [107.0228, 10.8464], [106.9996, 10.8497], [107.0743, 10.7857],
  [106.9806, 10.8300], [107.0110, 10.8255], [107.0447, 10.8452], [107.0931, 10.7885],
  [107.0460, 10.8505], [107.0229, 10.7840], [107.0711, 10.8189], [106.9274, 10.7798],
  [107.0263, 10.8163], [107.0743, 10.8026], [107.0773, 10.8451], [107.0209, 10.8091],
  [106.9679, 10.7362], [107.0637, 10.8272], [107.0025, 10.8403], [107.0060, 10.7543],
  [107.0409, 10.8123], [106.9722, 10.8266], [106.9705, 10.8243], [107.0196, 10.8666],
  [107.0241, 10.8505], [107.0068, 10.8121], [107.0598, 10.8099], [106.9574, 10.7552],
  [107.0719, 10.7618], [107.0353, 10.7555]];
var ktKhongCay = [
  [106.9931, 10.7880], [106.9765, 10.8019], [107.0061, 10.7452], [107.0138, 10.7924],
  [107.0679, 10.8292], [106.9653, 10.7365], [106.9691, 10.7817], [106.9555, 10.7939],
  [106.9927, 10.7878], [106.9568, 10.7852], [106.9890, 10.7950], [106.9883, 10.8487],
  [107.0666, 10.7742], [107.0314, 10.8118], [107.0609, 10.8299]];
var ktMatXanh = [
  [107.0560, 10.7989], [107.0225, 10.7664], [107.0333, 10.7858], [107.0388, 10.7861],
  [106.9482, 10.7636], [107.0767, 10.7722], [107.0028, 10.7955], [107.0211, 10.7785]];
var ktThemXanh = [
  [107.0395, 10.8578], [107.0546, 10.8083], [107.0402, 10.8096]];
var diemKiem = taoDiem(ktGiuXanh, 1).merge(taoDiem(ktKhongCay, 2))
  .merge(taoDiem(ktMatXanh, 3)).merge(taoDiem(ktThemXanh, 4));
var ketQua = banDo.rename('doan').sampleRegions({
  collection: diemKiem, properties: ['lop'], scale: 10
});
var maTran = ketQua.errorMatrix('lop', 'doan');
print('Ma trận sai số (hàng: thật, cột: bản đồ)', maTran);
print('Độ chính xác toàn cục', maTran.accuracy());

// ===== Áp dụng
// Danh sách kiểm tra thực địa: chỉ giữ mảng mất thảm xanh từ 1 ha, rồi cộng theo xã
var matThamXanh = banDo.eq(3).selfMask();
var soDiem = matThamXanh.connectedPixelCount(25, true)
  .reproject({crs: 'EPSG:32648', scale: 20});
var mangLon = matThamXanh.updateMask(soDiem.gte(25)).rename('ha');
Map.addLayer(mangLon, {palette: ['#ffff00']}, 'Mất thảm xanh, mảng từ 1 ha', false);
var haTheoXa = ee.Image.pixelArea().divide(10000).updateMask(mangLon).reduceRegions({
  collection: xa, reducer: ee.Reducer.sum(), scale: 20
});
print('Mất thảm xanh, mảng từ 1 ha, theo xã (ha)',
  haTheoXa.reduceColumns(ee.Reducer.toList(2), ['com_name', 'sum']).get('list'));

// ===== Bài tập 2
// Góc phổ hay Euclid tách lớp tốt hơn? Đếm điểm mẫu vượt ngưỡng ở từng nhóm
var mauKC = gocPho.addBands(euclid).sampleRegions({
  collection: diemMau, properties: ['lop'], scale: 10
});
var khongDoi = mauKC.filter(ee.Filter.lte('lop', 2));
var coDoi = mauKC.filter(ee.Filter.gte('lop', 3));
var dem = function(kenhDo, nguong) {
  var loc = ee.Filter.gt(kenhDo, nguong);
  return ee.List([khongDoi.filter(loc).size(), coDoi.filter(loc).size()]);
};
print('Góc phổ > 0,35: [báo nhầm / 26, bắt đúng / 26]', dem('goc', 0.35));
print('Euclid > 0,20: [báo nhầm / 26, bắt đúng / 26]', dem('euclid', 0.20));
print('Euclid > 0,15: [báo nhầm / 26, bắt đúng / 26]', dem('euclid', 0.15));

// ===== Bài tập 3
// Cùng năm 2026: tháng 1 so với tháng 3. Biến động "ảo" do cao su rụng lá là bao nhiêu?
var thang1 = ghepAnh('2026-01-01', '2026-02-01');
var thang3 = ghepAnh('2026-03-01', '2026-04-01');
var bienDongMua = thang1.spectralDistance(thang3, 'sam').gt(0.35).rename('ha');
Map.addLayer(bienDongMua.selfMask(), {palette: ['magenta']},
  'Tháng 1 và tháng 3/2026', false);
print('Biến động giữa tháng 1 và tháng 3/2026 (ha)', dienTich(bienDongMua));
