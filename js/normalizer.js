/**
 * Motor de Reglas de Negocio y Normalización de Datos — ITVEC (SRS Sección 3 y RF-08)
 */
(function (global) {
  'use strict';

  const ITVEC = (global.ITVEC = global.ITVEC || {});

  const SEMESTER_CATALOG = [
    { num: 1, label: '1° Semestre', periodo: '2024-2' },
    { num: 2, label: '2° Semestre', periodo: '2025-1' },
    { num: 3, label: '3° Semestre', periodo: '2025-2' },
    { num: 4, label: '4° Semestre', periodo: '2026-1' },
    { num: 5, label: '5° Semestre', periodo: '2026-2' },
    { num: 6, label: '6° Semestre', periodo: '2027-1' },
  ];

  const PERIOD_TO_SEMESTER = Object.fromEntries(
    SEMESTER_CATALOG.map((item) => [item.periodo, item])
  );

  const SENSITIVE_FIELD_PATTERNS = [
    /pago/i,
    /puntualidad/i,
    /cartera/i,
    /saldo/i,
    /deuda/i,
    /mora/i,
  ];

  function normalizeCedula(rawCedula) {
    return String(rawCedula ?? '')
      .replace(/[^\d]/g, '')
      .trim();
  }

  function parseGrade(rawGrade) {
    if (rawGrade === null || rawGrade === undefined) return null;
    if (typeof rawGrade === 'number') {
      return Number.isFinite(rawGrade) ? Math.round(rawGrade * 100) / 100 : null;
    }

    let cleaned = String(rawGrade).trim();
    if (!cleaned || /^(n\/a|na|-|--|sin nota|null)$/i.test(cleaned)) {
      return null;
    }

    cleaned = cleaned.replace(/\s*\|\s*/g, '.');
    cleaned = cleaned.replace(',', '.');
    cleaned = cleaned.replace(/[^0-9.]/g, '');

    const parsed = Number.parseFloat(cleaned);
    if (!Number.isFinite(parsed)) return null;

    const bounded = Math.min(5, Math.max(0, parsed));
    return Math.round(bounded * 100) / 100;
  }

  function parseAttendance(rawAttendance) {
    if (rawAttendance === null || rawAttendance === undefined) return null;
    if (typeof rawAttendance === 'number') {
      return Number.isFinite(rawAttendance) ? Math.round(rawAttendance * 10) / 10 : null;
    }
    const cleaned = String(rawAttendance).replace('%', '').replace(',', '.').trim();
    if (!cleaned || /^(n\/a|na|-|--)$/i.test(cleaned)) return null;
    const parsed = Number.parseFloat(cleaned);
    if (!Number.isFinite(parsed)) return null;
    return Math.min(100, Math.max(0, Math.round(parsed * 10) / 10));
  }

  function resolveSemesterInfo(rawSemester, rawPeriod) {
    const periodStr = String(rawPeriod ?? '').trim();
    if (PERIOD_TO_SEMESTER[periodStr]) {
      return PERIOD_TO_SEMESTER[periodStr];
    }

    const semMatch = String(rawSemester ?? '').match(/([1-6])/);
    if (semMatch) {
      const num = Number.parseInt(semMatch[1], 10);
      const found = SEMESTER_CATALOG.find((s) => s.num === num);
      if (found) return found;
    }

    return {
      num: 0,
      label: String(rawSemester || 'Sin semestre'),
      periodo: periodStr || 'N/A',
    };
  }

  function pickCanonicalName(names) {
    const unique = [
      ...new Set(names.map((n) => String(n || '').replace(/\s+/g, ' ').trim()).filter(Boolean)),
    ];
    if (unique.length === 0) return 'Estudiante ITVEC';

    return unique.sort((a, b) => {
      const wordsDiff = b.split(' ').length - a.split(' ').length;
      if (wordsDiff !== 0) return wordsDiff;

      const accentScore = (s) => (s.match(/[áéíóúÁÉÍÓÚñÑ]/g) || []).length;
      const accentDiff = accentScore(b) - accentScore(a);
      if (accentDiff !== 0) return accentDiff;

      return b.length - a.length;
    })[0];
  }

  function stripSensitiveFields(record) {
    const safe = {};
    for (const [key, value] of Object.entries(record)) {
      if (!SENSITIVE_FIELD_PATTERNS.some((pattern) => pattern.test(key))) {
        safe[key] = value;
      }
    }
    return safe;
  }

  function normalizeAcademicDataset(rawRows) {
    const audit = {
      inputRows: rawRows.length,
      duplicatesRemoved: 0,
      sensitiveFieldsStripped: 0,
      namesUnified: [],
      gradesStandardized: 0,
    };

    const namesByCedula = new Map();
    for (const row of rawRows) {
      const cedula = normalizeCedula(row.cedula ?? row.CEDULA ?? row['CÉDULA']);
      if (!cedula) continue;
      const nombre = String(row.nombre ?? row.NOMBRE ?? '').trim();
      if (!namesByCedula.has(cedula)) namesByCedula.set(cedula, new Set());
      if (nombre) namesByCedula.get(cedula).add(nombre);
    }

    const canonicalNameByCedula = new Map();
    for (const [cedula, nameSet] of namesByCedula.entries()) {
      const list = [...nameSet];
      const canonical = pickCanonicalName(list);
      canonicalNameByCedula.set(cedula, canonical);
      if (list.length > 1) {
        audit.namesUnified.push({ cedula, variants: list, canonical });
      }
    }

    const seenKeys = new Set();
    const normalizedRecords = [];

    for (const rawRow of rawRows) {
      const originalKeys = Object.keys(rawRow);
      const safeRow = stripSensitiveFields(rawRow);
      audit.sensitiveFieldsStripped += originalKeys.length - Object.keys(safeRow).length;

      const cedula = normalizeCedula(safeRow.cedula ?? safeRow.CEDULA ?? safeRow['CÉDULA']);
      if (!cedula) continue;

      const semInfo = resolveSemesterInfo(
        safeRow.semestre ?? safeRow.SEMESTRE,
        safeRow.periodo ?? safeRow.PERIODO
      );
      const materia = String(safeRow.materia ?? safeRow.MATERIA ?? '').replace(/\s+/g, ' ').trim();
      const rawCurso = String(safeRow.curso ?? safeRow.CURSO ?? safeRow['CURSÓ'] ?? 'SI')
        .trim()
        .toUpperCase();
      const curso = rawCurso === 'NO' ? 'NO' : 'SI';

      const rawNota = safeRow.nota ?? safeRow.calificacion ?? safeRow.CALIFICACION;
      if (typeof rawNota === 'string' && (rawNota.includes('|') || rawNota.includes(','))) {
        audit.gradesStandardized += 1;
      }

      let calificacion = parseGrade(rawNota);
      if (curso === 'NO' && calificacion === null) {
        calificacion = null;
      }

      const asistencia = parseAttendance(safeRow.asistencia ?? safeRow.ASISTENCIA);

      let estado = String(safeRow.estado ?? safeRow.ESTADO ?? '').trim().toUpperCase();
      if (!estado) {
        if (curso === 'NO') {
          estado = 'NO CURSÓ';
        } else if (calificacion !== null) {
          estado = calificacion >= 3.0 ? 'APROBÓ' : 'REPROBÓ';
        } else {
          estado = 'NO CURSÓ';
        }
      } else if (estado === 'APROBO') {
        estado = 'APROBÓ';
      } else if (estado === 'REPROBO') {
        estado = 'REPROBÓ';
      } else if (estado === 'NO CURSO') {
        estado = 'NO CURSÓ';
      }

      const rankingRaw = safeRow.ranking_semestre ?? safeRow.ranking ?? safeRow.puesto;
      const rankingSemestre =
        rankingRaw !== null && rankingRaw !== undefined && rankingRaw !== ''
          ? Number.parseInt(rankingRaw, 10)
          : null;

      const dedupKey = [
        cedula,
        semInfo.num,
        semInfo.periodo,
        materia.toLowerCase(),
        curso,
        calificacion ?? 'null',
        asistencia ?? 'null',
        estado,
      ].join('::');

      if (seenKeys.has(dedupKey)) {
        audit.duplicatesRemoved += 1;
        continue;
      }
      seenKeys.add(dedupKey);

      normalizedRecords.push({
        id: `${cedula}-${semInfo.num}-${normalizedRecords.length + 1}`,
        cedula,
        semestreNum: semInfo.num,
        semestreLabel: semInfo.label,
        periodo: semInfo.periodo,
        materia,
        curso,
        calificacion,
        asistencia,
        estado,
        rankingSemestre: Number.isFinite(rankingSemestre) ? rankingSemestre : null,
      });
    }

    normalizedRecords.sort((a, b) => {
      if (a.semestreNum !== b.semestreNum) return a.semestreNum - b.semestreNum;
      return a.materia.localeCompare(b.materia, 'es');
    });

    const studentsMap = new Map();
    for (const rec of normalizedRecords) {
      if (!studentsMap.has(rec.cedula)) {
        studentsMap.set(rec.cedula, {
          cedula: rec.cedula,
          nombreCompleto: canonicalNameByCedula.get(rec.cedula) || 'Estudiante ITVEC',
          semestreActualNum: rec.semestreNum,
          semestreActualLabel: rec.semestreLabel,
          periodoActual: rec.periodo,
        });
      } else {
        const stu = studentsMap.get(rec.cedula);
        if (rec.semestreNum > stu.semestreActualNum) {
          stu.semestreActualNum = rec.semestreNum;
          stu.semestreActualLabel = rec.semestreLabel;
          stu.periodoActual = rec.periodo;
        }
      }
    }

    return {
      students: [...studentsMap.values()],
      records: normalizedRecords,
      audit,
    };
  }

  function computeKpis(records) {
    const graded = records.filter(
      (r) => !(r.curso === 'NO' && r.calificacion === null) && typeof r.calificacion === 'number'
    );
    const avgGrade =
      graded.length > 0
        ? graded.reduce((sum, r) => sum + r.calificacion, 0) / graded.length
        : null;

    const withAttendance = records.filter((r) => typeof r.asistencia === 'number');
    const avgAttendance =
      withAttendance.length > 0
        ? withAttendance.reduce((sum, r) => sum + r.asistencia, 0) / withAttendance.length
        : null;

    // Incluye materias con CURSÓ=SI o con calificación registrada (ej. registros de 4° sem con nota)
    const cursadas = records.filter(
      (r) => r.curso === 'SI' || typeof r.calificacion === 'number'
    ).length;
    const aprobadas = records.filter((r) => r.estado === 'APROBÓ').length;
    const reprobadas = records.filter((r) => r.estado === 'REPROBÓ').length;
    const noCursadas = records.filter((r) => r.estado === 'NO CURSÓ').length;

    const uniqueSemesters = [...new Set(records.map((r) => r.semestreNum))];
    let ranking = null;
    let rankingContext = 'No aplica en vista combinada';

    if (uniqueSemesters.length === 1) {
      const found = records.find((r) => typeof r.rankingSemestre === 'number');
      if (found) {
        ranking = found.rankingSemestre;
        rankingContext = `${found.semestreLabel} (${found.periodo})`;
      } else {
        rankingContext = 'Sin ranking registrado en este semestre';
      }
    } else if (uniqueSemesters.length > 1) {
      const rankedRecs = records.filter((r) => typeof r.rankingSemestre === 'number');
      if (rankedRecs.length > 0) {
        const latestRankedSem = Math.max(...rankedRecs.map((r) => r.semestreNum));
        const latestRec = rankedRecs.find((r) => r.semestreNum === latestRankedSem);
        if (latestRec) {
          ranking = latestRec.rankingSemestre;
          rankingContext = `Último ranking (${latestRec.semestreLabel})`;
        }
      } else {
        rankingContext = 'Sin ranking registrado';
      }
    }

    let estadoAcademico = 'Activo';
    if (avgGrade !== null) {
      if (avgGrade >= 4.5 && reprobadas === 0) estadoAcademico = 'Sobresaliente';
      else if (avgGrade >= 3.8 && reprobadas === 0) estadoAcademico = 'Buen Rendimiento';
      else if (reprobadas > 0) estadoAcademico = 'En Seguimiento';
      else estadoAcademico = 'Regular';
    }

    return {
      avgGrade,
      avgAttendance,
      aprobadas,
      cursadas,
      reprobadas,
      noCursadas,
      totalRegistros: records.length,
      ranking,
      rankingContext,
      estadoAcademico,
    };
  }

  ITVEC.normalizer = {
    SEMESTER_CATALOG,
    normalizeCedula,
    parseGrade,
    parseAttendance,
    resolveSemesterInfo,
    pickCanonicalName,
    stripSensitiveFields,
    normalizeAcademicDataset,
    computeKpis,
  };
})(window);
