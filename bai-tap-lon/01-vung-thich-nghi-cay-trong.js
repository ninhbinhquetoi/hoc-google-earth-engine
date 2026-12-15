// Bài tập lớn GEE 1 – Vùng thích nghi cây trồng (cây quế ở Lào Cai)
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/bai-tap-lon-gee-1-vung-thich-nghi-cay-trong/

// ===== Bước 1
// 99 xã, phường của tỉnh Lào Cai (gồm cả Yên Bái cũ)
var xa = ee.FeatureCollection(
    'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025')
  .filter(ee.Filter.eq('pro_name', 'Tỉnh Lào Cai'));
var vung = xa.geometry();
// Địa hình 30 m (Bài 20)
var boDem = ee.ImageCollection('COPERNICUS/DEM/GLO30_2024_1')
  .filter(ee.Filter.bounds(vung)).select('DEM');
var dem = boDem.mosaic().setDefaultProjection(boDem.first().projection());
var doDoc = ee.Terrain.slope(dem);
// Khí hậu trung bình 1991-2020 (Bài 19): tổng hợp ở ô gốc rồi mới nội suy cho nhẹ
var trungBinh30Nam = ee.Filter.date('1991-01-01', '2021-01-01');
var chirps = ee.ImageCollection('UCSB-CHC/CHIRPS/V3/PENTAD').filter(trungBinh30Nam);
var era5 = ee.ImageCollection('ECMWF/ERA5_LAND/MONTHLY_AGGR')
  .select('temperature_2m').filter(trungBinh30Nam);
var muaNam = chirps.sum().divide(30).rename('mua')
  .reproject(chirps.first().projection()).resample('bilinear');
var nhietNam = era5.mean().subtract(273.15).rename('nhiet')
  .reproject(era5.first().projection()).resample('bilinear');
// pH đất ở độ sâu 30 cm, OpenLandMap 250 m (ảnh gốc ghi pH nhân 10)
var phDat = ee.Image('OpenLandMap/SOL/SOL_PH-H2O_USDA-4C1A2A_M/v02')
  .select('b30').divide(10).rename('ph');
print('Thấp nhất, cao nhất', muaNam.addBands(nhietNam).addBands(phDat).reduceRegion({
  reducer: ee.Reducer.minMax(), geometry: vung, scale: 1000
}));
Map.centerObject(vung, 9);
Map.addLayer(muaNam.clip(vung), {min: 1300, max: 2700,
  palette: ['#ffffcc', '#41b6c4', '#253494']}, 'Mưa năm (mm)', false);
Map.addLayer(phDat.clip(vung), {min: 4.8, max: 6.4,
  palette: ['#8c510a', '#f6e8c3', '#01665e']}, 'pH đất', false);

// ===== Bước 2
// Chấm điểm từng tiêu chí: 3 = tốt, 2 = được, 1 = kém
var diemCao = ee.Image(1).where(dem.lte(900), 2)
  .where(dem.gte(200).and(dem.lte(700)), 3);
var diemDoc = ee.Image(1).where(doDoc.lt(35), 2).where(doDoc.lt(15), 3);
var diemMua = ee.Image(1).where(muaNam.gte(1500), 2).where(muaNam.gt(1800), 3);
var diemNhiet = ee.Image(1).where(nhietNam.gte(20).and(nhietNam.lte(26)), 2)
  .where(nhietNam.gte(20).and(nhietNam.lte(21)), 3);
var diemDat = ee.Image(1).where(phDat.lte(6), 2).where(phDat.lte(5.5), 3);
var bangDiem = ee.Image.cat([diemCao, diemDoc, diemMua, diemNhiet, diemDat])
  .rename(['cao', 'doc', 'mua', 'nhiet', 'dat']);
// Phần diện tích (0 đến 1) đạt 3 điểm; cột có đuôi _1 là phần bị 1 điểm
print('Tỷ lệ diện tích', bangDiem.eq(3).addBands(bangDiem.eq(1)).reduceRegion({
  reducer: ee.Reducer.mean(), geometry: vung, scale: 30, maxPixels: 1e9
}));
var mauDiem = {min: 1, max: 3, palette: ['#d73027', '#fee08b', '#1a9850']};
Map.addLayer(diemCao.clip(vung), mauDiem, 'Điểm độ cao', false);
Map.addLayer(diemMua.clip(vung), mauDiem, 'Điểm mưa', false);

