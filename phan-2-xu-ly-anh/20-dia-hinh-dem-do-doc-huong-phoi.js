// Địa hình: DEM, độ dốc, hướng phơi
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-20-dia-hinh-dem-do-doc-huong-phoi/

// ===== Bước 1
// 99 xã, phường của tỉnh Lào Cai (sau sắp xếp 2025, gồm cả Yên Bái cũ)
var xa = ee.FeatureCollection(
    'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025')
  .filter(ee.Filter.eq('pro_name', 'Tỉnh Lào Cai'));
var vungTinh = xa.geometry();
// Mô hình số độ cao Copernicus GLO-30: một BỘ ảnh, mỗi ảnh là một mảnh 1 x 1 độ
var boDem = ee.ImageCollection('COPERNICUS/DEM/GLO30_2024_1')
  .filter(ee.Filter.bounds(vungTinh)).select('DEM');
print('Số mảnh DEM', boDem.size());
// Ghép mảnh, rồi trả lại hệ tọa độ và cỡ ô 30 m của mảnh gốc
var demGhep = boDem.mosaic();
var dem = demGhep.setDefaultProjection(boDem.first().projection());
print('Cỡ ô (m) sau mosaic()', demGhep.projection().nominalScale());
print('Cỡ ô (m) sau setDefaultProjection()', dem.projection().nominalScale());
print('Độ cao thấp nhất, cao nhất (m)', dem.reduceRegion({
  reducer: ee.Reducer.minMax(), geometry: vungTinh, scale: 30, maxPixels: 1e9
}));
var mauCao = ['#1a7f4b', '#a6d96a', '#ffffbf', '#d8a35d', '#8c510a', '#f5f5f5'];
Map.centerObject(vungTinh, 9);
Map.addLayer(dem.clip(vungTinh), {min: 50, max: 2800, palette: mauCao}, 'Độ cao');

// ===== Bước 2
// Bóng địa hình: mặt trời ở hướng tây bắc (315 độ), cao 45 độ
var bongNui = ee.Terrain.hillshade(dem, 315, 45);
Map.addLayer(bongNui.clip(vungTinh), {min: 80, max: 255}, 'Bóng địa hình', false);
// Đường bình độ cách nhau 100 m, chỉ vẽ trong phường Sa Pa cho nhẹ
var saPa = xa.filter(ee.Filter.eq('com_name', 'Phường Sa Pa')).geometry();
var bac100 = dem.divide(100).floor();
var binhDo = bac100.focalMax(1).neq(bac100).selfMask().clip(saPa);
Map.addLayer(binhDo, {palette: ['#7f3b08']}, 'Đường bình độ 100 m (Sa Pa)', false);

// ===== Bước 3
// Độ dốc (độ) và hướng phơi (độ, 0 = bắc, 90 = đông, 180 = nam, 270 = tây)
var doDoc = ee.Terrain.slope(dem);
var huongPhoi = ee.Terrain.aspect(dem);
Map.addLayer(doDoc.clip(vungTinh),
    {min: 0, max: 45, palette: ['#ffffff', '#fee08b', '#f46d43', '#a50026']}, 'Độ dốc');
Map.addLayer(huongPhoi.clip(vungTinh), {min: 0, max: 360,
  palette: ['#4575b4', '#fee090', '#d73027', '#9970ab', '#4575b4']}, 'Hướng phơi', false);
// So độ dốc trung bình của phường Sa Pa khi làm đúng và khi làm sai
var docTrungBinh = function(anh, tiLe) {
  return anh.reduceRegion({
    reducer: ee.Reducer.mean(), geometry: saPa, scale: tiLe
  }).get('slope');
};
print('Sa Pa: quên setDefaultProjection()', docTrungBinh(ee.Terrain.slope(demGhep), 30));
print('Sa Pa: làm đúng, scale 30', docTrungBinh(doDoc, 30));
print('Sa Pa: scale 90', docTrungBinh(doDoc, 90));
print('Sa Pa: scale 300', docTrungBinh(doDoc, 300));

// ===== Bước 4
// Chia 5 cấp: 1 = dưới 8, 2 = 8-15, 3 = 15-25, 4 = 25-35, 5 = từ 35 độ
var capDoc = ee.Image(1).add(doDoc.gte(8)).add(doDoc.gte(15))
  .add(doDoc.gte(25)).add(doDoc.gte(35)).rename('cap');
var mauCap = ['#1a9850', '#a6d96a', '#ffffbf', '#f46d43', '#a50026'];
Map.addLayer(capDoc.clip(vungTinh), {min: 1, max: 5, palette: mauCap}, 'Cấp độ dốc');
// Diện tích từng cấp: cộng diện tích điểm ảnh (ha) theo nhóm cấp
var dienTichNhom = function(anhNhom) {
  var kq = ee.Image.pixelArea().divide(10000).addBands(anhNhom).reduceRegion({
    reducer: ee.Reducer.sum().group({groupField: 1, groupName: 'nhom'}),
    geometry: vungTinh, scale: 30, maxPixels: 1e9
  });
  return kq.get('groups');
};
print('Diện tích từng cấp độ dốc (ha)', dienTichNhom(capDoc));

