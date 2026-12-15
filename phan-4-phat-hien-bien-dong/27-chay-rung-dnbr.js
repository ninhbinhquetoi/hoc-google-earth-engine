// Phát hiện biến động bằng chỉ số: cháy rừng dNBR
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-27-chay-rung-dnbr/

// ===== Bước 1
// Đuôi núi Hồng Lĩnh, xã Nghi Xuân, Hà Tĩnh. Cháy chiều 28/6/2019
var vung = ee.Geometry.Rectangle([105.703, 18.620, 105.724, 18.639]);
var csPlus = ee.ImageCollection('GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED');

// Lấy ảnh Sentinel-2 của đúng một ngày, che mây bằng Cloud Score+ như Bài 15
var layAnh = function(khuVuc, ngay) {
  return ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
    .filter(ee.Filter.bounds(khuVuc))
    .filter(ee.Filter.date(ngay, ee.Date(ngay).advance(1, 'day')))
    .linkCollection(csPlus, ['cs'])
    .map(function(anh) { return anh.updateMask(anh.select('cs').gte(0.6)); })
    .mosaic();
};
var truoc = layAnh(vung, '2019-06-28');  // chụp 10 giờ sáng, lửa bùng lên buổi chiều
var sau = layAnh(vung, '2019-08-07');    // ảnh trong đầu tiên sau cháy
print('% vùng còn thấy được sau khi che mây', sau.select('B12').mask().reduceRegion({
  reducer: ee.Reducer.mean(), geometry: vung, scale: 20
}).getNumber('B12').multiply(100));

// Tổ hợp B12, B8A, B4: rừng xanh lá, vết cháy nâu đỏ
var mauSwir = {bands: ['B12', 'B8A', 'B4'], min: 0, max: 4500};
Map.centerObject(vung, 14);
Map.addLayer(truoc, mauSwir, 'Trước cháy 28/6/2019');
Map.addLayer(sau, mauSwir, 'Sau cháy 07/8/2019');

// ===== Bước 2
// NBR = (B8A - B12) / (B8A + B12); dNBR = NBR trước - NBR sau
var tinhNBR = function(anh) {
  return anh.normalizedDifference(['B8A', 'B12']).rename('nbr');
};
var nbrTruoc = tinhNBR(truoc);
var nbrSau = tinhNBR(sau);
var dnbr = nbrTruoc.subtract(nbrSau).rename('dnbr');

// Đọc thử một điểm trong vết cháy và một điểm rừng không cháy ở sườn phía tây nam
var diem = ee.FeatureCollection([
  ee.Feature(ee.Geometry.Point([105.7145, 18.6298]), {ten: 'Trong vết cháy'}),
  ee.Feature(ee.Geometry.Point([105.7075, 18.6265]), {ten: 'Rừng không cháy'})
]);
var bangDiem = nbrTruoc.rename('nbr_truoc')
  .addBands(nbrSau.rename('nbr_sau')).addBands(dnbr)
  .sampleRegions({collection: diem, scale: 20});
print('NBR và dNBR tại hai điểm', bangDiem);
var mauDnbr = {min: -0.2, max: 0.8,
  palette: ['#1a9850', '#ffffff', '#ffff33', '#fdae61', '#f46d43', '#a50ad8']};
Map.addLayer(dnbr, mauDnbr, 'dNBR');
Map.addLayer(diem, {color: '0000ff'}, 'Hai điểm đọc thử', false);

// ===== Bước 3
// Bỏ mặt nước (MNDWI dương ở một trong hai ảnh) và bỏ đốm nhỏ hơn 0,5 ha
var locVetChay = function(dnbrGoc, anhTruoc, anhSau) {
  var nuoc = anhTruoc.normalizedDifference(['B3', 'B11']).gt(0)
    .or(anhSau.normalizedDifference(['B3', 'B11']).gt(0));
  var nghiChay = dnbrGoc.gte(0.1).updateMask(nuoc.not()).selfMask();
  var duLon = nghiChay.connectedPixelCount(100, true)
    .reproject({crs: 'EPSG:32648', scale: 20}).gte(13);  // 13 ô 20 m = 0,52 ha
  return dnbrGoc.updateMask(duLon);
};
var dnbrSach = locVetChay(dnbr, truoc, sau);

