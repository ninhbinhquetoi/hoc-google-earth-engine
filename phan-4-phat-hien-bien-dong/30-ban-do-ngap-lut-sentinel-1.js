// Bản đồ ngập lụt bằng Sentinel-1
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-30-ban-do-ngap-lut-sentinel-1/

// ===== Bước 1
// Tỉnh Bắc Ninh (gồm cả Bắc Giang cũ) và các ảnh radar Sentinel-1 quanh ngày bão
var thuMuc = 'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/';
var xaBacNinh = ee.FeatureCollection(thuMuc + 'vn_3321_xa_2025')
  .filter(ee.Filter.eq('pro_name', 'Tỉnh Bắc Ninh'));
var vungTinh = ee.FeatureCollection(thuMuc + 'vn_34_tinh_2025')
  .filter(ee.Filter.eq('pro_name', 'Tỉnh Bắc Ninh')).geometry();
var radar = ee.ImageCollection('COPERNICUS/S1_GRD')
  .filter(ee.Filter.eq('instrumentMode', 'IW'))
  .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VH'))
  .filter(ee.Filter.bounds(vungTinh));

// Mỗi dòng: giờ Việt Nam, chiều bay, số quỹ đạo, phần trăm tỉnh nằm trong ảnh
var dienTichTinh = vungTinh.area(100);
var lietKe = radar.filter(ee.Filter.date('2024-08-28', '2024-09-20')).map(function(anh) {
  var gio = ee.Date(anh.get('system:time_start'))
    .format('dd/MM HH:mm', 'Asia/Ho_Chi_Minh');
  var phu = anh.geometry().intersection(vungTinh, 100).area(100)
    .divide(dienTichTinh).multiply(100).format('%.0f');
  return anh.set('mo_ta', ee.List([gio, anh.get('orbitProperties_pass'),
    ee.Number(anh.get('relativeOrbitNumber_start')).format('%d'), phu]).join(' | '));
});
print('Giờ chụp | chiều bay | quỹ đạo | % tỉnh', lietKe.aggregate_array('mo_ta'));

// ===== Bước 2
// Chỉ lấy quỹ đạo 91: trước bão 3 ảnh (8/8, 20/8, 01/9), sau bão 1 ảnh sáng 13/9/2024
var quyDao91 = radar.filter(ee.Filter.eq('relativeOrbitNumber_start', 91))
  .select(['VV', 'VH']);
var boTruoc = quyDao91.filter(ee.Filter.date('2024-08-01', '2024-09-05'));
var boSau = quyDao91.filter(ee.Filter.date('2024-09-12', '2024-09-14'));
print('Số ảnh trước, sau', boTruoc.size(), boSau.size());

// Lọc nhiễu đốm: mỗi điểm ảnh nhận trung vị của vùng tròn bán kính 50 m quanh nó
var locDom = function(anh) {
  return anh.focalMedian(50, 'circle', 'meters');
};
var truoc = locDom(boTruoc.median());
var sau = locDom(boSau.mosaic());

var kieuVH = {bands: ['VH'], min: -26, max: -12};
Map.setCenter(106.34, 21.22, 12);
Map.addLayer(boSau.mosaic().clip(vungTinh), kieuVH, 'VH 13/9 chưa lọc đốm', false);
Map.addLayer(truoc.clip(vungTinh), kieuVH, 'VH trước bão');
Map.addLayer(sau.clip(vungTinh), kieuVH, 'VH sau bão (13/9)');

// ===== Bước 3
// Đơn vị là dB (thang log), nên lấy hiệu chính là so tỷ số: -3 dB = còn một nửa
var chenh = sau.subtract(truoc);
var NGUONG_GIAM = -3;    // phải giảm hơn 3 dB so với trước bão
var NGUONG_NUOC = -20;   // và sau bão phải tối như mặt nước, dưới -20 dB
var ngapTho = chenh.select('VH').lt(NGUONG_GIAM)
  .and(sau.select('VH').lt(NGUONG_NUOC)).rename('ngap');

// Mặt nước quanh năm và đất trồng trọt có VH bao nhiêu? Căn cứ để chọn -20 dB
var jrc = ee.Image('JRC/GSW1_4/GlobalSurfaceWater').select('seasonality').unmask(0);
var trongTrot = ee.ImageCollection('ESA/WorldCover/v200').first().eq(40);
var xemVH = function(anh, matNa) {
  return anh.select('VH').updateMask(matNa).reduceRegion({
    reducer: ee.Reducer.percentile([5, 50, 95]),
    geometry: vungTinh, scale: 60, maxPixels: 1e9
  });
};
print('VH mặt nước quanh năm, trước bão', xemVH(truoc, jrc.eq(12)));
print('VH đất trồng trọt, trước bão', xemVH(truoc, trongTrot));
print('VH đất trồng trọt, sau bão', xemVH(sau, trongTrot));
Map.addLayer(chenh.select('VH').clip(vungTinh),
  {min: -10, max: 10, palette: ['#08519c', '#f7f7f7', '#a6611a']},
  'VH sau trừ trước', false);

