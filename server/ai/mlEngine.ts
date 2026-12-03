import * as tf from '@tensorflow/tfjs';
import { db } from '../db/database.ts';
import { HARI_LIST } from '../services/academicService.ts';

export const MIN_TRAINING_SAMPLES = 8;

interface AttendanceRow {
  id: number;
  dosen_id: number;
  mata_kuliah_id: number;
  tanggal: string;
  status_kehadiran: string;
  hari: string | null;
  jam_mulai: string | null;
  sks: number | null;
}

function encodeDay(hari: string | null): number {
  const idx = HARI_LIST.indexOf((hari as typeof HARI_LIST[number]) || 'Senin');
  return idx >= 0 ? idx / 6 : 0.5;
}

function encodeHour(jamMulai: string | null): number {
  if (!jamMulai) return 0.4;
  const [h] = jamMulai.split(':').map(Number);
  return Math.min(1, Math.max(0, (h || 9) / 24));
}

export function getAnalyticsOverview() {
  const absensi = db
    .prepare(
      `SELECT a.id, a.dosen_id, a.mata_kuliah_id, a.tanggal, a.status_kehadiran,
        r.hari, r.jam_mulai, r.sks
       FROM absensi_dosen a
       LEFT JOIN roster r ON r.id = a.roster_id
       WHERE a.status_kehadiran IN ('HADIR', 'TIDAK_HADIR')
       ORDER BY a.tanggal ASC, a.id ASC`
    )
    .all() as AttendanceRow[];

  const sampleCount = absensi.length;
  const absenceCount = absensi.filter((r) => r.status_kehadiran === 'TIDAK_HADIR').length;
  const hadirCount = absensi.filter((r) => r.status_kehadiran === 'HADIR').length;
  const hasVariance = absenceCount > 0 && hadirCount > 0;
  const isSufficient = sampleCount >= MIN_TRAINING_SAMPLES;

  // Actual Lecturer Statistics
  const lecturerStats = db
    .prepare(
      `SELECT d.id, d.nidn, d.nama, d.gelar,
        (SELECT COUNT(*) FROM absensi_dosen a WHERE a.dosen_id = d.id AND a.status_kehadiran = 'HADIR') AS hadir,
        (SELECT COUNT(*) FROM absensi_dosen a WHERE a.dosen_id = d.id AND a.status_kehadiran = 'TIDAK_HADIR') AS tidak_hadir,
        (SELECT COUNT(*) FROM absensi_dosen a WHERE a.dosen_id = d.id AND a.status_kehadiran = 'DIBATALKAN') AS dibatalkan,
        (SELECT COUNT(*) FROM roster r WHERE r.dosen_id = d.id AND r.jenis_jadwal = 'PENGGANTI') AS perubahan_jadwal,
        COALESCE((SELECT SUM(b.sks_tertinggal) FROM beban_pengganti b WHERE b.dosen_id = d.id), 0) AS sks_tertinggal,
        COALESCE((SELECT SUM(b.sks_terlaksana) FROM beban_pengganti b WHERE b.dosen_id = d.id), 0) AS sks_terlaksana,
        COALESCE((SELECT SUM(b.sks_terjadwal) FROM beban_pengganti b WHERE b.dosen_id = d.id), 0) AS sks_terjadwal
       FROM dosen d
       WHERE d.status_aktif = 1
       ORDER BY d.nama ASC`
    )
    .all() as Array<{
    id: number;
    nidn: string;
    nama: string;
    gelar: string;
    hadir: number;
    tidak_hadir: number;
    dibatalkan: number;
    perubahan_jadwal: number;
    sks_tertinggal: number;
    sks_terlaksana: number;
    sks_terjadwal: number;
  }>;

  const actualSummary = lecturerStats.map((d) => {
    const total = d.hadir + d.tidak_hadir;
    const attendanceRate = total > 0 ? Number(((d.hadir / total) * 100).toFixed(1)) : null;
    const absenceRate = total > 0 ? Number(((d.tidak_hadir / total) * 100).toFixed(1)) : null;
    const replacementCompletionRate =
      d.sks_tertinggal > 0 ? Number(((d.sks_terlaksana / d.sks_tertinggal) * 100).toFixed(1)) : 100;
    const remainingSks = Math.max(0, d.sks_tertinggal - d.sks_terlaksana);

    return {
      ...d,
      full_name: d.gelar ? `${d.nama}, ${d.gelar}` : d.nama,
      total_sessions: total,
      attendance_rate: attendanceRate,
      absence_rate: absenceRate,
      replacement_completion_rate: replacementCompletionRate,
      remaining_sks: remainingSks,
    };
  });

  // K-Means Clustering (only meaningful if there are recorded sessions)
  const clusters = computeKMeansClusters(actualSummary);

  // Z-Score Anomaly Detection
  const anomalies = detectBehaviorAnomalies(actualSummary);

  // Linear Regression Workload & Meeting Target Forecasting
  const courseForecasts = computeCourseForecasts();
  const sksTrend = computeSksTrend();

  const latestTraining = db
    .prepare('SELECT * FROM ai_training_logs ORDER BY id DESC LIMIT 1')
    .get();

  const trainingLogs = db
    .prepare('SELECT * FROM ai_training_logs ORDER BY id DESC LIMIT 10')
    .all();

  const predictions = db
    .prepare(
      `SELECT p.*, d.nama AS dosen_nama, d.gelar AS dosen_gelar, mk.nama_mk
       FROM ai_predictions p
       JOIN dosen d ON d.id = p.dosen_id
       LEFT JOIN mata_kuliah mk ON mk.id = p.mata_kuliah_id
       ORDER BY p.risk_score DESC`
    )
    .all();

  return {
    data_status: {
      sample_count: sampleCount,
      hadir_count: hadirCount,
      tidak_hadir_count: absenceCount,
      min_required_samples: MIN_TRAINING_SAMPLES,
      is_sufficient_for_ml: isSufficient,
      has_class_variance: hasVariance,
      message: isSufficient
        ? 'Data historis mencukupi untuk pelatihan dan evaluasi model TensorFlow.js.'
        : `Model ML membutuhkan minimal ${MIN_TRAINING_SAMPLES} rekaman kehadiran terkonfirmasi (Hadir / Tidak Hadir). Saat ini tersedia ${sampleCount} rekaman.`,
    },
    actual_lecturer_stats: actualSummary,
    clusters,
    anomalies,
    workload_forecasting: {
      sks_trend: sksTrend,
      course_risks: courseForecasts,
    },
    predictions,
    latest_training: latestTraining || null,
    training_logs: trainingLogs,
  };
}