// ===== Bước 3
// So sánh từng cặp theo AHP: dòng quan trọng gấp mấy lần cột
// Thứ tự: độ cao, độ dốc, mưa, nhiệt độ, đất
var maTran = [
  [1, 2, 2, 3, 4],
  [1 / 2, 1, 1, 2, 3],
  [1 / 2, 1, 1, 2, 3],
  [1 / 3, 1 / 2, 1 / 2, 1, 2],
  [1 / 4, 1 / 3, 1 / 3, 1 / 2, 1]
];
// Trọng số = trung bình nhân của từng dòng, chia cho tổng
var cong = function(a, b) { return a + b; };
var trungBinhNhan = maTran.map(function(dong) {
  return Math.pow(dong.reduce(function(a, b) { return a * b; }), 1 / 5);
});
var tong = trungBinhNhan.reduce(cong);
var trongSo = trungBinhNhan.map(function(x) { return x / tong; });
// Tỷ số nhất quán CR: dưới 0,1 thì các so sánh không mâu thuẫn nhau
var lamda = maTran.map(function(dong, i) {
  return dong.map(function(x, j) { return x * trongSo[j]; }).reduce(cong) / trongSo[i];
}).reduce(cong) / 5;
print('Trọng số', trongSo, 'CR', (lamda - 5) / 4 / 1.12);

// ===== Bước 4
// Cách 1: cộng điểm có trọng số, rồi chia 3 cấp (3 = S1, 2 = S2, 1 = S3)
var congDiem = function(ts) {
  return bangDiem.multiply(ee.Image.constant(ts)).reduce(ee.Reducer.sum());
};
// Cộng thêm 0,0001 để sai số làm tròn không đẩy điểm đúng ngưỡng xuống cấp dưới
var chiaCap = function(diem) {
  diem = diem.add(0.0001);
  return ee.Image(1).where(diem.gte(2), 2).where(diem.gte(2.5), 3).rename('cap');
};
var diemTong = congDiem(trongSo);
var capTrongSo = chiaCap(diemTong);
// Cách 2: yếu tố hạn chế, lấy điểm thấp nhất trong 5 tiêu chí
var capHanChe = bangDiem.reduce(ee.Reducer.min()).rename('cap');
// Diện tích (ha) theo từng giá trị của ảnh
var haDiem = ee.Image.pixelArea().divide(10000);
var dienTichNhom = function(anhNhom) {
  return haDiem.addBands(anhNhom.toInt()).reduceRegion({
    reducer: ee.Reducer.sum().group({groupField: 1, groupName: 'nhom'}),
    geometry: vung, scale: 30, maxPixels: 1e9
  }).get('groups');
};
// Số hai chữ số: hàng chục là cách 1, hàng đơn vị là cách 2
print('So hai cách (ha)', dienTichNhom(capTrongSo.multiply(10).add(capHanChe)));
var mauCap = {min: 0, max: 3, palette: ['#d9d9d9', '#fee08b', '#a6d96a', '#1a9850']};
Map.addLayer(capTrongSo.clip(vung), mauCap, 'Cách 1: cộng trọng số', false);
Map.addLayer(capHanChe.clip(vung), mauCap, 'Cách 2: yếu tố hạn chế', false);

// ===== Bước 5
// Loại trừ cứng: 40 ruộng nương, 50 nhà cửa, 80 mặt nước, 90 đất ngập nước
var phuDat = ee.ImageCollection('ESA/WorldCover/v200')
  .filter(ee.Filter.bounds(vung)).mosaic();
var datTrong = phuDat.neq(40).and(phuDat.neq(50))
  .and(phuDat.neq(80)).and(phuDat.neq(90));
// Khu bảo tồn đã thành lập, theo WDPA
var khuBaoTon = ee.FeatureCollection('WCMC/WDPA/current/polygons')
  .filter(ee.Filter.bounds(vung)).filter(ee.Filter.eq('STATUS', 'Designated'));
var ngoaiBaoTon = ee.Image(0).paint(khuBaoTon, 1).not();
// Rừng tự nhiên năm 2020 theo JRC: 1 = tái sinh tự nhiên, 10 = nguyên sinh, 20 = trồng
var loaiRung = ee.Image('JRC/GFC2020_subtypes/V2').unmask(0);
var rungTuNhien = loaiRung.eq(1).or(loaiRung.eq(10));
// Phương án rộng: chưa trừ rừng tự nhiên; phương án chặt: trừ luôn
var duocXet = datTrong.and(ngoaiBaoTon).and(dem.lte(900));
var capRong = capTrongSo.multiply(duocXet);
var capChat = capRong.multiply(rungTuNhien.not());
// Hàng chục là cấp (0 = bị loại), hàng đơn vị bằng 1 nếu là rừng tự nhiên
print('Diện tích từng cấp (ha)', dienTichNhom(capRong.multiply(10).add(rungTuNhien)));
Map.addLayer(capRong.clip(vung), mauCap, 'Vùng thích nghi, phương án rộng');
Map.addLayer(capChat.clip(vung), mauCap, 'Vùng thích nghi, phương án chặt', false);
Map.addLayer(khuBaoTon.style({color: '984ea3', fillColor: '00000000'}), {},
    'Khu bảo tồn (WDPA)', false);

// ===== Bước 6
// Cộng ha theo xã: tổng, S1, S1 + S2, S1 phương án chặt, rừng trồng, rừng tự nhiên
var xepXa = ee.Image.cat([
  ee.Image(1), capRong.eq(3), capRong.gte(2), capChat.eq(3), capTrongSo.gte(2),
  loaiRung.eq(20), rungTuNhien
]).rename(['ha_xa', 's1', 's12', 's1_chat', 'hop_sinh_thai', 'trong', 'tu_nhien'])
  .multiply(haDiem);
