// Bài tập lớn Google Earth Engine 2 – Vùng thích nghi của loài động vật (MaxEnt)
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/bai-tap-lon-gee-2-vung-thich-nghi-loai-dong-vat/

// ===== Bước 1
// Ô 0,05 độ (khoảng 5,5 km) có ghi nhận nuốc bụng đỏ, nguồn GBIF 2000-2026
// Mã ô = cột x 1000 + hàng; cột = kinh độ / 0,05, hàng = vĩ độ / 0,05 (làm tròn xuống)
var oLoai = [
  2044447, 2077207, 2079207, 2079443, 2080202, 2080206, 2080444, 2081433, 2084439,
  2085439, 2092414, 2095456, 2096455, 2100400, 2100404, 2102456, 2103399, 2103402,
  2104408, 2105397, 2107421, 2110390, 2111406, 2111407, 2111448, 2112405, 2112406,
  2112407, 2112428, 2112429, 2112448, 2113404, 2113405, 2113430, 2114404, 2114405,
  2117452, 2118404, 2118405, 2122355, 2123350, 2124349, 2124350, 2124351, 2125349,
  2125350, 2125351, 2126349, 2126351, 2129347, 2129457, 2130455, 2130458, 2131336,
  2132339, 2137332, 2139225, 2140225, 2141222, 2141225, 2141227, 2143242, 2145225,
  2147222, 2147228, 2147229, 2147317, 2148222, 2148228, 2148229, 2148317, 2152318,
  2153304, 2154304, 2156302, 2156323, 2157301, 2157323, 2157324, 2157325, 2158300,
  2159231, 2159313, 2160299, 2161228, 2161229, 2161230, 2161231, 2163238, 2163315,
  2163320, 2164293, 2165233, 2165291, 2165292, 2165293, 2166236, 2166238, 2166292,
  2166293, 2167237, 2167238, 2167239, 2167240, 2167241, 2167242, 2167293, 2168237,
  2168238, 2168240, 2168248, 2168292, 2169237, 2169239, 2170242, 2170289, 2171307,
  2172242, 2172289, 2173236, 2173241, 2173242, 2173243, 2179242, 2185265
];
var taoDiem = function(ma) {
  var cot = Math.floor(ma / 1000), hang = ma % 1000;
  var tamO = ee.Geometry.Point([(cot + 0.5) * 0.05, (hang + 0.5) * 0.05]);
  return ee.Feature(tamO, {presence: 1});
};
var diemLoai = ee.FeatureCollection(oLoai.map(taoDiem));
var tinh = ee.FeatureCollection(
  'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_34_tinh_2025');
print('Số ô có ghi nhận', diemLoai.size());
Map.setCenter(107, 16, 6);
Map.addLayer(tinh.style({color: '777777', fillColor: 'f4f4f4', width: 1}), {}, '34 tỉnh');
Map.addLayer(diemLoai.style({color: 'd7301f', pointSize: 4}), {}, 'Ô có ghi nhận');

// ===== Bước 2
// Đưa mọi biến môi trường về cùng lưới 0,05 độ với điểm loài
var luoi = ee.Projection('EPSG:4326', [0.05, 0, 0, 0, -0.05, 0]);
var veLuoi = function(anh, anhGoc, ham) {
  return anh.setDefaultProjection(anhGoc.projection())
    .reduceResolution({reducer: ham, maxPixels: 4096}).reproject(luoi);
};
var tb = ee.Reducer.mean();
var khiHau = ee.Image('WORLDCLIM/V1/BIO').select(['bio01', 'bio04', 'bio12', 'bio15']);
var dem = ee.Image('USGS/GMTED2010_FULL').select('mea');
var nam2025 = ee.Filter.date('2025-01-01', '2026-01-01');
var cay = ee.ImageCollection('MODIS/061/MOD44B').filter(nam2025).first()
  .select('Percent_Tree_Cover');