function computeKMeansClusters(
  lecturers: Array<{
    id: number;
    full_name: string;
    total_sessions: number;
    absence_rate: number | null;
    replacement_completion_rate: number;
    perubahan_jadwal: number;
  }>
) {
  const activeWithData = lecturers.filter((l) => l.total_sessions > 0);
  if (activeWithData.length < 2) {
    return {
      ready: false,
      reason: 'Dibutuhkan minimal 2 dosen dengan riwayat kehadiran untuk pengelompokan K-Means.',
      assignments: [],
    };
  }

  const points = activeWithData.map((l) => [
    (l.absence_rate ?? 0) / 100,
    1 - l.replacement_completion_rate / 100,
    Math.min(1, l.perubahan_jadwal / 5),
  ]);

  const k = Math.min(3, points.length);
  // Deterministic initialization from sorted absence rates
  const sortedIdx = [...points.keys()].sort((a, b) => points[a][0] - points[b][0]);
  let centroids = [
    [...points[sortedIdx[0]]],
    ...(k >= 2 ? [[...points[sortedIdx[Math.floor(sortedIdx.length / 2)]]]] : []),
    ...(k === 3 ? [[...points[sortedIdx[sortedIdx.length - 1]]]] : []),
  ];

  let labels = new Array(points.length).fill(0);

  for (let iter = 0; iter < 15; iter++) {
    let changed = false;
    for (let i = 0; i < points.length; i++) {
      let bestC = 0;
      let bestDist = Infinity;
      for (let c = 0; c < k; c++) {
        const d =
          (points[i][0] - centroids[c][0]) ** 2 +
          (points[i][1] - centroids[c][1]) ** 2 +
          (points[i][2] - centroids[c][2]) ** 2;
        if (d < bestDist) {
          bestDist = d;
          bestC = c;
        }
      }
      if (labels[i] !== bestC) {
        labels[i] = bestC;
        changed = true;
      }
    }
    if (!changed) break;

    for (let c = 0; c < k; c++) {
      const members = points.filter((_, idx) => labels[idx] === c);
      if (members.length > 0) {
        centroids[c] = [
          members.reduce((s, p) => s + p[0], 0) / members.length,
          members.reduce((s, p) => s + p[1], 0) / members.length,
          members.reduce((s, p) => s + p[2], 0) / members.length,
        ];
      }
    }
  }

  // Order cluster IDs by centroid risk
  const centroidOrder = centroids
    .map((c, idx) => ({ idx, score: c[0] * 0.6 + c[1] * 0.4 }))
    .sort((a, b) => a.score - b.score);

  const labelNames = ['Konsisten', 'Fluktuatif', 'Risiko Tinggi'];
  const rankMap = new Map<number, string>();
  centroidOrder.forEach((item, rank) => {
    rankMap.set(item.idx, labelNames[Math.min(rank, labelNames.length - 1)]);
  });

  return {
    ready: true,
    k,
    assignments: activeWithData.map((l, idx) => ({
      dosen_id: l.id,
      dosen_name: l.full_name,
      cluster: rankMap.get(labels[idx]) || 'Konsisten',
      absence_rate: l.absence_rate ?? 0,
      replacement_completion_rate: l.replacement_completion_rate,
      schedule_changes: l.perubahan_jadwal,
    })),
  };
}