// Phân cấp theo ngưỡng USGS: 1 nhẹ, 2 trung bình - thấp, 3 trung bình - cao, 4 nặng
var phanCap = function(dnbrDaLoc) {
  return ee.Image(1)
    .where(dnbrDaLoc.gte(0.27), 2)
    .where(dnbrDaLoc.gte(0.44), 3)
    .where(dnbrDaLoc.gte(0.66), 4)
    .updateMask(dnbrDaLoc.mask()).rename('cap').toInt();
};
var capChay = phanCap(dnbrSach).clip(vung);
var mauCap = {min: 1, max: 4, palette: ['#ffff33', '#fdae61', '#f46d43', '#a50ad8']};
Map.addLayer(capChay, mauCap, 'Cấp cháy');

// ===== Bước 4
// Diện tích (ha) từng cấp: cộng diện tích ô ảnh, nhóm theo cấp cháy
var dienTichTheoCap = function(anhCap, khuVuc) {
  var nhom = ee.Image.pixelArea().divide(10000).addBands(anhCap).reduceRegion({
    reducer: ee.Reducer.sum().group({groupField: 1, groupName: 'cap'}),
    geometry: khuVuc, scale: 20, crs: 'EPSG:32648', maxPixels: 1e9
  });
  return ee.List(nhom.get('groups')).map(function(x) {
    return ee.List([ee.Dictionary(x).get('cap'), ee.Dictionary(x).get('sum')]);
  });
};
// Tổng diện tích từ một cấp trở lên
var tongTuCap = function(bang, capNhoNhat) {
  return ee.List(bang).map(function(d) {
    var dong = ee.List(d);
    return ee.Number(dong.get(1)).multiply(ee.Number(dong.get(0)).gte(capNhoNhat));
  }).reduce(ee.Reducer.sum());
};
var bangHaTinh = dienTichTheoCap(capChay, vung);
print('[cấp, diện tích ha]', bangHaTinh);
print('Tổng cấp 1 đến 4 (dNBR từ 0,10)', tongTuCap(bangHaTinh, 1));
print('Tổng cấp 2 đến 4 (dNBR từ 0,27)', tongTuCap(bangHaTinh, 2));

// ===== Bước 5
// Điểm nóng FIRMS (vệ tinh MODIS, ô 1 km): đếm số ô báo cháy mỗi ngày quanh vùng
var diemNong = function(khuVuc, tuNgay, denNgay) {
  var theoNgay = ee.ImageCollection('FIRMS').filter(ee.Filter.date(tuNgay, denNgay))
    .map(function(anh) {
      var so = anh.select('T21').reduceRegion({
        reducer: ee.Reducer.count(), geometry: khuVuc, scale: 1000
      }).get('T21');
      return anh.set('ngay', anh.date().format('dd/MM/YYYY'), 'so_o', so);
    });
  return theoNgay.filter(ee.Filter.gt('so_o', 0));
};
var quanhNui = vung.buffer(2000).bounds();
var nong2019 = diemNong(quanhNui, '2019-06-20', '2019-07-31');
print('Điểm nóng quanh núi: ngày', nong2019.aggregate_array('ngay'));
print('Số ô 1 km báo cháy', nong2019.aggregate_array('so_o'));
Map.addLayer(nong2019.select('T21').max(),
  {min: 300, max: 400, palette: ['red', 'yellow'], opacity: 0.5},
  'Điểm nóng FIRMS', false);

