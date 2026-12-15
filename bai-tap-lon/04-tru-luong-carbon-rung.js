// Bài tập lớn GEE 4 – Trữ lượng carbon rừng và phát thải do mất rừng
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/bai-tap-lon-gee-4-tru-luong-carbon-rung/

// ===== Bước 1
// Sáu xã của huyện Con Cuông cũ, tỉnh Nghệ An (ranh giới sau sắp xếp năm 2025)
var tenXa = ['Xã Con Cuông', 'Xã Bình Chuẩn', 'Xã Châu Khê',
  'Xã Cam Phục', 'Xã Mậu Thạch', 'Xã Môn Sơn'];
var xa = ee.FeatureCollection(
    'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025')
  .filter(ee.Filter.eq('pro_name', 'Tỉnh Nghệ An'))
  .filter(ee.Filter.inList('com_name', tenXa));
var vung = xa.geometry();

// Sinh khối trên mặt đất (AGB) của ESA CCI, tấn chất khô/ha, điểm ảnh 100 m
var cci = ee.ImageCollection('ESA/CCI/Above_Ground_Biomass/V6_0');
print('Các năm có bản đồ ESA CCI', cci.aggregate_array('system:index'));
var layCci = function(nam) {
  // Chỗ không có số liệu (ruộng, khu dân cư, sông) coi như 0 tấn
  return ee.Image('ESA/CCI/Above_Ground_Biomass/V6_0/' + nam).unmask(0);
};
var agb2022 = layCci('2022').select('agb');
print('AGB năm 2022 (tấn/ha): trung vị, phân vị 95, lớn nhất', agb2022.reduceRegion({
  reducer: ee.Reducer.percentile([50, 95, 100]), geometry: vung, scale: 100}));

var mauAgb = {min: 0, max: 350,
  palette: ['#f7f4e3', '#d9e8a4', '#8cc665', '#2f8f46', '#0b4f2c', '#06261a']};
Map.centerObject(xa, 10);
Map.addLayer(agb2022.clip(vung), mauAgb, 'AGB 2022 (tấn/ha)');
Map.addLayer(xa.style({color: 'd7301f', fillColor: '00000000'}), {}, 'Ranh sáu xã');

// ===== Bước 2
// Hệ số: R (rễ / thân cành) theo IPCC 2019 bảng 4.4, rừng mưa nhiệt đới châu Á
var R_THAP = 0.207;        // AGB từ 125 tấn/ha trở xuống
var R_CAO = 0.212;         // AGB trên 125 tấn/ha
var TY_LE_C = 0.47;        // phần carbon trong chất khô, IPCC 2006
var DOI_CO2 = 44 / 12;     // khối lượng phân tử CO2 chia cho C

// Nhận ảnh AGB (tấn chất khô/ha), trả ảnh carbon của thân, cành và rễ (tấn C/ha)
var raCarbon = function(agb, rThap, rCao) {
  var r = ee.Image(rThap).where(agb.gt(125), rCao);
  var bgb = agb.multiply(r);                 // sinh khối dưới mặt đất
  return agb.add(bgb).multiply(TY_LE_C).rename('carbon');
};
var c2022 = raCarbon(agb2022, R_THAP, R_CAO);
// Thử công thức bằng một điểm ảnh 200 tấn/ha: phải ra 200 x 1,212 x 0,47 = 113,9
print('Thử: AGB 200 tấn/ha ra bao nhiêu tấn C/ha', raCarbon(ee.Image(200), R_THAP, R_CAO)
  .reduceRegion(ee.Reducer.first(), vung.centroid(100), 100).get('carbon'));
Map.addLayer(c2022.clip(vung), {min: 0, max: 200, palette: mauAgb.palette},
  'Carbon 2022 (tấn C/ha)', false);

