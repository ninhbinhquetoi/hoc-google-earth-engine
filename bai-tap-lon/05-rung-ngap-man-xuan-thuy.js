// Bài tập lớn GEE 5 – Biến động rừng ngập mặn và đường bờ ở Vườn quốc gia Xuân Thủy
// Khóa Học Google Earth Engine miễn phí, Bản đồ Lâm nghiệp
// Tác giả: Vũ Văn Thái
// Bài viết và video: https://bandolamnghiep.com/bai-tap-lon-gee-5-rung-ngap-man-xuan-thuy/

// ===== Bước 1
// Ranh xã sau 01/7/2025 và ranh Vườn quốc gia Xuân Thủy
var khoRanh = 'projects/ee-ninhbinhquetoi/assets/bandolamnghiep/';
var xa = ee.FeatureCollection(khoRanh + 'vn_3321_xa_2025')
  .filter(ee.Filter.eq('pro_name', 'Tỉnh Ninh Bình'))
  .filter(ee.Filter.inList('com_name', ['Xã Giao Minh', 'Xã Giao Hòa', 'Xã Giao Phúc']));
var vuon = ee.FeatureCollection('WCMC/WDPA/current/polygons')
  .filter(ee.Filter.eq('NAME', 'Xuân Thủy'))
  .filter(ee.Filter.eq('DESIG', 'Vườn quốc gia'));
var trongXa = vuon.geometry().intersection(xa.geometry(), 1);
print('Diện tích ranh vườn (ha)', vuon.geometry().area(1).divide(1e4));
print('Phần vườn nằm trong ba xã (ha)', trongXa.area(1).divide(1e4));
// Hai vùng vẽ tay: vung = từ đê biển ra khơi; vungBai = bỏ khu đầm tôm, chỉ bãi và rừng
var vung = ee.Geometry.Polygon([[
  [106.4545, 20.2134], [106.4804, 20.2183], [106.4991, 20.2306], [106.5206, 20.2473],
  [106.5436, 20.2709], [106.5537, 20.2847], [106.5753, 20.2680], [106.5839, 20.2565],
  [106.5925, 20.2464], [106.6040, 20.2393], [106.6040, 20.2105], [106.5925, 20.1904],
  [106.5494, 20.1818], [106.4919, 20.1818], [106.4545, 20.1933]]]);
var vungBai = ee.Geometry.Polygon([[
  [106.4545, 20.2134], [106.4804, 20.2183], [106.4960, 20.2220], [106.5060, 20.2285],
  [106.5200, 20.2380], [106.5380, 20.2365], [106.5460, 20.2275], [106.5630, 20.2260],
  [106.5710, 20.2310], [106.5735, 20.2440], [106.5725, 20.2525], [106.5800, 20.2580],
  [106.5839, 20.2565], [106.5925, 20.2464], [106.6040, 20.2393], [106.6040, 20.2105],
  [106.5925, 20.1904], [106.5494, 20.1818], [106.4919, 20.1818], [106.4545, 20.1933]]]);
print('Vùng phân tích, vùng bãi (ha)',
    vung.area(1).divide(1e4), vungBai.area(1).divide(1e4));
Map.centerObject(vung, 13);
Map.addLayer(xa.style({color: 'ff8800', fillColor: '00000000'}), {}, 'Ranh ba xã', false);
Map.addLayer(vuon.style({color: 'ff0000', fillColor: '00000000'}), {}, 'Ranh vườn');

// ===== Bước 2
// Che mây, đổi ra độ phản xạ, gắn ba chỉ số
var chuanBi = function(tenBo, kenh, tuNgay, denNgay) {
  return ee.ImageCollection(tenBo)
    .filter(ee.Filter.bounds(vung))
    .filter(ee.Filter.date(tuNgay, denNgay))
    .map(function(anh) {
      var sach = anh.select('QA_PIXEL').bitwiseAnd(30).eq(0);
      var px = anh.select(kenh, ['luc', 'do', 'nir', 'swir'])
        .multiply(0.0000275).add(-0.2).updateMask(sach);
      var ndvi = px.normalizedDifference(['nir', 'do']).rename('ndvi');
      var mndwi = px.normalizedDifference(['luc', 'swir']).rename('mndwi');
      var mvi = px.select('nir').subtract(px.select('luc'))
        .divide(px.select('swir').subtract(px.select('luc'))).rename('mvi');
      return px.addBands([ndvi, mndwi, mvi]).copyProperties(anh, ['system:time_start']);
    });
};
var kenhTM = ['SR_B2', 'SR_B3', 'SR_B4', 'SR_B5'];
var kenhOLI = ['SR_B3', 'SR_B4', 'SR_B5', 'SR_B6'];
var boCu = chuanBi('LANDSAT/LT05/C02/T1_L2', kenhTM, '1998-01-01', '2001-01-01');
var boMoi = chuanBi('LANDSAT/LC08/C02/T1_L2', kenhOLI, '2024-01-01', '2026-12-01')
  .merge(chuanBi('LANDSAT/LC09/C02/T1_L2', kenhOLI, '2024-01-01', '2026-12-01'));