function detectBehaviorAnomalies(
  lecturers: Array<{
    id: number;
    full_name: string;
    total_sessions: number;
    tidak_hadir: number;
    absence_rate: number | null;
    remaining_sks: number;
  }>
) {
  const active = lecturers.filter((l) => l.total_sessions > 0);
  if (active.length === 0) return [];

  const rates = active.map((l) => l.absence_rate ?? 0);
  const mean = rates.reduce((s, r) => s + r, 0) / rates.length;
  const variance = rates.reduce((s, r) => s + (r - mean) ** 2, 0) / rates.length;
  const std = Math.sqrt(variance);

  const anomalies: Array<{
    dosen_id: number;
    dosen_name: string;
    type: string;
    severity: 'TINGGI' | 'SEDANG';
    description: string;
  }> = [];

  for (const l of active) {
    const rate = l.absence_rate ?? 0;
    const zScore = std > 0 ? (rate - mean) / std : 0;
    if ((zScore >= 1.2 && rate >= 25) || rate >= 40) {
      anomalies.push({
        dosen_id: l.id,
        dosen_name: l.full_name,
        type: 'Lonjakan Ketidakhadiran',
        severity: rate >= 40 ? 'TINGGI' : 'SEDANG',
        description: `Tingkat ketidakhadiran ${rate}% (${l.tidak_hadir} dari ${l.total_sessions} sesi), berada di atas rata-rata ${mean.toFixed(1)}%.`,
      });
    }
    if (l.remaining_sks >= 4) {
      anomalies.push({
        dosen_id: l.id,
        dosen_name: l.full_name,
        type: 'Akumulasi Beban Pengganti',
        severity: l.remaining_sks >= 6 ? 'TINGGI' : 'SEDANG',
        description: `Terdapat ${l.remaining_sks} SKS tertinggal yang belum diselesaikan dan berisiko menumpuk.`,
      });
    }
  }

  return anomalies;
}

function computeSksTrend() {
  const rows = db
    .prepare(
      `SELECT a.tanggal, SUM(b.sks_tertinggal) AS sks_missed
       FROM beban_pengganti b
       JOIN absensi_dosen a ON a.id = b.absensi_id
       GROUP BY a.tanggal
       ORDER BY a.tanggal ASC`
    )
    .all() as Array<{ tanggal: string; sks_missed: number }>;

  if (rows.length < 2) {
    return {
      sufficient: false,
      history: rows,
      slope: 0,
      direction: 'Belum cukup data historis untuk regresi tren SKS tertinggal.',
      projected_next_sks: null,
    };
  }

  // Simple OLS Linear Regression over chronological index
  const n = rows.length;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  let cumulative = 0;
  const series = rows.map((r, i) => {
    cumulative += r.sks_missed;
    sumX += i;
    sumY += cumulative;
    sumXY += i * cumulative;
    sumXX += i * i;
    return { tanggal: r.tanggal, sks_missed: r.sks_missed, cumulative_sks: cumulative };
  });

  const denom = n * sumXX - sumX * sumX;
  const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = (sumY - slope * sumX) / n;
  const projectedNext = Math.max(0, Number((slope * n + intercept).toFixed(1)));

  return {
    sufficient: true,
    history: series,
    slope: Number(slope.toFixed(2)),
    direction:
      slope > 0.5
        ? 'Meningkat (perlu percepatan jadwal pengganti)'
        : slope > 0
          ? 'Naik landai'
          : 'Stabil',
    projected_next_sks: projectedNext,
  };
}