// ===== Bước 4
// Ba mặt nạ: bỏ nước thường xuyên, bỏ sườn dốc, bỏ mảng nhỏ
var nuocThuongXuyen = jrc.gte(10);
var dem = ee.ImageCollection('COPERNICUS/DEM/GLO30').select('DEM')
  .filter(ee.Filter.bounds(vungTinh)).mosaic()
  .setDefaultProjection('EPSG:4326', null, 30);
var doDoc = ee.Terrain.slope(dem);
var lamSach = function(anhNgap) {
  var conLai = anhNgap.updateMask(nuocThuongXuyen.not())
    .updateMask(doDoc.lt(5)).selfMask();
  // Ở scale 20 m: 13 điểm ảnh dính nhau = 13 x 400 m2 = 0,52 ha
  return conLai.updateMask(conLai.connectedPixelCount(25, true).gte(13));
};
var ngap = lamSach(ngapTho);

// Tổng diện tích một ảnh 0/1, đơn vị ha
var tinhHa = function(anh) {
  return anh.multiply(ee.Image.pixelArea()).divide(10000).rename('ha').reduceRegion({
    reducer: ee.Reducer.sum(), geometry: vungTinh, scale: 20, maxPixels: 1e9, tileScale: 2
  }).getNumber('ha').round();
};
print('1. Chỉ dùng hai ngưỡng (ha)', tinhHa(ngapTho));
print('2. Bỏ nước thường xuyên (ha)', tinhHa(ngapTho.updateMask(nuocThuongXuyen.not())));
print('3. Bỏ thêm sườn dốc từ 5 độ (ha)', tinhHa(
  ngapTho.updateMask(nuocThuongXuyen.not()).updateMask(doDoc.lt(5))));
print('4. Bỏ thêm mảng dưới 0,5 ha (ha)', tinhHa(ngap));
Map.addLayer(nuocThuongXuyen.selfMask().clip(vungTinh), {palette: ['#253494']},
  'Nước thường xuyên');
Map.addLayer(ngap.clip(vungTinh), {palette: ['#00c5ff']}, 'Vùng ngập 13/9/2024');
Map.addLayer(xaBacNinh.style({color: 'ffcc00', width: 1, fillColor: '00000000'}),
  {}, 'Ranh xã');

// ===== Bước 5
// Diện tích ngập từng xã: ảnh có giá trị là ha của mỗi điểm ảnh, cộng lại trong ranh xã
var xaNgap = ngap.multiply(ee.Image.pixelArea()).divide(10000).reduceRegions({
  collection: xaBacNinh, reducer: ee.Reducer.sum().setOutputs(['ha_ngap']),
  scale: 20, tileScale: 4
}).map(function(xa) {
  var ha = ee.Number(xa.get('ha_ngap'));
  return xa.set('pt_ngap', ha.divide(xa.geometry().area(10).divide(10000)).multiply(100));
});
print('10 xã ngập nhiều nhất [tên, ha, % diện tích xã]',
  xaNgap.sort('ha_ngap', false).limit(10)
    .reduceColumns(ee.Reducer.toList(3), ['com_name', 'ha_ngap', 'pt_ngap']).get('list'));
print('Số xã ngập trên 100 ha', xaNgap.filter(ee.Filter.gt('ha_ngap', 100)).size());
Export.table.toDrive({
  collection: xaNgap.sort('ha_ngap', false), description: 'ngap_yagi_bac_ninh_theo_xa',
  folder: 'GEE', fileFormat: 'CSV',
  selectors: ['com_name', 'tinh_cu', 'ha_ngap', 'pt_ngap']
});

// ===== Bài tập 1
// Đối chứng: ảnh sáng 01/9 so với các ảnh trước đó, lúc chưa có bão
var truocDoiChung = locDom(
  quyDao91.filter(ee.Filter.date('2024-07-20', '2024-08-25')).median());
var ngay1 = locDom(
  quyDao91.filter(ee.Filter.date('2024-08-31', '2024-09-02')).mosaic());
// Hàm vẽ vùng ngập với ngưỡng giảm và kênh tùy chọn
var veNgap = function(anhTruoc, anhSau, kenh, giam, toi) {
  return lamSach(anhSau.select(kenh).subtract(anhTruoc.select(kenh)).lt(giam)
    .and(anhSau.select(kenh).lt(toi)));
};
[-2, -3, -4, -5].forEach(function(giam) {
  print('Ngưỡng ' + giam + ' dB: sau bão, đối chứng (ha)',
    tinhHa(veNgap(truoc, sau, 'VH', giam, -20)),
    tinhHa(veNgap(truocDoiChung, ngay1, 'VH', giam, -20)));
});