var boNdvi = ee.ImageCollection('MODIS/061/MOD13A3').filter(nam2025).select('NDVI');
var bien = ee.Image.cat([
  veLuoi(khiHau.multiply([0.1, 0.001, 1, 1]), khiHau, tb),
  veLuoi(dem, dem, tb).rename('do_cao'),
  veLuoi(dem, dem, ee.Reducer.stdDev()).rename('go_ghe'),
  veLuoi(cay.updateMask(cay.lte(100)), cay, tb).rename('tan_cay'),
  veLuoi(boNdvi.mean().multiply(0.0001), boNdvi.first(), tb).rename('ndvi')
]).float();
var dinhCao = veLuoi(dem, dem, ee.Reducer.max()).rename('dinh_cao');
// Làm sạch: bỏ ô vừa không có đồi núi từ 300 m vừa tán cây dưới 40 %
var coLoai = bien.addBands(dinhCao)
  .sampleRegions({collection: diemLoai, projection: luoi, geometries: true})
  .filter(ee.Filter.or(ee.Filter.gte('dinh_cao', 300), ee.Filter.gte('tan_cay', 40)));
print('Số ô còn lại sau khi làm sạch', coLoai.size());
Map.addLayer(bien.select('tan_cay'),
  {min: 0, max: 80, palette: ['f7fcf5', '74c476', '00441b']}, 'Tán cây (%)', false);

// ===== Bước 3
// Ô 0,2 độ có từ 100 ghi nhận chim bất kỳ trên GBIF: nơi người quan sát chim đã đến
var oDen = [
  511111, 514112, 519050, 519051, 515106, 515107, 519109, 518111, 519110, 519111, 519112,
  523043, 524046, 520050, 520051, 522052, 523051, 520096, 524095, 523103, 520108, 520109,
  521109, 520110, 520111, 523114, 524113, 524114, 524115, 525048, 528046, 528049, 529046,
  529048, 529049, 525052, 525053, 525054, 526054, 527051, 527052, 527053, 528050, 528051,
  528052, 528053, 529050, 529051, 529058, 525099, 526099, 527095, 528096, 528097, 528099,
  525100, 525102, 525103, 526102, 527101, 527104, 528101, 528103, 528104, 529101, 529102,
  529104, 526105, 527105, 527106, 528105, 528106, 528107, 529105, 529106, 525114, 528112,
  529112, 529113, 525115, 526116, 532043, 533043, 531048, 533049, 530050, 530051, 531051,
  531052, 532051, 532053, 532054, 533050, 533051, 533052, 533053, 533054, 534051, 534052,
  534053, 534054, 532055, 533057, 534055, 534056, 532083, 532084, 533083, 533084, 534083,
  530087, 530088, 530089, 531087, 531088, 533087, 531104, 532101, 533103, 533104, 534103,
  534104, 531105, 531108, 531113, 532113, 532114, 535051, 535052, 535054, 536052, 536054,
  537052, 538053, 538054, 539053, 539054, 535055, 535056, 536055, 536056, 536057, 536058,
  537055, 537056, 537057, 538057, 539057, 537064, 538064, 539062, 539063, 539064, 539069,
  539073, 539074, 536079, 537079, 538075, 538076, 539075, 539077, 539079, 535084, 537081,
  537082, 538082, 539080, 539081, 535103, 535104, 536104, 540054, 541054, 540057, 540058,
  540059, 541057, 541058, 541059, 542055, 542059, 544056, 540061, 540062, 540063, 541060,
  542060, 542064, 543060, 544060, 544061, 543067, 540071, 540074, 541072, 541073, 542073,
  543072, 540075, 540078, 540079, 541076, 541079, 542076, 542078, 542079, 543077, 544075,
  544076, 540080, 540081, 541080, 545057, 545058, 545059, 545060, 545061, 545062, 546060,
  546061, 546062, 546063, 546064, 546065, 546066, 546068, 546069, 545071
];
var taoO = function(ma) {
  var x = Math.floor(ma / 1000) * 0.2, y = (ma % 1000) * 0.2;
  return ee.Feature(ee.Geometry.Rectangle([x, y, x + 0.2, y + 0.2], null, false));
};
var datLien = ee.Image(0).byte().paint(tinh, 1);
var oQuanSat = ee.FeatureCollection(oDen.map(taoO));
var vungQuanSat = ee.Image(0).byte().paint(oQuanSat, 1).and(datLien);
Map.addLayer(vungQuanSat.selfMask(), {palette: 'fdae61'}, 'Nơi đã quan sát', false);