// ===== Áp dụng
// Vụ cháy Vườn quốc gia Hoàng Liên, xã Tả Van (Sa Pa, Lào Cai), 19 đến 22/02/2024
var vungSaPa = ee.Geometry.Rectangle([103.855, 22.225, 103.905, 22.260]);
var truocSP = layAnh(vungSaPa, '2024-02-05');
['2024-02-20', '2024-03-06'].forEach(function(ngay) {
  var sauSP = layAnh(vungSaPa, ngay);
  var dSP = locVetChay(tinhNBR(truocSP).subtract(tinhNBR(sauSP)), truocSP, sauSP);
  var capSP = phanCap(dSP).clip(vungSaPa);
  var bang = dienTichTheoCap(capSP, vungSaPa);
  print('Sa Pa, ảnh sau ' + ngay + ' [cấp, ha]', bang);
  print('Sa Pa, ảnh sau ' + ngay + ': tổng cấp 2 đến 4 (ha)', tongTuCap(bang, 2));
  Map.addLayer(sauSP, mauSwir, 'Sa Pa ' + ngay, false);
  Map.addLayer(capSP, mauCap, 'Sa Pa: cấp cháy ' + ngay, false);
});
var nongSaPa = diemNong(vungSaPa.buffer(2000).bounds(), '2024-02-06', '2024-03-07');
print('Sa Pa: ngày có điểm nóng', nongSaPa.aggregate_array('ngay'));
print('Sa Pa: số ô 1 km báo cháy', nongSaPa.aggregate_array('so_o'));
// Bỏ // ở dòng dưới để bản đồ nhảy tới Sa Pa
// Map.centerObject(vungSaPa, 14);

// ===== Bài tập 2
// NDVI mùa hè từng năm: vết cháy (dNBR từ 0,27) so với rừng không cháy cùng quả núi
var vetChay = dnbrSach.gte(0.27).unmask(0).eq(1);
var rungConLai = nbrTruoc.gt(0.5).and(dnbr.lt(0.1));
var ndviNam = function(nhan, tuNgay, denNgay) {
  var ndvi = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
    .filter(ee.Filter.bounds(vung)).filter(ee.Filter.date(tuNgay, denNgay))
    .linkCollection(csPlus, ['cs'])
    .map(function(anh) {
      return anh.updateMask(anh.select('cs').gte(0.6)).normalizedDifference(['B8', 'B4']);
    }).median();
  var tb = ndvi.updateMask(vetChay).rename('vet_chay')
    .addBands(ndvi.updateMask(rungConLai).rename('khong_chay'))
    .reduceRegion({reducer: ee.Reducer.mean(), geometry: vung, scale: 20});
  return ee.Feature(null, tb).set('moc', nhan);
};
var dayNdvi = [ndviNam('2019 trước', '2019-05-01', '2019-06-29'),
  ndviNam('2019 sau', '2019-07-01', '2019-10-01')];
for (var nam = 2020; nam <= 2026; nam++) {
  dayNdvi.push(ndviNam('' + nam, nam + '-05-01', nam + '-10-01'));
}
print(ui.Chart.feature.byFeature(ee.FeatureCollection(dayNdvi), 'moc',
  ['vet_chay', 'khong_chay']).setOptions({title: 'NDVI mùa hè sau vụ cháy 28/6/2019'}));

// ===== Bài tập 3
// RBR: chia dNBR cho NBR trước cháy (cộng 1,001 để mẫu số không bằng 0)
var rbr = dnbr.divide(nbrTruoc.add(1.001)).rename('rbr');
var soSanh = nbrTruoc.rename('nbr_truoc')
  .addBands(dnbr).addBands(rbr).updateMask(vetChay);
var trungBinhTheo = function(dieuKien) {
  return soSanh.updateMask(dieuKien).reduceRegion({
    reducer: ee.Reducer.mean(), geometry: vung, scale: 20});
};
print('Nơi trước cháy cây dày (NBR từ 0,6)', trungBinhTheo(nbrTruoc.gte(0.6)));
print('Nơi trước cháy cây thưa (NBR dưới 0,5)', trungBinhTheo(nbrTruoc.lt(0.5)));
print('Tương quan dNBR và RBR', soSanh.select(['dnbr', 'rbr']).reduceRegion({
  reducer: ee.Reducer.pearsonsCorrelation(), geometry: vung, scale: 20
}).get('correlation'));
Map.addLayer(rbr, {min: -0.1, max: 0.5, palette: mauDnbr.palette}, 'RBR', false);