function computeCourseForecasts() {
  const courses = db
    .prepare(
      `SELECT mk.id, mk.kode_mk, mk.nama_mk, mk.target_pertemuan, mk.sks,
        d.nama AS dosen_nama, d.gelar AS dosen_gelar, k.nama_kelas,
        (SELECT COUNT(*) FROM pertemuan p WHERE p.mata_kuliah_id = mk.id AND p.status_pertemuan = 'TERLAKSANA') AS terlaksana,
        (SELECT COUNT(*) FROM pertemuan p WHERE p.mata_kuliah_id = mk.id AND p.status_pertemuan = 'TIDAK_HADIR') AS tidak_hadir,
        COALESCE((SELECT SUM(b.sks_tertinggal - b.sks_terlaksana) FROM beban_pengganti b WHERE b.mata_kuliah_id = mk.id), 0) AS sisa_sks
       FROM mata_kuliah mk
       JOIN dosen d ON d.id = mk.dosen_id
       JOIN kelas k ON k.id = mk.kelas_id`
    )
    .all() as Array<{
    id: number;
    kode_mk: string;
    nama_mk: string;
    target_pertemuan: number;
    sks: number;
    dosen_nama: string;
    dosen_gelar: string;
    nama_kelas: string;
    terlaksana: number;
    tidak_hadir: number;
    sisa_sks: number;
  }>;

  return courses.map((c) => {
    const totalDoneOrMissed = c.terlaksana + c.tidak_hadir;
    const remainingTarget = Math.max(0, c.target_pertemuan - c.terlaksana);
    const completionRatio = totalDoneOrMissed > 0 ? c.terlaksana / totalDoneOrMissed : 1;
    const riskFlag =
      c.sisa_sks >= 4 || (totalDoneOrMissed >= 3 && completionRatio < 0.75)
        ? 'BERISIKO'
        : c.sisa_sks > 0
          ? 'PERLU_PENGGANTI'
          : 'AMAN';

    return {
      ...c,
      dosen_full: c.dosen_gelar ? `${c.dosen_nama}, ${c.dosen_gelar}` : c.dosen_nama,
      remaining_target: remainingTarget,
      completion_rate_so_far:
        totalDoneOrMissed > 0 ? Number((completionRatio * 100).toFixed(1)) : null,
      risk_status: riskFlag,
    };
  });
}