// ===== Bước 4
// Lấy 1.000 ô nền trong một vùng
var khung = ee.Geometry.Rectangle([102, 8.3, 109.6, 23.5], null, false);
var layNen = function(vung) {
  return bien.addBands(ee.Image(0).rename('presence')).updateMask(vung).stratifiedSample({
    numPoints: 1000, classBand: 'presence', region: khung,
    projection: luoi, seed: 1, geometries: true
  });
};
var nenCaNuoc = layNen(datLien);
var nenQuanSat = layNen(vungQuanSat);
var tomTat = function(tap) {
  return ee.Dictionary({so_o: tap.size(), do_cao: tap.aggregate_mean('do_cao'),
    nhiet_do: tap.aggregate_mean('bio01'), tan_cay: tap.aggregate_mean('tan_cay')});
};
print('Nền cả nước', tomTat(nenCaNuoc));
print('Nền vùng có người quan sát', tomTat(nenQuanSat));
print('Ô có loài', tomTat(coLoai));

// Hệ số tương quan của từng cặp biến, chỉ in cặp mạnh
var tenBien = ['bio01', 'bio04', 'bio12', 'bio15', 'do_cao', 'go_ghe', 'tan_cay', 'ndvi'];
var cap = [];
tenBien.forEach(function(a, i) {
  tenBien.slice(i + 1).forEach(function(b) {
    var r = nenQuanSat.reduceColumns(ee.Reducer.pearsonsCorrelation(), [a, b])
      .getNumber('correlation');
    cap.push(ee.Feature(null, {cap: a + ' và ' + b, r: r, do_lon: r.abs()}));
  });
});
var capManh = ee.FeatureCollection(cap).filter(ee.Filter.gt('do_lon', 0.7));
print('Cặp biến tương quan mạnh',
  capManh.reduceColumns(ee.Reducer.toList(2), ['cap', 'r']).get('list'));

// ===== Bước 5
var bienDung = ['bio01', 'bio04', 'bio12', 'bio15', 'tan_cay'];
var hoc = function(co, nen) {
  return ee.Classifier.amnhMaxent({seed: 1}).train(co.merge(nen), 'presence', bienDung);
};
// AUC = xác suất một ô có loài được điểm cao hơn một ô nền
var tinhAUC = function(co, nen) {
  var p = ee.Array(co.aggregate_array('probability'));
  var q = ee.Array(nen.aggregate_array('probability'));
  p = p.reshape([-1, 1]).repeat(1, nen.size());
  q = q.reshape([1, -1]).repeat(0, co.size());
  return p.gt(q).add(p.eq(q).multiply(0.5)).reduce(ee.Reducer.mean(), [0, 1]).get([0, 0]);
};
// Học trên phần thoả dkHoc, chấm trên phần thoả dkKiem
var cham = function(co, nen, dkHoc, dkKiem) {
  var m = hoc(co.filter(dkHoc), nen.filter(dkHoc));
  return tinhAUC(co.filter(dkKiem).classify(m), nen.filter(dkKiem).classify(m));
};
var namLan = function(nen) {
  return ee.List([1, 2, 3, 4, 5].map(function(hat) {
    return cham(coLoai.randomColumn('r', hat), nen.randomColumn('r', hat + 10),
      ee.Filter.lt('r', 0.7), ee.Filter.gte('r', 0.7));
  }));
};
var aucCaNuoc = namLan(nenCaNuoc), aucQuanSat = namLan(nenQuanSat);
print('AUC nền cả nước, 5 lần chia', aucCaNuoc, aucCaNuoc.reduce(ee.Reducer.mean()));
print('AUC nền quan sát, 5 lần chia', aucQuanSat, aucQuanSat.reduce(ee.Reducer.mean()));
// Chia theo bàn cờ 1 độ: ô đen học, ô trắng kiểm và ngược lại
var ganBanCo = function(f) {
  var xy = f.geometry().coordinates();
  return f.set('mau', xy.getNumber(0).floor().add(xy.getNumber(1).floor()).mod(2));
};
var coBC = coLoai.map(ganBanCo), nenBC = nenQuanSat.map(ganBanCo);
var den = ee.Filter.eq('mau', 1), trang = ee.Filter.eq('mau', 0);
print('AUC bàn cờ', cham(coBC, nenBC, den, trang), cham(coBC, nenBC, trang, den));