// ===== Bài tập 1
// 8 hướng: 0 = bắc, 1 = đông bắc, 2 = đông ... 7 = tây bắc; chỉ xét đất dốc từ 5 độ
var huong8 = huongPhoi.add(22.5).divide(45).floor().mod(8).toInt()
  .updateMask(doDoc.gte(5));
print('Diện tích từng hướng phơi (ha)', dienTichNhom(huong8));
// Sườn nắng: nam (4), tây nam (5), tây (6)
var suonNang = huong8.gte(4).and(huong8.lte(6));
print('Sườn khác (0) và sườn nắng (1), ha', dienTichNhom(suonNang));
Map.addLayer(suonNang.selfMask().clip(vungTinh),
    {palette: ['#e6550d']}, 'Sườn nắng', false);

// ===== Áp dụng
// Ảnh 2 kênh: diện tích dốc từ 25 độ và tổng diện tích (ha); cộng theo từng xã
var haDiem = ee.Image.pixelArea().divide(10000);
var anhCong = haDiem.multiply(doDoc.gte(25)).rename('ha_doc')
  .addBands(haDiem.rename('ha_tong'));
var xaDoc = anhCong.reduceRegions({
  collection: xa, reducer: ee.Reducer.sum(), scale: 30
}).map(function(x) {
  return x.set('ty_le',
      x.getNumber('ha_doc').divide(x.getNumber('ha_tong')).multiply(100));
});
print('Cả tỉnh: ha dốc từ 25 độ', xaDoc.aggregate_sum('ha_doc'));
print('Số xã có trên 60 % diện tích dốc từ 25 độ',
    xaDoc.filter(ee.Filter.gt('ty_le', 60)).size());
var lay3Cot = function(bang) {
  return bang.reduceColumns(ee.Reducer.toList(3),
      ['com_name', 'ha_doc', 'ty_le']).get('list');
};
print('10 xã nhiều đất dốc nhất (xã, ha, %)',
    lay3Cot(xaDoc.sort('ha_doc', false).limit(10)));
print('10 xã có tỷ lệ cao nhất', lay3Cot(xaDoc.sort('ty_le', false).limit(10)));
// Tô màu xã theo tỷ lệ, thêm viền xã
var banDoXa = ee.Image().float().paint(xaDoc, 'ty_le');
var mauTyLe = ['#ffffcc', '#fed976', '#fd8d3c', '#e31a1c', '#800026'];
Map.addLayer(banDoXa, {min: 0, max: 80, palette: mauTyLe}, 'Tỷ lệ đất dốc từ 25 độ (%)');
Map.addLayer(xa.style({color: '555555', fillColor: '00000000', width: 1}), {}, 'Ranh xã');

// ===== Bài tập 2
// 5 đai cao: 1 = dưới 300 m, 2 = 300-700, 3 = 700-1000, 4 = 1000-1700, 5 = từ 1700 m
var daiCao = ee.Image(1).add(dem.gte(300)).add(dem.gte(700))
  .add(dem.gte(1000)).add(dem.gte(1700)).rename('dai');
print('Diện tích từng đai cao (ha)', dienTichNhom(daiCao));
// Phần đất dốc từ 25 độ nằm trong từng đai
print('Đất dốc từ 25 độ theo đai cao (ha)',
    dienTichNhom(daiCao.updateMask(doDoc.gte(25))));
Map.addLayer(daiCao.clip(vungTinh), {min: 1, max: 5, palette: mauCao.slice(0, 5)},
    'Đai cao', false);

// ===== Bài tập 3
// SRTM và NASADEM là ảnh đơn (ee.Image): không cần mosaic() và setDefaultProjection()
var cacDem = ee.Image.cat([
  dem.rename('copernicus'),
  ee.Image('USGS/SRTMGL1_003').rename('srtm'),
  ee.Image('NASA/NASADEM_HGT/001').select('elevation').rename('nasadem')
]);
print('Độ cao trung bình (m)', cacDem.reduceRegion({
  reducer: ee.Reducer.mean(), geometry: vungTinh, scale: 30, maxPixels: 1e9
}));
var haDoc25 = function(ten) {
  return haDiem.updateMask(ee.Terrain.slope(cacDem.select(ten)).gte(25)).reduceRegion({
    reducer: ee.Reducer.sum(), geometry: vungTinh, scale: 30, maxPixels: 1e9
  }).get('area');
};
print('Đất dốc từ 25 độ, Copernicus (ha)', haDoc25('copernicus'));
print('Đất dốc từ 25 độ, SRTM (ha)', haDoc25('srtm'));
print('Đất dốc từ 25 độ, NASADEM (ha)', haDoc25('nasadem'));