print('Số ảnh 1998-2000 và 2024-2026', boCu.size(), boMoi.size());

// ===== Bước 3
// Diện tích mặt nước trên vùng bãi ở từng ảnh, chỉ giữ ảnh nhìn rõ ít nhất 95 % vùng
var dienTichBai = vungBai.area(1).divide(1e4);
var doNuoc = function(anh) {
  var mndwi = ee.Image(anh).select('mndwi');
  var kq = ee.Image.cat([mndwi.gt(0).rename('nuoc'), mndwi.mask().rename('ro')]).unmask(0)
    .multiply(ee.Image.pixelArea()).divide(1e4)
    .reduceRegion({reducer: ee.Reducer.sum(), geometry: vungBai, scale: 60});
  var ngay = ee.Date(anh.get('system:time_start'));
  return ee.Feature(null, {
    ngay: ngay.format('dd/MM/yyyy', 'Asia/Ho_Chi_Minh'),
    thang: ngay.get('month'),
    nuoc_ha: kq.getNumber('nuoc').round(),
    ro: kq.getNumber('ro').divide(dienTichBai)
  });
};
var nuocCu = ee.FeatureCollection(boCu.map(doNuoc)).filter(ee.Filter.gte('ro', 0.95));
var nuocMoi = ee.FeatureCollection(boMoi.map(doNuoc)).filter(ee.Filter.gte('ro', 0.95));
var thangHe = ee.Filter.rangeContains('thang', 4, 9);
var bang = ee.Reducer.toList(2);
print('1998-2000: ngày, mặt nước (ha)',
    nuocCu.reduceColumns(bang, ['ngay', 'nuoc_ha']).get('list'));
print('2024-2026: ngày, mặt nước (ha)',
    nuocMoi.reduceColumns(bang, ['ngay', 'nuoc_ha']).get('list'));
print('1998-2000, trung bình tháng 4-9 và tháng 10-3 (ha)',
    nuocCu.filter(thangHe).aggregate_mean('nuoc_ha'),
    nuocCu.filter(thangHe.not()).aggregate_mean('nuoc_ha'));
print('2024-2026, trung bình tháng 4-9 và tháng 10-3 (ha)',
    nuocMoi.filter(thangHe).aggregate_mean('nuoc_ha'),
    nuocMoi.filter(thangHe.not()).aggregate_mean('nuoc_ha'));

// ===== Bước 4
// Rừng ngập mặn: dùng ảnh tháng 4-9 (nước thường thấp), lấy trung vị từng chỉ số
var muaHe = ee.Filter.calendarRange(4, 9, 'month');
var anhCu = boCu.filter(muaHe).median();
var anhMoi = boMoi.filter(muaHe).median();
print('Số ảnh tháng 4-9', boCu.filter(muaHe).size(), boMoi.filter(muaHe).size());
var tachRung = function(anh, nguong) {
  var mvi = anh.select('mvi');
  return mvi.gt(nguong).and(mvi.lt(20)).and(anh.select('ndvi').gt(0.3)).unmask(0);
};
// Tính hecta: mỗi kênh là một lớp 0/1, trả về một từ điển {tên kênh: số ha}
var tinhHa = function(cacLop, vungTinh) {
  return cacLop.multiply(ee.Image.pixelArea()).divide(1e4).reduceRegion({
    reducer: ee.Reducer.sum(), geometry: vungTinh, scale: 30, maxPixels: 1e9
  }).map(function(ten, ha) { return ee.Number(ha).round(); });
};
var mauGia = {bands: ['swir', 'nir', 'luc'], min: 0, max: 0.35};
Map.addLayer(anhCu, mauGia, 'Ảnh 1998-2000, tháng 4-9', false);
Map.addLayer(anhMoi, mauGia, 'Ảnh 2024-2026, tháng 4-9');

// ===== Bước 5
// Thử năm ngưỡng MVI, so với bản đồ rừng ngập mặn toàn cầu CGMD năm 2023
var cgmd = ee.FeatureCollection('projects/mangrovedatahub2/assets/CGMD-Extent30')
  .filter(ee.Filter.bounds(vung));
