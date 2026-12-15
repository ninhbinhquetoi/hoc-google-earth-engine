// Biểu đồ chuỗi thời gian (Time-Series Charts)
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-17-bieu-do-chuoi-thoi-gian-time-series-charts/

// ===== Bước 1
// Một lô rừng trồng ở xã Cồn Tiên, tỉnh Quảng Trị (vẽ trên ảnh Sentinel-2)
var loRung = ee.Geometry.Polygon([[
  [106.8589, 16.8591], [106.8598, 16.8598], [106.8627, 16.8605], [106.8646, 16.8602],
  [106.8640, 16.8590], [106.8629, 16.8587], [106.8609, 16.8585]]]);
Map.centerObject(loRung, 15);
Map.addLayer(loRung, {color: 'red'}, 'Lô rừng trồng');
print('Diện tích lô (ha)', loRung.area(1).divide(10000));

// Hàm tạo bộ ảnh NDVI đã che mây bằng Cloud Score+ cho một vùng bất kỳ
var csPlus = ee.ImageCollection('GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED');
var taoBoNDVI = function(vung) {
  return ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
    .filter(ee.Filter.bounds(vung))
    .filter(ee.Filter.date('2019-01-01', '2026-01-01'))
    .linkCollection(csPlus, ['cs'])
    .map(function(anh) {
      var ndvi = anh.normalizedDifference(['B8', 'B4']).rename('ndvi');
      return ndvi.updateMask(anh.select('cs').gte(0.6))
        .copyProperties(anh, ['system:time_start']);
    });
};
var boNDVI = taoBoNDVI(loRung);
print('Số ảnh 2019-2025', boNDVI.size());

// Biểu đồ: mỗi ảnh một điểm, giá trị là NDVI trung bình trong lô
var bieuDo = ui.Chart.image.series({
  imageCollection: boNDVI, region: loRung, reducer: ee.Reducer.mean(), scale: 10
});
print(bieuDo);

// ===== Bước 2
// Trang trí: tiêu đề, trục, màu, nối qua những ngày bị mây che
var bieuDoDep = ui.Chart.image.series({
  imageCollection: boNDVI, region: loRung, reducer: ee.Reducer.mean(), scale: 10
}).setOptions({
  title: 'NDVI lô rừng trồng xã Cồn Tiên, 2019-2025',
  vAxis: {title: 'NDVI', viewWindow: {min: 0, max: 1}},
  hAxis: {title: 'Ngày chụp', format: 'MM/yyyy', gridlines: {count: 7}},
  colors: ['#1a9641'],
  lineWidth: 1,
  pointSize: 3,
  interpolateNulls: true,
  legend: {position: 'none'}
});
print(bieuDoDep);

// ===== Bước 3
// Gộp các ảnh cùng tháng thành một ảnh trung bình: 7 năm x 12 tháng = 84 ảnh
var theoThang = function(boAnh) {
  var dsThang = ee.List.sequence(0, 83).map(function(k) {
    var dauThang = ee.Date('2019-01-01').advance(k, 'month');
    var anhThang = boAnh.filter(ee.Filter.date(dauThang, dauThang.advance(1, 'month')));
    return anhThang.mean().set({
      'system:time_start': dauThang.millis(),
      'so_anh': anhThang.size()
    });
  });
  // Bỏ tháng không có ảnh nào
  return ee.ImageCollection.fromImages(dsThang).filter(ee.Filter.gt('so_anh', 0));
};
var ndviThang = theoThang(boNDVI);
print('Số tháng có ảnh', ndviThang.size());
var bieuDoThang = ui.Chart.image.series({
  imageCollection: ndviThang, region: loRung, reducer: ee.Reducer.mean(), scale: 10
}).setOptions({
  title: 'NDVI trung bình tháng, lô rừng trồng xã Cồn Tiên',
  vAxis: {title: 'NDVI', viewWindow: {min: 0, max: 1}},
  hAxis: {format: 'MM/yyyy', gridlines: {count: 7}},
  colors: ['#1a9641'], lineWidth: 2, pointSize: 3,
  interpolateNulls: true, legend: {position: 'none'}
});
print(bieuDoThang);

