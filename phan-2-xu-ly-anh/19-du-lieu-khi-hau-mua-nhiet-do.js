// Dữ liệu khí hậu: mưa CHIRPS, nhiệt độ ERA5-Land
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/hoc-google-earth-engine-19-du-lieu-khi-hau-mua-nhiet-do/

// ===== Bước 1
// Tổng lượng mưa năm 2025 của tỉnh Lào Cai (Lào Cai và Yên Bái cũ)
var tinh34 = ee.FeatureCollection(
    'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/vn_34_tinh_2025');
var laoCai = tinh34.filter(ee.Filter.eq('pro_name', 'Tỉnh Lào Cai'));
var vung = laoCai.geometry();

// CHIRPS v3: mỗi ảnh là lượng mưa (mm) của một kỳ khoảng 5 ngày
var chirps = ee.ImageCollection('UCSB-CHC/CHIRPS/V3/PENTAD');
var ky2025 = chirps.filter(ee.Filter.date('2025-01-01', '2026-01-01'));
print('Số ảnh năm 2025', ky2025.size());

// Mưa là lượng cộng dồn: cộng 72 ảnh được mưa cả năm
var muaNam2025 = ky2025.sum().rename('mua_2025');
print('Mưa năm 2025 của Lào Cai (mm)', muaNam2025.reduceRegion({
  reducer: ee.Reducer.mean().combine(ee.Reducer.minMax(), '', true),
  geometry: vung,
  scale: 5566
}));

var mauMua = {min: 1500, max: 3000,
  palette: ['#ffffcc', '#a1dab4', '#41b6c4', '#2c7fb8', '#253494']};
Map.centerObject(vung, 8);
Map.addLayer(muaNam2025.clip(vung), mauMua, 'Mưa năm 2025 (mm)');

// ===== Bước 2
// Mưa từng tháng: năm 2025 và trung bình 30 năm 1991-2020
var ky30Nam = chirps.filter(ee.Filter.date('1991-01-01', '2021-01-01'));

var muaMotThang = function(thang) {
  var locThang = ee.Filter.calendarRange(thang, thang, 'month');
  var mua2025 = ky2025.filter(locThang).sum().rename('mua_2025');
  var muaTB = ky30Nam.filter(locThang).sum().divide(30).rename('mua_tb');
  var so = mua2025.addBands(muaTB).reduceRegion({
    reducer: ee.Reducer.mean(), geometry: vung, scale: 5566
  });
  return ee.Feature(null, so).set('thang', thang);
};
// Chạy hàm cho 12 số trong danh sách, được bảng 12 dòng
var bangMua = ee.FeatureCollection(ee.List.sequence(1, 12).map(muaMotThang));
print('Mưa từng tháng (mm)', bangMua);

print(ui.Chart.feature.byFeature(bangMua, 'thang', ['mua_2025', 'mua_tb'])
  .setChartType('ColumnChart')
  .setOptions({
    title: 'Lượng mưa tháng, tỉnh Lào Cai',
    hAxis: {title: 'Tháng', ticks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]},
    vAxis: {title: 'Lượng mưa (mm)'},
    series: {0: {labelInLegend: 'Năm 2025', color: '#1f78b4'},
             1: {labelInLegend: 'Trung bình 1991-2020', color: '#bdbdbd'}}
  }));

// ===== Bước 3
// Nhiệt độ ERA5-Land trung bình 1991-2020, đổi từ Kelvin sang độ C
var nhiet30Nam = ee.ImageCollection('ECMWF/ERA5_LAND/MONTHLY_AGGR')
  .select('temperature_2m')
  .filter(ee.Filter.date('1991-01-01', '2021-01-01'));

var bangKhiHau = bangMua.map(function(dong) {
  var thang = dong.getNumber('thang');
  var nhiet = nhiet30Nam.filter(ee.Filter.calendarRange(thang, thang, 'month'))
    .mean().subtract(273.15)
    .reduceRegion({reducer: ee.Reducer.mean(), geometry: vung, scale: 1000});
  return dong.set('nhiet', nhiet.get('temperature_2m'));
});
print('Nhiệt độ từng tháng (°C)', bangKhiHau.aggregate_array('nhiet'));
print('Nhiệt độ trung bình năm (°C)', bangKhiHau.aggregate_mean('nhiet'));