var rungCGMD = function(nam) {
  return ee.Image(0).paint(cgmd.filter(ee.Filter.eq('year', nam)), 1);
};
var cgmd2023 = rungCGMD(2023);
var cacNguong = [2.5, 3, 3.5, 4, 4.5];
cacNguong.forEach(function(nguong) {
  var cu = tachRung(anhCu, nguong);
  var moi = tachRung(anhMoi, nguong);
  var kq = tinhHa(ee.Image.cat([cu.rename('cu'), moi.rename('moi'),
    moi.and(cgmd2023).rename('chung'), moi.or(cgmd2023).rename('gop')]), vung);
  var iou = kq.getNumber('chung').divide(kq.getNumber('gop'));
  print('MVI > ' + nguong, kq, 'IoU', iou);
});

// ===== Bước 6
// Chốt ngưỡng 3,5; tách rừng giữ nguyên, rừng tăng, rừng mất
var rungCu = tachRung(anhCu, 3.5);
var rungMoi = tachRung(anhMoi, 3.5);
var giu = rungCu.and(rungMoi);
var tang = rungMoi.and(rungCu.not());
var mat = rungCu.and(rungMoi.not());
var bangRung = ee.Image.cat([rungCu, rungMoi, giu, tang, mat])
  .rename(['cu', 'moi', 'giu', 'tang', 'mat']);
print('Rừng ngập mặn cả vùng (ha)', tinhHa(bangRung, vung));
print('Riêng vùng bãi phía biển (ha)', tinhHa(bangRung, vungBai));
print('Riêng trong ranh vườn (ha)', tinhHa(bangRung, vuon.geometry()));
var bienDong = giu.add(tang.multiply(2)).add(mat.multiply(3)).selfMask().clip(vung);
Map.addLayer(bienDong, {min: 1, max: 3, palette: ['#1b7837', '#a6d96a', '#d7301f']},
    'Rừng: giữ (đậm), tăng (nhạt), mất (đỏ)');

// ===== Bước 7
// Điểm ảnh là nước nếu MNDWI > 0 ở từ một nửa số ảnh của mùa trở lên, còn lại là đất
var tachDat = function(bo, mua) {
  return bo.filter(mua).map(function(anh) { return anh.select('mndwi').gt(0); })
    .mean().lt(0.5).unmask(0);
};
var soSanhBo = function(mua) {
  var cu = tachDat(boCu, mua);
  var moi = tachDat(boMoi, mua);
  return ee.Image.cat([cu, moi, moi.and(cu.not()), cu.and(moi.not())])
    .rename(['dat_cu', 'dat_moi', 'boi', 'xoi']);
};
var muaDong = ee.Filter.calendarRange(10, 3, 'month');
var boDong = soSanhBo(muaDong);
print('Tháng 10-3, nước cao (ha)', tinhHa(boDong, vungBai));
print('Tháng 4-9, nước thấp (ha)', tinhHa(soSanhBo(muaHe), vungBai));
var caNam = ee.Filter.calendarRange(1, 12, 'month');
print('Không tách mùa (ha)', tinhHa(soSanhBo(caNam), vungBai));
print('Phần bồi nay có rừng (ha)',
    tinhHa(boDong.select('boi').and(rungMoi).rename('boi_co_rung'), vungBai));
// Mép nước tháng 10-3: điểm nước nằm sát điểm đất
var mepNuoc = function(dat) {
  return dat.focalMax(1).neq(dat).selfMask().clip(vungBai);
};
Map.addLayer(mepNuoc(boDong.select('dat_cu')),
    {palette: ['#ffff00']}, 'Mép nước 1998-2000');
Map.addLayer(mepNuoc(boDong.select('dat_moi')),
    {palette: ['#ff00ff']}, 'Mép nước 2024-2026');

// ===== Bước 8
// So với các bộ bản đồ rừng ngập mặn toàn cầu
var gmw = ee.ImageCollection('projects/earthengine-legacy/assets/projects/' +
  'sat-io/open-datasets/GMW/extent/GMW_V3');
var rungGMW = function(nam) {
  return gmw.filter(ee.Filter.eq('system:index', 'gmw_v3_' + nam))
    .mosaic().eq(1).unmask(0);
};
var giri = ee.ImageCollection('LANDSAT/MANGROVE_FORESTS').mosaic().eq(1).unmask(0);
var toanCau = ee.Image.cat([rungCGMD(1999), cgmd2023, rungGMW(1996), rungGMW(2020), giri])
  .rename(['cgmd_1999', 'cgmd_2023', 'gmw_1996', 'gmw_2020', 'giri_2000']);
print('Rừng ngập mặn theo bản đồ toàn cầu (ha)', tinhHa(toanCau, vung));
Map.addLayer(toanCau.select('gmw_1996').selfMask().clip(vung),
    {palette: ['#984ea3']}, 'GMW 1996', false);