// ===== Bước 4
// So lô rừng trồng với một mảnh rừng tự nhiên trong Vườn quốc gia Cúc Phương
var rungTuNhien = ee.Geometry.Point([105.60, 20.35]).buffer(200);
var haiVung = ee.FeatureCollection([
  ee.Feature(loRung, {ten: 'Rừng trồng Cồn Tiên'}),
  ee.Feature(rungTuNhien, {ten: 'Rừng tự nhiên Cúc Phương'})
]);
var ndviHaiVung = theoThang(taoBoNDVI(haiVung));
var bieuDoSoSanh = ui.Chart.image.seriesByRegion({
  imageCollection: ndviHaiVung,
  regions: haiVung,
  reducer: ee.Reducer.mean(),
  band: 'ndvi',
  scale: 10,
  seriesProperty: 'ten'
}).setOptions({
  title: 'NDVI trung bình tháng: rừng trồng và rừng tự nhiên',
  vAxis: {title: 'NDVI', viewWindow: {min: 0, max: 1}},
  hAxis: {format: 'MM/yyyy', gridlines: {count: 7}},
  series: {
    'Rừng trồng Cồn Tiên': {color: '#e6550d'},
    'Rừng tự nhiên Cúc Phương': {color: '#00692c'}
  },
  lineWidth: 2, pointSize: 2, interpolateNulls: true, legend: {position: 'top'}
});
print(bieuDoSoSanh);
Map.addLayer(rungTuNhien, {color: 'blue'}, 'Rừng tự nhiên Cúc Phương', false);

// ===== Bài tập 1
// Ghi vào từng ảnh: NDVI trung bình của lô và tỷ lệ lô nhìn thấy được (không mây)
var anhCoSo = boNDVI.map(function(anh) {
  var tinh = function(a) {
    return a.reduceRegion({reducer: ee.Reducer.mean(), geometry: loRung, scale: 10})
      .values().get(0);
  };
  var quang = ee.Number(tinh(anh.mask()));
  return anh.set({
    quang: quang,
    ndvi_tb: ee.Algorithms.If(quang.gte(0.8), tinh(anh), null)
  });
}).filter(ee.Filter.gte('quang', 0.8)).sort('system:time_start');
print('Số ảnh nhìn rõ ít nhất 80 % lô', anhCoSo.size());

var inNgay = function(anh) {
  return ee.Date(anh.get('system:time_start')).format('dd/MM/yyyy', 'Asia/Ho_Chi_Minh')
    .cat(': ').cat(ee.Number(anh.get('ndvi_tb')).format('%.3f'));
};
var matRung = ee.Image(anhCoSo.filter(ee.Filter.lt('ndvi_tb', 0.5)).first());
var ngayMat = ee.Number(matRung.get('system:time_start'));
var truocDo = ee.Image(anhCoSo
  .filter(ee.Filter.lt('system:time_start', ngayMat))
  .filter(ee.Filter.gt('ndvi_tb', 0.7)).sort('system:time_start', false).first());
var xanhLai = ee.Image(anhCoSo
  .filter(ee.Filter.gt('system:time_start', ngayMat))
  .filter(ee.Filter.gt('ndvi_tb', 0.7)).first());
print('Lần cuối còn xanh (NDVI > 0,7)', inNgay(truocDo));
print('Lần đầu dưới 0,5', inNgay(matRung));
print('Lần đầu trở lại trên 0,7', inNgay(xanhLai));

// ===== Áp dụng
// Nhịp NDVI 16 ngày của ba xã tỉnh Ninh Bình bằng ảnh MODIS 250 m
var xa = ee.FeatureCollection(
  'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_3321_xa_2025');