// Biểu đồ khí hậu: cột mưa (trục trái), đường nhiệt độ (trục phải)
print(ui.Chart.feature.byFeature(bangKhiHau, 'thang', ['mua_tb', 'nhiet'])
  .setChartType('ComboChart')
  .setOptions({
    title: 'Biểu đồ khí hậu tỉnh Lào Cai, trung bình 1991-2020',
    hAxis: {title: 'Tháng', ticks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]},
    series: {
      0: {type: 'bars', labelInLegend: 'Mưa', targetAxisIndex: 0, color: '#1f78b4'},
      1: {type: 'line', labelInLegend: 'Nhiệt độ', targetAxisIndex: 1, color: '#e31a1c'}
    },
    vAxes: {0: {title: 'Lượng mưa (mm)', viewWindow: {min: 0}},
            1: {title: 'Nhiệt độ (°C)', viewWindow: {min: 0}}}
  }));

// ===== Bước 4
// Lớp khí hậu 1991-2020 để dùng lại: nội suy từng ảnh rồi mới tổng hợp
var noiSuy = function(anh) { return anh.resample('bilinear'); };
var lopMua = ky30Nam.map(noiSuy).sum().divide(30).rename('mua_nam');
var lopNhiet = nhiet30Nam.map(noiSuy).mean().subtract(273.15).rename('nhiet_nam');
var lopKhiHau = lopMua.addBands(lopNhiet);
var muaKhongNoiSuy = ky30Nam.sum().divide(30).rename('mua_nam');

print('Ô ảnh CHIRPS gốc (m)', chirps.first().projection().nominalScale());
print('Ô ảnh sau sum() (m)', muaKhongNoiSuy.projection().nominalScale());

// Đọc thử tại Sa Pa ở 30 m, cùng độ cao SRTM
var saPa = ee.Geometry.Point([103.844, 22.336]);
print('Sa Pa', lopKhiHau.addBands(ee.Image('USGS/SRTMGL1_003')).reduceRegion({
  reducer: ee.Reducer.first(), geometry: saPa, scale: 30
}));

var mauNhiet = {min: 14, max: 24, palette: ['#313695', '#abd9e9', '#ffffbf', '#f46d43']};
Map.addLayer(muaKhongNoiSuy.clip(vung), mauMua, 'Mưa năm 1991-2020, ô gốc', false);
Map.addLayer(lopMua.clip(vung), mauMua, 'Mưa năm 1991-2020, nội suy', false);
Map.addLayer(lopNhiet.clip(vung), mauNhiet, 'Nhiệt độ năm 1991-2020 (°C)', false);

// ===== Bài tập 1
// Tháng mưa ít nhất: sắp xếp bảng theo mưa rồi lấy dòng đầu
var itMua = bangKhiHau.sort('mua_tb').first();
print('Tháng mưa ít nhất', itMua.get('thang'), itMua.get('mua_tb'));
// Tháng khô theo Gaussen: mưa (mm) nhỏ hơn hai lần nhiệt độ (°C)
var thangKho = bangKhiHau.map(function(dong) {
  var mua = dong.getNumber('mua_tb');
  var nhiet = dong.getNumber('nhiet');
  return dong.set('kho', mua.lt(nhiet.multiply(2)));
}).filter(ee.Filter.eq('kho', 1));
print('Các tháng khô theo Gaussen', thangKho.aggregate_array('thang'));