// ===== Bước 6
// Mô hình cuối học từ mọi ô có loài
var moHinh = hoc(coLoai, nenQuanSat);
print('Đóng góp của từng biến (%)', ee.Dictionary(moHinh.explain().get('Contributions')));
var thichNghi = bien.select(bienDung).updateMask(datLien)
  .classify(moHinh).select('probability');
// Thử các ngưỡng 0,05 tới 0,90
var coDiem = coLoai.classify(moHinh), nenDiem = nenQuanSat.classify(moHinh);
var bangNguong = ee.FeatureCollection(ee.List.sequence(1, 18).map(function(k) {
  var t = ee.Number(k).multiply(5).divide(100);
  var nhay = coDiem.filter(ee.Filter.gte('probability', t)).size().divide(coDiem.size());
  var dacHieu = nenDiem.filter(ee.Filter.lt('probability', t)).size().divide(1000);
  return ee.Feature(null, {nguong: t, nhay: nhay, dac_hieu: dacHieu,
    tong: nhay.add(dacHieu)});
}));
var totNhat = bangNguong.sort('tong', false).first();
print('Ngưỡng có tổng lớn nhất', totNhat.toDictionary());
var nguong = totNhat.getNumber('nguong');
var vungTot = thichNghi.gte(nguong).selfMask();
Map.addLayer(thichNghi, {min: 0, max: 1,
  palette: ['f7f7f7', 'fee08b', '66bd63', '00441b']}, 'Mức thích nghi (0 đến 1)');
Map.addLayer(vungTot, {palette: '1a9850'}, 'Vùng thích nghi', false);

// ===== Bước 7
var haMoiDiem = ee.Image.pixelArea().divide(10000).rename('ha');
var theoTinh = haMoiDiem.updateMask(vungTot).reduceRegions({
  collection: tinh, reducer: ee.Reducer.sum().setOutputs(['ha']), scale: 1000
}).sort('ha', false);
var tongHa = theoTinh.aggregate_sum('ha');
print('Tổng diện tích thích nghi (ha)', tongHa);
print('10 tỉnh nhiều nhất (ha)', theoTinh.limit(10)
  .reduceColumns(ee.Reducer.toList(2), ['pro_name', 'ha']).get('list'));
// Đổi ngưỡng thì diện tích đổi bao nhiêu
var baNguong = thichNghi.gte(ee.Image([0.3, 0.5, 0.6])).rename(['t03', 't05', 't06']);
print('Ngưỡng 0,3; 0,5; 0,6 (ha)', baNguong.multiply(haMoiDiem).reduceRegion({
  reducer: ee.Reducer.sum(), geometry: khung, scale: 1000, maxPixels: 1e9
}));

// ===== Bước 8
var baoTon = ee.FeatureCollection('WCMC/WDPA/current/polygons')
  .filter(ee.Filter.eq('ISO3', 'VNM'))
  .filter(ee.Filter.eq('DESIG_TYPE', 'National'))
  .filter(ee.Filter.eq('STATUS', 'Designated'))
  .filter(ee.Filter.neq('REALM', 'Marine'));
var trongKhu = ee.Image(0).byte().paint(baoTon, 1);
var haTrong = haMoiDiem.updateMask(vungTot).updateMask(trongKhu).reduceRegion({
  reducer: ee.Reducer.sum(), geometry: khung, scale: 1000, maxPixels: 1e9
}).getNumber('ha');
print('Số khu bảo tồn trên đất liền và ven biển', baoTon.size());
print('Vùng thích nghi nằm trong khu bảo tồn (ha)', haTrong);
print('Tỷ lệ (%)', haTrong.divide(tongHa).multiply(100));
// Vườn quốc gia có mức thích nghi trung bình cao nhất
var vuon = thichNghi.reduceRegions({
  collection: baoTon.filter(ee.Filter.eq('DESIG', 'Vườn quốc gia')),
  reducer: ee.Reducer.mean().setOutputs(['tb']), scale: 1000
}).filter(ee.Filter.notNull(['tb'])).sort('tb', false);
print('10 vườn quốc gia thích nghi nhất', vuon.limit(10)
  .reduceColumns(ee.Reducer.toList(2), ['NAME', 'tb']).get('list'));
Map.addLayer(baoTon.style({color: '2b5cff', fillColor: '00000000'}), {}, 'Khu bảo tồn');