var baXa = xa.filter(ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình'))
  .filter(ee.Filter.inList('com_name',
    ['Xã Cúc Phương', 'Xã Khánh Trung', 'Xã Kim Đông']));
print('Số xã', baXa.size());
// Giữ điểm ảnh tốt (SummaryQA 0 hoặc 1), đổi NDVI về thang 0 đến 1
var boModis = ee.ImageCollection('MODIS/061/MOD13Q1').map(function(anh) {
  var ndvi = anh.select('NDVI').multiply(0.0001).rename('ndvi')
    .updateMask(anh.select('SummaryQA').lte(1));
  return anh.addBands(ndvi).select('ndvi');
});
var modis = boModis.filter(ee.Filter.date('2023-01-01', '2026-01-01'));
print('Số ảnh MODIS 2023-2025', modis.size());
print(ui.Chart.image.seriesByRegion({
  imageCollection: modis, regions: baXa, reducer: ee.Reducer.mean(),
  band: 'ndvi', scale: 250, seriesProperty: 'com_name'
}).setOptions({
  title: 'NDVI 16 ngày của ba xã tỉnh Ninh Bình, 2023-2025',
  vAxis: {title: 'NDVI', viewWindow: {min: 0, max: 1}},
  hAxis: {format: 'MM/yyyy'},
  series: {
    'Xã Cúc Phương': {color: '#00692c'},
    'Xã Khánh Trung': {color: '#e6a000'},
    'Xã Kim Đông': {color: '#2171b5'}
  },
  lineWidth: 2, pointSize: 3, interpolateNulls: true, legend: {position: 'top'}
}));

// ===== Bài tập 2
// Xã Cồn Tiên (mã xã 19537): NDVI trung bình năm 2001-2025 từ MODIS
var conTien = xa.filter(ee.Filter.eq('comm_id', '19537'));
var modisNam = ee.ImageCollection.fromImages(
  ee.List.sequence(2001, 2025).map(function(nam) {
    return boModis.filter(ee.Filter.calendarRange(nam, nam, 'year'))
      .mean().set('nam', nam);
  }));
print(ui.Chart.image.series({
  imageCollection: modisNam, region: conTien, reducer: ee.Reducer.mean(),
  scale: 250, xProperty: 'nam'
}).setOptions({
  title: 'NDVI trung bình năm của xã Cồn Tiên, 2001-2025 (MODIS)',
  vAxis: {title: 'NDVI'},
  hAxis: {title: 'Năm', format: '####'},
  trendlines: {0: {color: 'red', lineWidth: 1}},
  pointSize: 4, legend: {position: 'none'}
}));

// ===== Bài tập 3
// Thêm kênh EVI cạnh NDVI cho lô rừng, gộp theo tháng
var boHaiChiSo = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filter(ee.Filter.bounds(loRung))
  .filter(ee.Filter.date('2019-01-01', '2026-01-01'))
  .linkCollection(csPlus, ['cs'])
  .map(function(anh) {
    var px = anh.select(['B8', 'B4', 'B2']).multiply(0.0001);
    var evi = px.expression('2.5 * (N - R) / (N + 6 * R - 7.5 * B + 1)', {
      N: px.select('B8'), R: px.select('B4'), B: px.select('B2')
    }).rename('evi');
    var ndvi = px.normalizedDifference(['B8', 'B4']).rename('ndvi');
    return ndvi.addBands(evi).updateMask(anh.select('cs').gte(0.6))
      .copyProperties(anh, ['system:time_start']);
  });
print(ui.Chart.image.series({
  imageCollection: theoThang(boHaiChiSo), region: loRung,
  reducer: ee.Reducer.mean(), scale: 10
}).setOptions({
  title: 'NDVI và EVI trung bình tháng của lô rừng trồng',
  vAxis: {viewWindow: {min: 0, max: 1}},
  hAxis: {format: 'MM/yyyy'},
  series: {evi: {color: '#7b3294'}, ndvi: {color: '#1a9641'}},
  lineWidth: 2, pointSize: 2, interpolateNulls: true, legend: {position: 'top'}
}));
// Trung bình tháng 3 đến tháng 8 của hai năm sau khi trồng lại
[2023, 2025].forEach(function(nam) {
  print('NDVI và EVI, tháng 3-8 năm ' + nam, boHaiChiSo
    .filter(ee.Filter.date(nam + '-03-01', nam + '-09-01')).mean()
    .reduceRegion({reducer: ee.Reducer.mean(), geometry: loRung, scale: 10}));
});