// ===== Bước 3
// Tấn C của từng điểm ảnh = tấn C/ha x diện tích điểm ảnh (ha); rồi mới cộng theo xã
var ha = ee.Image.pixelArea().divide(10000);
var anhTong = c2022.multiply(ha).rename('tan_c').addBands(ha.rename('ha'));
var theoXa = anhTong.reduceRegions({
  collection: xa.select(['com_name']), reducer: ee.Reducer.sum(), scale: 100
}).map(function(f) {
  var tanC = f.getNumber('tan_c');
  return f.set('tan_co2', tanC.multiply(DOI_CO2), 'c_tren_ha', tanC.divide(f.get('ha')));
});
print('Xã, ha, tấn C, tấn CO2, tấn C/ha', theoXa.sort('tan_c', false).reduceColumns(
  ee.Reducer.toList(5), ['com_name', 'ha', 'tan_c', 'tan_co2', 'c_tren_ha']).get('list'));
var tongC = theoXa.aggregate_sum('tan_c');
print('Cả sáu xã, tấn C', tongC);
print('Cả sáu xã, tấn CO2', ee.Number(tongC).multiply(DOI_CO2));

// Cách sai hay gặp: cộng thẳng tấn C/ha, tức là coi mỗi điểm ảnh đúng 1 ha
print('SAI, cộng thẳng không nhân diện tích', c2022.reduceRegion({
  reducer: ee.Reducer.sum().unweighted(), geometry: vung, scale: 100}).get('carbon'));

// ===== Bước 4
// GEDI L4B: AGB từ tia laser trên trạm vũ trụ, 2019 - 2021, ô 1 km, kèm sai số chuẩn SE
var gedi = ee.Image('LARSE/GEDI/GEDI04_B_002');
var mu = gedi.select('MU');
// Chỉ so ở những ô mà GEDI có số
var anhSo = ee.Image.cat([
  layCci('2020').select('agb').updateMask(mu.mask()).rename('cci'),
  mu.rename('gedi'),
  mu.mask().rename('phu')
]);
var soSanh = anhSo.reduceRegions({
  collection: xa.select(['com_name']), reducer: ee.Reducer.mean(), scale: 100});
print('Xã, CCI 2020, GEDI (tấn/ha), phần xã có số GEDI', soSanh.reduceColumns(
  ee.Reducer.toList(4), ['com_name', 'cci', 'gedi', 'phu']).get('list'));
print('Cả vùng', anhSo.reduceRegion({
  reducer: ee.Reducer.mean(), geometry: vung, scale: 100, maxPixels: 1e9}));
Map.addLayer(mu.clip(vung), mauAgb, 'AGB GEDI L4B (tấn/ha)', false);

// ===== Bước 5
// Mất cây 2021 - 2025 (Hansen), chỉ lấy nơi tán che năm 2000 từ 30 %
var hansen = ee.Image('UMD/hansen/global_forest_change_2025_v1_13');
var TAN_CHE = 30;
var namMat = hansen.select('lossyear').unmask(0);
var matRung = namMat.gte(21).and(hansen.select('treecover2000').gte(TAN_CHE));
// Carbon TRƯỚC khi mất: bản đồ sinh khối năm 2020
var c2020 = raCarbon(layCci('2020').select('agb'), R_THAP, R_CAO);
var phatThai = c2020.multiply(DOI_CO2).multiply(ha).rename('tan_co2')
  .addBands(ha.rename('ha_mat')).updateMask(matRung);

var theoNam = phatThai
  .addBands(namMat.add(2000).rename('nam').updateMask(matRung)).reduceRegion({
  reducer: ee.Reducer.sum().repeat(2).group({groupField: 2, groupName: 'nam'}),
  geometry: vung, scale: 30, maxPixels: 1e9});
print('Từng năm: [tấn CO2, ha mất]', theoNam.get('groups'));
var phatThaiXa = phatThai.reduceRegions({
  collection: xa.select(['com_name']), reducer: ee.Reducer.sum(), scale: 30});
print('Xã, ha mất, tấn CO2 (2021 - 2025)', phatThaiXa.sort('tan_co2', false)
  .reduceColumns(ee.Reducer.toList(3), ['com_name', 'ha_mat', 'tan_co2']).get('list'));