export async function trainAbsenceModel() {
  const rows = db
    .prepare(
      `SELECT a.id, a.dosen_id, a.mata_kuliah_id, a.tanggal, a.status_kehadiran,
        r.hari, r.jam_mulai, r.sks
       FROM absensi_dosen a
       LEFT JOIN roster r ON r.id = a.roster_id
       WHERE a.status_kehadiran IN ('HADIR', 'TIDAK_HADIR')
       ORDER BY a.tanggal ASC, a.id ASC`
    )
    .all() as AttendanceRow[];

  if (rows.length < MIN_TRAINING_SAMPLES) {
    throw new Error(
      `Data historis belum mencukupi. Dibutuhkan minimal ${MIN_TRAINING_SAMPLES} data kehadiran terkonfirmasi, saat ini baru tersedia ${rows.length}.`
    );
  }

  // Compute cumulative prior features without data leakage
  const dosenHist = new Map<number, { total: number; absent: number }>();
  const mkHist = new Map<number, { total: number; absent: number }>();

  const features: number[][] = [];
  const labels: number[] = [];

  for (const r of rows) {
    const dStat = dosenHist.get(r.dosen_id) || { total: 0, absent: 0 };
    const mStat = mkHist.get(r.mata_kuliah_id) || { total: 0, absent: 0 };

    const dRate = dStat.total > 0 ? dStat.absent / dStat.total : 0.1;
    const mRate = mStat.total > 0 ? mStat.absent / mStat.total : 0.1;

    features.push([
      encodeDay(r.hari),
      encodeHour(r.jam_mulai),
      Math.min(1, (r.sks || 2) / 4),
      dRate,
      mRate,
    ]);
    const label = r.status_kehadiran === 'TIDAK_HADIR' ? 1 : 0;
    labels.push(label);

    dosenHist.set(r.dosen_id, { total: dStat.total + 1, absent: dStat.absent + label });
    mkHist.set(r.mata_kuliah_id, { total: mStat.total + 1, absent: mStat.absent + label });
  }

  // Deterministic 80/20 split
  const splitIdx = Math.max(1, Math.floor(features.length * 0.8));
  const trainX = features.slice(0, splitIdx);
  const trainY = labels.slice(0, splitIdx);
  const testX = features.slice(splitIdx);
  const testY = labels.slice(splitIdx);

  const model = tf.sequential();
  model.add(tf.layers.dense({ units: 8, activation: 'relu', inputShape: [5] }));
  model.add(tf.layers.dense({ units: 4, activation: 'relu' }));
  model.add(tf.layers.dense({ units: 1, activation: 'sigmoid' }));

  model.compile({
    optimizer: tf.train.adam(0.05),
    loss: 'binaryCrossentropy',
    metrics: ['accuracy'],
  });

  const xsTrain = tf.tensor2d(trainX);
  const ysTrain = tf.tensor2d(trainY, [trainY.length, 1]);

  const history = await model.fit(xsTrain, ysTrain, {
    epochs: 35,
    batchSize: Math.min(8, trainX.length),
    verbose: 0,
  });

  const finalLoss = Number(
    (history.history.loss[history.history.loss.length - 1] as number).toFixed(4)
  );

  // Evaluate on test set
  const xsTest = tf.tensor2d(testX);
  const predsTensor = model.predict(xsTest) as tf.Tensor;
  const predVals = Array.from(await predsTensor.data());

  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  for (let i = 0; i < testY.length; i++) {
    const p = predVals[i] >= 0.5 ? 1 : 0;
    const y = testY[i];
    if (p === 1 && y === 1) tp++;
    else if (p === 1 && y === 0) fp++;
    else if (p === 0 && y === 0) tn++;
    else fn++;
  }

  const accuracy = testY.length > 0 ? Number((((tp + tn) / testY.length) * 100).toFixed(1)) : 0;
  const precision = tp + fp > 0 ? Number(((tp / (tp + fp)) * 100).toFixed(1)) : 100;
  const recall = tp + fn > 0 ? Number(((tp / (tp + fn)) * 100).toFixed(1)) : 100;

  const logCount = (db.prepare('SELECT COUNT(*) AS c FROM ai_training_logs').get() as { c: number }).c;
  const modelVersion = `v1.0.${logCount + 1}`;

  db.prepare(
    `INSERT INTO ai_training_logs (model_name, model_version, algorithm, sample_count, accuracy, precision_score, recall_score, loss, metrics_json, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    'LecturerAbsenceClassifier',
    modelVersion,
    'TensorFlow.js Sequential MLP (5-8-4-1)',
    rows.length,
    accuracy,
    precision,
    recall,
    finalLoss,
    JSON.stringify({
      train_samples: trainX.length,
      test_samples: testX.length,
      confusion_matrix: { tp, fp, tn, fn },
      epochs: 35,
    }),
    'TRAINED'
  );

  // Predict risk for each active roster
  const activeRosters = db
    .prepare(
      `SELECT r.id, r.dosen_id, r.mata_kuliah_id, r.hari, r.jam_mulai, r.sks
       FROM roster r
       WHERE r.status_aktif = 1`
    )
    .all() as Array<{
    id: number;
    dosen_id: number;
    mata_kuliah_id: number;
    hari: string;
    jam_mulai: string;
    sks: number;
  }>;

  db.prepare('DELETE FROM ai_predictions').run();

  for (const r of activeRosters) {
    const dStat = dosenHist.get(r.dosen_id) || { total: 0, absent: 0 };
    const mStat = mkHist.get(r.mata_kuliah_id) || { total: 0, absent: 0 };
    const dRate = dStat.total > 0 ? dStat.absent / dStat.total : 0.1;
    const mRate = mStat.total > 0 ? mStat.absent / mStat.total : 0.1;

    const feat = [encodeDay(r.hari), encodeHour(r.jam_mulai), Math.min(1, r.sks / 4), dRate, mRate];
    const pTensor = model.predict(tf.tensor2d([feat])) as tf.Tensor;
    const prob = Number((await pTensor.data())[0].toFixed(4));
    pTensor.dispose();

    const label = prob >= 0.55 ? 'RISIKO_TINGGI' : prob >= 0.3 ? 'RISIKO_SEDANG' : 'RISIKO_RENDAH';
    const confidence = Number((Math.max(prob, 1 - prob) * 100).toFixed(1));

    db.prepare(
      `INSERT INTO ai_predictions (dosen_id, mata_kuliah_id, model_version, risk_score, predicted_label, confidence, features_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      r.dosen_id,
      r.mata_kuliah_id,
      modelVersion,
      Number((prob * 100).toFixed(1)),
      label,
      confidence,
      JSON.stringify({
        hari: r.hari,
        jam_mulai: r.jam_mulai,
        dosen_absence_rate: Number((dRate * 100).toFixed(1)),
      })
    );
  }

  xsTrain.dispose();
  ysTrain.dispose();
  xsTest.dispose();
  predsTensor.dispose();
  model.dispose();

  return getAnalyticsOverview();
}