var bangXa = xepXa.reduceRegions({
  collection: xa.select(['com_name']), reducer: ee.Reducer.sum(), scale: 30
}).map(function(x) {
  return x.set('ty_le', x.getNumber('s12').divide(x.getNumber('ha_xa')).multiply(100));
});
var layCot = function(bang, cot) {
  return bang.reduceColumns(ee.Reducer.toList(cot.length), cot).get('list');
};
// Mỗi dòng: xã, ha S1, ha S1 phương án chặt, ha S1 + S2, % S1 + S2
var cot = ['com_name', 's1', 's1_chat', 's12', 'ty_le'];
print('Xếp hạng xã', ee.Dictionary({
  nhieu_s1: layCot(bangXa.sort('s1', false).limit(10), cot),
  nhieu_s12: layCot(bangXa.sort('s12', false).limit(10), cot)
}));
var banDoXa = ee.Image().float().paint(bangXa, 'ty_le');
Map.addLayer(banDoXa, {min: 0, max: 100,
  palette: ['#f7fcf5', '#a1d99b', '#00441b']}, 'Tỷ lệ S1 + S2 theo xã (%)', false);
Map.addLayer(xa.style({color: '555555', fillColor: '00000000', width: 1}), {}, 'Ranh xã');

// ===== Bước 7
// Vùng S1 (phương án rộng) khi đổi trọng số hoặc đổi ngưỡng mưa
var vungS1 = function(ts) { return chiaCap(congDiem(ts)).eq(3).and(duocXet); };
var goc = vungS1(trongSo);
// Giả sử CHIRPS ghi thiếu 10 % mưa: nhân 1,1 rồi chấm lại điểm mưa
var muaThem = muaNam.multiply(1.1);
var diemMuaMoi = ee.Image(1).where(muaThem.gte(1500), 2).where(muaThem.gt(1800), 3);
var diemMoi = diemTong.add(diemMuaMoi.subtract(diemMua).multiply(trongSo[2]));
var cacS1 = ee.Image.cat([
  goc,
  vungS1([0.2, 0.2, 0.2, 0.2, 0.2]),
  vungS1([0.35, 0.25, 0.25, 0, 0.15]),
  vungS1([0.2, 0.2, 0.4, 0.1, 0.1]),
  chiaCap(diemMoi).eq(3).and(duocXet)
]).rename(['ahp', 'deu', 'bo_nhiet', 'nang_mua', 'mua_them']);
// Vùng chắc chắn: kịch bản nào cũng ra S1
var chacChan = cacS1.reduce(ee.Reducer.min()).rename('chac_chan');
// Cột có đuôi _1 là phần trùng với S1 gốc
var tatCa = cacS1.addBands(cacS1.multiply(goc)).addBands(chacChan);
print('S1 từng kịch bản (ha)', tatCa.multiply(haDiem).reduceRegion({
  reducer: ee.Reducer.sum(), geometry: vung, scale: 30, maxPixels: 1e9
}));
Map.addLayer(chacChan.selfMask().clip(vung), {palette: ['#00441b']},
    'S1 chắc chắn', false);

// ===== Bước 8
// 7 xã báo chí nêu trồng nhiều quế: kết quả có khớp không?
var xaQue = bangXa.filter(ee.Filter.inList('com_name', ['Xã Tân Hợp', 'Xã Mỏ Vàng',
  'Xã Châu Quế', 'Xã Nghĩa Đô', 'Xã Mậu A', 'Xã Xuân Ái', 'Xã Xuân Hòa']));
// Phần trăm của một cột so với tổng diện tích các xã trong bảng
var phanTram = function(bang, cot) {
  return bang.aggregate_sum(cot).divide(bang.aggregate_sum('ha_xa')).multiply(100);
};
print('Đối chiếu vùng quế', ee.Dictionary({
  hop_7_xa: phanTram(xaQue, 'hop_sinh_thai'),
  hop_ca_tinh: phanTram(bangXa, 'hop_sinh_thai'),
  s1_7_xa: phanTram(xaQue, 's1'),
  s1_ca_tinh: phanTram(bangXa, 's1'),
  // Xã, tổng ha, ha hợp sinh thái, ha S1, rừng trồng JRC, rừng tự nhiên JRC
  tung_xa: layCot(xaQue,
      ['com_name', 'ha_xa', 'hop_sinh_thai', 's1', 'trong', 'tu_nhien'])
}));
// Điểm trung bình từng tiêu chí ở 7 xã quế: điểm nào kéo xuống?
print('Điểm trung bình 7 xã quế', bangDiem.reduceRegion({
  reducer: ee.Reducer.mean(), geometry: xaQue.geometry(), scale: 30, maxPixels: 1e9
}));