print('Cả vùng: ha mất, tấn CO2', phatThaiXa.aggregate_sum('ha_mat'),
  phatThaiXa.aggregate_sum('tan_co2'));
Map.addLayer(namMat.updateMask(matRung).clip(vung),
  {min: 21, max: 25, palette: ['#ffd92f', '#e31a1c']}, 'Mất cây 2021 - 2025', false);

// ===== Bước 6
// Sai số 95 % của AGB trung bình, theo hai giả định về sai số giữa các ô GEDI
var se = gedi.select('SE');
var tong = ee.Image.cat([mu.gte(0).rename('n'), mu.rename('mu'), se.rename('se'),
  se.pow(2).rename('se2')]).reduceRegion({reducer: ee.Reducer.sum(), geometry: vung,
  crs: mu.projection(), maxPixels: 1e9});
var n = tong.getNumber('n');
var muTb = tong.getNumber('mu').divide(n);
var seDocLap = tong.getNumber('se2').sqrt().divide(n);   // ô lệch cao, ô lệch thấp
var seCungLech = tong.getNumber('se').divide(n);         // mọi ô cùng lệch một phía
print('Số ô GEDI, AGB trung bình (tấn/ha)', n, muTb);
print('Sai số 95 %, các ô độc lập (%)', seDocLap.multiply(196).divide(muTb));
print('Sai số 95 %, các ô cùng lệch (%)', seCungLech.multiply(196).divide(muTb));

// Đổi hệ số R sang bộ Việt Nam dùng khi nộp mức tham chiếu REDD+ năm 2016
var tongVung = function(anhTan, tiLe) {
  return anhTan.reduceRegion({reducer: ee.Reducer.sum(), geometry: vung,
    scale: tiLe, maxPixels: 1e9}).getNumber('carbon');
};
var cVn = tongVung(raCarbon(agb2022, 0.205, 0.235).multiply(ha), 100);
print('Tổng C thay đổi khi đổi R (%)', cVn.divide(tongC).subtract(1).multiply(100));
// Bỏ ngưỡng tán che: lấy cả nơi năm 2000 chưa có cây (rừng trồng sau này)
print('Tấn CO2 2021 - 2025 nếu bỏ ngưỡng tán che',
  tongVung(c2020.multiply(DOI_CO2).multiply(ha).updateMask(namMat.gte(21)), 30));
// Sinh khối nơi mất cây, ở chỗ cả hai bản đồ cùng có số
print('AGB trước khi mất cây (tấn/ha)', anhSo.select(['cci', 'gedi']).updateMask(matRung)
  .reduceRegion({reducer: ee.Reducer.mean(), geometry: vung, scale: 30, maxPixels: 1e9}));

// ===== Bước 7
// Một dòng kết quả cho từng xã, để chép vào báo cáo
var baoCao = theoXa.map(function(f) {
  var mat = phatThaiXa.filter(ee.Filter.eq('com_name', f.get('com_name'))).first();
  var moiNam = ee.Number(mat.get('tan_co2')).divide(5);
  var dong = ee.String(f.get('com_name')).cat(': ')
    .cat(f.getNumber('tan_c').divide(1e6).format('%.2f')).cat(' triệu tấn C; ')
    .cat(f.getNumber('c_tren_ha').format('%.0f')).cat(' tấn C/ha; mất cây ')
    .cat(moiNam.divide(1000).format('%.1f')).cat(' nghìn tấn CO2/năm, bằng ')
    .cat(moiNam.divide(f.getNumber('tan_co2')).multiply(100).format('%.2f'))
    .cat(' % trữ lượng');
  return f.set('dong', dong, 'co2_mat_5nam', mat.get('tan_co2'));
});
print('Dòng báo cáo', baoCao.sort('tan_c', false).aggregate_array('dong'));
Export.table.toDrive({
  collection: baoCao, description: 'carbon_con_cuong_2022', fileFormat: 'CSV',
  selectors: ['com_name', 'ha', 'tan_c', 'tan_co2', 'c_tren_ha', 'co2_mat_5nam']
});