// ===== Áp dụng
// Mưa năm 2025 lệch bao nhiêu phần trăm so với trung bình 1991-2020, 34 tỉnh
var muaTB30 = ky30Nam.sum().divide(30).rename('mua_tb');
var lech34 = muaNam2025.addBands(muaTB30).reduceRegions({
  collection: tinh34.select(['pro_name']),
  reducer: ee.Reducer.mean(),
  scale: 5566
}).map(function(tinh) {
  var tb = tinh.getNumber('mua_tb');
  var lech = tinh.getNumber('mua_2025').subtract(tb).divide(tb).multiply(100);
  return tinh.set('lech', lech);
});
var cot = ['pro_name', 'mua_2025', 'mua_tb', 'lech'];
print('5 tỉnh mưa vượt nhiều nhất',
    lech34.sort('lech', false).limit(5).select(cot, null, false));
print('5 tỉnh mưa vượt ít nhất',
    lech34.sort('lech').limit(5).select(cot, null, false));

// Tô màu mỗi tỉnh theo cột lech: nâu là hụt mưa, xanh là dư mưa
var anhLech = ee.Image().float().paint(lech34, 'lech');
var mauLech = {min: -60, max: 60,
  palette: ['#8c510a', '#d8b365', '#f5f5f5', '#5ab4ac', '#01665e']};
Map.addLayer(anhLech, mauLech, 'Chênh lệch mưa 2025 (%)');
Map.addLayer(tinh34.style({color: '666666', fillColor: '00000000', width: 1}), {},
    'Ranh 34 tỉnh');

// ===== Bài tập 2
// Mưa từng năm 1991-2025 của Lào Cai
var muaMotNam = function(nam) {
  var dau = ee.Date.fromYMD(nam, 1, 1);
  var mua = chirps.filter(ee.Filter.date(dau, dau.advance(1, 'year'))).sum()
    .reduceRegion({reducer: ee.Reducer.mean(), geometry: vung, scale: 5566});
  return ee.Feature(null, {nam: nam, mua: mua.get('precipitation')});
};
var bangNam = ee.FeatureCollection(ee.List.sequence(1991, 2025).map(muaMotNam));
print('3 năm ít mưa nhất', bangNam.sort('mua').limit(3));
print('3 năm nhiều mưa nhất', bangNam.sort('mua', false).limit(3));
print(ui.Chart.feature.byFeature(bangNam, 'nam', ['mua'])
  .setChartType('ColumnChart')
  .setOptions({title: 'Lượng mưa năm, tỉnh Lào Cai (mm)', legend: 'none',
    hAxis: {format: '####'}}));

// ===== Bài tập 3
// Đợt không mưa dài nhất mùa khô 11/2025 - 4/2026 ở Gia Lai (Gia Lai, Bình Định cũ)
var giaLai = tinh34.filter(ee.Filter.eq('pro_name', 'Tỉnh Gia Lai')).geometry();
var muaNgay = ee.ImageCollection('UCSB-CHC/CHIRPS/V3/DAILY_SAT')
  .filter(ee.Filter.date('2025-11-01', '2026-05-01'));
print('Số ngày', muaNgay.size());

// Ngày mưa dưới 1 mm: đếm thêm 1; ngày có mưa: đếm lại từ 0
var demNgayKho = function(anh, truoc) {
  truoc = ee.Image(truoc);
  var dangDem = truoc.select('dang_dem').add(1).multiply(anh.lt(1)).rename('dang_dem');
  var daiNhat = truoc.select('dai_nhat').max(dangDem).rename('dai_nhat');
  return dangDem.addBands(daiNhat);
};
var batDau = ee.Image([0, 0]).rename(['dang_dem', 'dai_nhat']);
var daiNhat = ee.Image(muaNgay.sort('system:time_start').iterate(demNgayKho, batDau))
  .select('dai_nhat');
print('Đợt không mưa dài nhất (ngày)', daiNhat.reduceRegion({
  reducer: ee.Reducer.mean().combine(ee.Reducer.minMax(), '', true),
  geometry: giaLai, scale: 5566
}));
Map.addLayer(daiNhat.clip(giaLai), {min: 20, max: 100,
  palette: ['#ffffcc', '#fd8d3c', '#800026']}, 'Đợt không mưa dài nhất (ngày)', false);