// ===== Áp dụng
// Đất trồng trọt bị ngập theo WorldCover 2021 (lớp 40) và Dynamic World (lớp 4)
var dynamicWorld = ee.ImageCollection('GOOGLE/DYNAMICWORLD/V1')
  .filter(ee.Filter.bounds(vungTinh))
  .filter(ee.Filter.date('2024-01-01', '2024-09-01')).select('label').mode();
print('Ngập trên đất trồng trọt, WorldCover (ha)', tinhHa(ngap.updateMask(trongTrot)));
print('Ngập trên đất trồng trọt, Dynamic World (ha)',
  tinhHa(ngap.updateMask(dynamicWorld.eq(4))));

var ngapTrongTrot = ngap.updateMask(trongTrot);
var haTrongTrot = ngapTrongTrot.multiply(ee.Image.pixelArea()).divide(10000);
var xaTrongTrot = haTrongTrot.reduceRegions({
  collection: xaBacNinh, reducer: ee.Reducer.sum().setOutputs(['ha_tt']),
  scale: 20, tileScale: 4
});
print('5 xã ngập đất trồng trọt nhiều nhất [tên, ha]', xaTrongTrot.sort('ha_tt', false)
  .limit(5).reduceColumns(ee.Reducer.toList(2), ['com_name', 'ha_tt']).get('list'));
Map.addLayer(ngapTrongTrot.clip(vungTinh), {palette: ['#ff8c00']},
  'Đất trồng trọt bị ngập');

// ===== Bài tập 2
// VV và VH, chỉ dùng ngưỡng giảm 3 dB (đặt ngưỡng tối 99 để coi như bỏ)
['VH', 'VV'].forEach(function(kenh) {
  print(kenh + ': sau bão, đối chứng (ha)',
    tinhHa(veNgap(truoc, sau, kenh, -3, 99)),
    tinhHa(veNgap(truocDoiChung, ngay1, kenh, -3, 99)));
});
// VV có thêm ngưỡng tối riêng: mặt nước ở kênh VV sáng hơn VH, dùng -15 dB
print('VV giảm 3 dB và dưới -15 dB: sau bão, đối chứng (ha)',
  tinhHa(veNgap(truoc, sau, 'VV', -3, -15)),
  tinhHa(veNgap(truocDoiChung, ngay1, 'VV', -3, -15)));

// ===== Bài tập 3
// Lũ tháng 10/2020 ở tỉnh Quảng Trị (gồm Quảng Bình cũ): quỹ đạo 128, ảnh chiều 18/10
var vungQT = ee.FeatureCollection(thuMuc + 'vn_34_tinh_2025')
  .filter(ee.Filter.eq('pro_name', 'Tỉnh Quảng Trị')).geometry();
var radarQT = ee.ImageCollection('COPERNICUS/S1_GRD')
  .filter(ee.Filter.eq('instrumentMode', 'IW'))
  .filter(ee.Filter.eq('relativeOrbitNumber_start', 128))
  .filter(ee.Filter.bounds(vungQT)).select(['VV', 'VH']);
var truocQT = locDom(radarQT.filter(ee.Filter.date('2020-08-15', '2020-09-30')).median());
var sauQT = locDom(radarQT.filter(ee.Filter.date('2020-10-18', '2020-10-19')).mosaic());
dem = ee.ImageCollection('COPERNICUS/DEM/GLO30').select('DEM')
  .filter(ee.Filter.bounds(vungQT)).mosaic()
  .setDefaultProjection('EPSG:4326', null, 30);
doDoc = ee.Terrain.slope(dem);   // độ dốc của vùng mới, hàm lamSach() dùng lại
var ngapQT = veNgap(truocQT, sauQT, 'VH', -3, -20);
var xaQT = ngapQT.multiply(ee.Image.pixelArea()).divide(10000).reduceRegions({
  collection: ee.FeatureCollection(thuMuc + 'vn_3321_xa_2025')
    .filter(ee.Filter.eq('pro_name', 'Tỉnh Quảng Trị')),
  reducer: ee.Reducer.sum().setOutputs(['ha']), scale: 30, tileScale: 4
});
print('Quảng Trị 18/10/2020: vùng ngập cả tỉnh (ha)', xaQT.aggregate_sum('ha'));
print('5 xã ngập nhiều nhất [tên, ha]', xaQT.sort('ha', false).limit(5)
  .reduceColumns(ee.Reducer.toList(2), ['com_name', 'ha']).get('list'));
Map.addLayer(ngapQT.clip(vungQT), {palette: ['#00c5ff']},
  'Quảng Trị: ngập 18/10/2020', false);
