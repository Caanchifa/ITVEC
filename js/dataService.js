/**
 * Capa de Servicio de Datos y Autenticación — Portal Académico ITVEC
 *
 * Funcionalidades:
 * - Usuarios creados con número de cédula (28 estudiantes reales de ITVEC).
 * - Primer ingreso: contraseña inicial temporal = número de cédula, con cambio
 *   obligatorio de contraseña al iniciar sesión por primera vez.
 * - Soporta modo local ('demo', con hash SHA-256 en localStorage) y modo producción
 *   ('supabase', usando Supabase Auth + user_metadata.must_change_password + RLS).
 */
(function (global) {
  'use strict';

  const ITVEC = (global.ITVEC = global.ITVEC || {});
  const { normalizeAcademicDataset, normalizeCedula } = ITVEC.normalizer;
  const { DEMO_CREDENTIALS = [], RAW_DEMO_RECORDS = [] } = ITVEC.mockData || {};

  const APP_CONFIG = {
    MODE: 'supabase', // 'demo' | 'supabase'
    SUPABASE_URL: 'https://fykmybnkfaamecglrffn.supabase.co',
    SUPABASE_ANON_KEY: 'sb_publishable_7EjOGzJegMGiZQCA7FFz9A_L6pegXFf',
    SUPABASE_EMAIL_DOMAIN: 'estudiantes.itvec.edu.co',
  };

  const SESSION_KEY = 'itvec_portal_session_v2';
  const AUTH_STORE_KEY = 'itvec_local_auth_store_v1';

  const REAL_DATASET = global.ITVEC.realData || null;
  const activeLocalDataset =
    APP_CONFIG.MODE === 'demo'
      ? REAL_DATASET || normalizeAcademicDataset(RAW_DEMO_RECORDS)
      : { students: [], records: [], audit: null };

  const REAL_DEMO_HINTS = [
    {
      cedula: '1381828',
      hint: 'Virginia Quintero · Puesto #1 en 5° sem',
    },
    {
      cedula: '1013258148',
      hint: 'Isabella Sanchez · 100% asistencia 5° sem',
    },
    {
      cedula: '1070926200',
      hint: 'Darney Roberto González · seguimiento académico',
    },
  ];

  let supabaseClient = null;
  const privateMediaCache = new Map();

  function clearPrivateMediaCache() {
    privateMediaCache.clear();
  }

  /**
   * Obtiene recursos multimedia privados (fotos de perfil y firmas oficiales)
   * exclusivamente tras autenticación mediante la RPC `get_medios_privados`.
   */
  async function fetchPrivateMedia(keys) {
    const cleanKeys = [...new Set((keys || []).map((k) => String(k || '').trim()).filter(Boolean))];
    const result = {};
    if (cleanKeys.length === 0) return result;

    const missing = [];
    for (const k of cleanKeys) {
      if (privateMediaCache.has(k)) {
        const cached = privateMediaCache.get(k);
        if (cached) result[k] = cached;
      } else {
        missing.push(k);
      }
    }

    if (missing.length === 0) return result;

    if (APP_CONFIG.MODE === 'supabase') {
      try {
        const client = getSupabaseClient();
        const { data, error } = await client.rpc('get_medios_privados', { p_claves: missing });
        if (!error && Array.isArray(data)) {
          const foundSet = new Set();
          for (const row of data) {
            const entry = {
              clave: row.clave,
              mimeType: row.mime_type,
              width: row.width ? Number(row.width) : null,
              height: row.height ? Number(row.height) : null,
              dataUrl: row.data_url,
            };
            privateMediaCache.set(row.clave, entry);
            result[row.clave] = entry;
            foundSet.add(row.clave);
          }
          for (const k of missing) {
            if (!foundSet.has(k)) {
              privateMediaCache.set(k, null);
            }
          }
        }
      } catch {
        // Si falla red o sesión expirada, no romper la vista (muestra iniciales)
      }
      return result;
    }

    // Modo local / demo: fallback a archivos locales de trabajo
    for (const k of missing) {
      if (k.startsWith('foto:')) {
        const code = k.slice(5);
        const entry = { clave: k, mimeType: 'image/jpeg', width: null, height: null, dataUrl: `./assets/fotos/${encodeURIComponent(code)}.jpg` };
        privateMediaCache.set(k, entry);
        result[k] = entry;
      } else if (k === 'firma-director' || k === 'firma-coord') {
        const entry = { clave: k, mimeType: 'image/png', width: null, height: null, dataUrl: `./assets/${k}.png` };
        privateMediaCache.set(k, entry);
        result[k] = entry;
      }
    }
    return result;
  }

  async function fetchPrivatePhoto(cedula) {
    const clean = String(cedula || '').trim();
    if (!clean) return null;
    const key = `foto:${clean}`;
    const map = await fetchPrivateMedia([key]);
    return map[key]?.dataUrl || null;
  }

  async function fetchPrivateSignatures() {
    const map = await fetchPrivateMedia(['firma-director', 'firma-coord']);
    const dir = map['firma-director'];
    const coord = map['firma-coord'];
    return {
      director: {
        name: 'Camilo A. Chinchilla F.',
        title: 'DIRECTOR ITVEC',
        dataUrl: dir?.dataUrl || null,
        width: dir?.width || 936,
        height: dir?.height || 116,
      },
      coord: {
        name: 'Camila Yepes H.',
        title: 'COORDINACIÓN ACADÉMICA ITVEC',
        dataUrl: coord?.dataUrl || null,
        width: coord?.width || 816,
        height: coord?.height || 144,
      },
    };
  }

  function getSupabaseClient() {
    if (supabaseClient) return supabaseClient;
    if (!global.supabase || !APP_CONFIG.SUPABASE_URL || !APP_CONFIG.SUPABASE_ANON_KEY) {
      throw new Error(
        'Supabase no está configurado. Verifica SUPABASE_URL, SUPABASE_ANON_KEY y el script de @supabase/supabase-js.'
      );
    }
    supabaseClient = global.supabase.createClient(
      APP_CONFIG.SUPABASE_URL,
      APP_CONFIG.SUPABASE_ANON_KEY
    );
    return supabaseClient;
  }

  /**
   * Hash determinístico SHA-256 (con fallback ligero si crypto.subtle no está disponible en file://).
   */
  async function hashPassword(cedula, password) {
    const input = `itvec::${cedula}::${password}`;
    if (global.crypto && global.crypto.subtle && typeof TextEncoder !== 'undefined') {
      const buf = new TextEncoder().encode(input);
      const digest = await global.crypto.subtle.digest('SHA-256', buf);
      return [...new Uint8Array(digest)]
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    // Fallback determinístico para contextos sin WebCrypto (ej. file:// en navegadores antiguos)
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < input.length; i += 1) {
      const ch = input.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    return `fb_${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}`;
  }

  function loadLocalAuthStore() {
    try {
      const raw = localStorage.getItem(AUTH_STORE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveLocalAuthStore(store) {
    try {
      localStorage.setItem(AUTH_STORE_KEY, JSON.stringify(store));
    } catch {
      // Ignora si localStorage está restringido
    }
  }

  function hasCustomLocalPassword(cedula) {
    const store = loadLocalAuthStore();
    return Boolean(store[cedula] && store[cedula].passwordHash && !store[cedula].mustChangePassword);
  }

  function resetAllLocalPasswords() {
    try {
      localStorage.removeItem(AUTH_STORE_KEY);
    } catch {
      // Ignora si localStorage está restringido
    }
  }

  /**
   * Valida reglas de seguridad de la nueva contraseña.
   */
  function validateNewPassword(cedula, newPassword, confirmPassword) {
    const cleanCedula = normalizeCedula(cedula);
    const pwd = String(newPassword || '');
    const confirm = String(confirmPassword || '');

    const checks = {
      minLength: pwd.length >= 8,
      alphanum: /[a-zA-Z]/.test(pwd) && /\d/.test(pwd),
      notCedula: pwd.trim() !== '' && normalizeCedula(pwd) !== cleanCedula && pwd.trim() !== cleanCedula,
      matches: pwd.length > 0 && pwd === confirm,
    };

    const valid = checks.minLength && checks.alphanum && checks.notCedula && checks.matches;
    return { valid, checks };
  }

  async function fetchAllGradesForAdmin() {
    if (APP_CONFIG.MODE === 'supabase') {
      const client = getSupabaseClient();
      const { data, error } = await client
        .from('calificaciones')
        .select('*')
        .order('semestre_num', { ascending: true })
        .order('materia', { ascending: true });

      if (error || !data) {
        throw new Error('No fue posible cargar el consolidado del curso.');
      }

      return data.map((r) => ({
        id: r.id,
        cedula: r.cedula,
        semestreNum: r.semestre_num,
        semestreLabel: r.semestre_label,
        periodo: r.periodo,
        materia: r.materia,
        curso: r.curso,
        calificacion: r.calificacion !== null ? Number(r.calificacion) : null,
        asistencia: r.asistencia_pct !== null ? Number(r.asistencia_pct) : null,
        estado: r.estado,
        rankingSemestre: r.ranking_semestre,
        rankingAsistencia: r.ranking_asistencia ?? null,
        habilito: r.habilito ?? null,
      }));
    }
    return activeLocalDataset.records || [];
  }

  async function fetchAllStudentsForAdmin() {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('estudiantes')
      .select('*')
      .order('nombre_completo', { ascending: true });

    if (error || !data) {
      throw new Error(
        'No fue posible listar los estudiantes. Verifica que ejecutaste supabase/add_admin_rls.sql en Supabase.'
      );
    }

    return data.map((student) => ({
      cedula: student.cedula,
      nombreCompleto: student.nombre_completo,
      semestreActualNum: student.semestre_actual_num,
      semestreActualLabel: student.semestre_actual_label,
      periodoActual: student.periodo_actual,
    }));
  }

  function mapEvaluationRow(r) {
    return {
      id: r.id,
      codigoAcceso: r.codigo_acceso ?? r.codigoAcceso,
      semestreNum: Number(r.semestre_num ?? r.semestreNum),
      semestreLabel: r.semestre_label ?? r.semestreLabel,
      periodo: r.periodo,
      materia: r.materia,
      materiaCalificaciones: r.materia_calificaciones ?? r.materiaCalificaciones ?? r.materia,
      tipo: r.tipo,
      preguntaOrden: Number(r.pregunta_orden ?? r.preguntaOrden ?? 1),
      pregunta: r.pregunta,
      promedio: Number(r.promedio),
    };
  }

  function mapTeacherRow(t) {
    return {
      codigoAcceso: t.codigo_acceso ?? t.codigoAcceso,
      nombreCompleto: t.nombre_completo ?? t.nombreCompleto,
      titulo: t.titulo || 'Docente ITVEC',
      esCodigoTemporal: Boolean(t.es_codigo_temporal ?? t.esCodigoTemporal),
    };
  }

  function formatBenchmarks(rows) {
    const byTipo = {};
    let globalAvg = null;
    for (const row of rows || []) {
      const val = row.promedio_institucional !== null ? Number(row.promedio_institucional) : null;
      if (row.tipo === 'PROMEDIO_GLOBAL') {
        globalAvg = val;
      } else if (row.tipo) {
        byTipo[row.tipo] = val;
      }
    }
    return { global: globalAvg, byTipo };
  }

  function mapImpactRow(r) {
    return {
      semestreNum: Number(r.semestre_num),
      periodo: r.periodo,
      materia: r.materia,
      totalEstudiantes: Number(r.total_estudiantes || 0),
      aprobados: Number(r.aprobados || 0),
      reprobados: Number(r.reprobados || 0),
      promedioGrupo: r.promedio_grupo !== null ? Number(r.promedio_grupo) : null,
      asistenciaPromedio: r.asistencia_promedio !== null ? Number(r.asistencia_promedio) : null,
    };
  }

  function mapCommentRow(r) {
    return {
      id: r.id,
      codigoAcceso: r.codigo_acceso ?? r.codigoAcceso,
      semestreNum: Number(r.semestre_num ?? r.semestreNum),
      periodo: r.periodo,
      materia: r.materia,
      categoria: r.categoria || 'gratitud',
      comentario: r.comentario,
    };
  }

  function formatQuestionBenchmarks(rows) {
    const byPregunta = {};
    for (const row of rows || []) {
      if (row.pregunta && row.promedio_institucional !== null) {
        byPregunta[String(row.pregunta).trim().toLowerCase()] = Number(row.promedio_institucional);
      }
    }
    return byPregunta;
  }

  function formatTeacherRanking(rows) {
    const out = { global: null, bySemester: {} };
    for (const row of rows || []) {
      const semNum = Number(row.semestre_num);
      const item = {
        rank: Number(row.puesto),
        total: Number(row.total_docentes),
        avg: row.promedio_docente !== null && row.promedio_docente !== undefined ? Number(row.promedio_docente) : null,
      };
      if (semNum === 0) out.global = item;
      else if (semNum > 0) out.bySemester[semNum] = item;
    }
    return out;
  }

  function formatStudentRanking(rows) {
    const out = { global: null, bySemester: {} };
    for (const row of rows || []) {
      const semNum = Number(row.semestre_num);
      const item = {
        rankGrade: row.puesto_calificacion !== null && row.puesto_calificacion !== undefined ? Number(row.puesto_calificacion) : null,
        rankAtt: row.puesto_asistencia !== null && row.puesto_asistencia !== undefined ? Number(row.puesto_asistencia) : null,
        total: Number(row.total_estudiantes),
      };
      if (semNum === 0) out.global = item;
      else if (semNum > 0) out.bySemester[semNum] = item;
    }
    return out;
  }

  function computeLocalTeacherRanking(allEvals, cleanCode) {
    const out = { global: null, bySemester: {} };
    const rankGroup = (list) => {
      const byCode = new Map();
      for (const e of list) {
        if (!byCode.has(e.codigoAcceso)) byCode.set(e.codigoAcceso, []);
        byCode.get(e.codigoAcceso).push(e.promedio);
      }
      const arr = [...byCode.entries()]
        .map(([code, vals]) => ({
          code,
          avg: Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)),
        }))
        .sort((a, b) => b.avg - a.avg);
      let prevAvg = null;
      let prevRank = 0;
      arr.forEach((item, idx) => {
        item.rank = prevAvg !== null && item.avg === prevAvg ? prevRank : idx + 1;
        prevAvg = item.avg;
        prevRank = item.rank;
      });
      const mine = arr.find((x) => x.code === cleanCode);
      return mine ? { rank: mine.rank, total: arr.length, avg: mine.avg } : null;
    };

    out.global = rankGroup(allEvals);
    const sems = [...new Set(allEvals.filter((e) => e.codigoAcceso === cleanCode).map((e) => e.semestreNum))];
    for (const sem of sems) {
      const res = rankGroup(allEvals.filter((e) => e.semestreNum === sem));
      if (res) out.bySemester[sem] = res;
    }
    return out;
  }

  function computeLocalStudentRanking(allRecords, cedula) {
    const out = { global: null, bySemester: {} };
    const graded = (allRecords || []).filter(
      (r) => r.semestreNum <= 5 && (r.curso === 'SI' || typeof r.calificacion === 'number') && typeof r.calificacion === 'number'
    );
    const rankCohort = (list, useStored) => {
      const byCed = new Map();
      for (const r of list) {
        if (!byCed.has(r.cedula)) byCed.set(r.cedula, []);
        byCed.get(r.cedula).push(r);
      }
      const rows = [...byCed.entries()].map(([ced, recs]) => {
        const avgG = Number((recs.reduce((s, x) => s + x.calificacion, 0) / recs.length).toFixed(2));
        const attRecs = recs.filter((x) => typeof x.asistencia === 'number');
        const avgA = attRecs.length ? Number((attRecs.reduce((s, x) => s + x.asistencia, 0) / attRecs.length).toFixed(2)) : null;
        const storedG = useStored ? recs.find((x) => typeof x.rankingSemestre === 'number')?.rankingSemestre ?? null : null;
        const storedA = useStored ? recs.find((x) => typeof x.rankingAsistencia === 'number')?.rankingAsistencia ?? null : null;
        return { ced, avgG, avgA, storedG, storedA };
      });
      const byG = [...rows].sort((a, b) => b.avgG - a.avgG);
      let pVal = null;
      let pRank = 0;
      byG.forEach((x, idx) => {
        x.calcG = pVal !== null && x.avgG === pVal ? pRank : idx + 1;
        pVal = x.avgG;
        pRank = x.calcG;
      });
      const byA = [...rows].filter((x) => x.avgA !== null).sort((a, b) => b.avgA - a.avgA);
      pVal = null;
      pRank = 0;
      byA.forEach((x, idx) => {
        x.calcA = pVal !== null && x.avgA === pVal ? pRank : idx + 1;
        pVal = x.avgA;
        pRank = x.calcA;
      });
      const mine = rows.find((x) => x.ced === cedula);
      if (!mine) return null;
      return {
        rankGrade: mine.storedG ?? mine.calcG ?? null,
        rankAtt: mine.storedA ?? mine.calcA ?? null,
        total: rows.length,
      };
    };

    out.global = rankCohort(graded, false);
    const mySems = [...new Set(graded.filter((r) => r.cedula === cedula).map((r) => r.semestreNum))];
    for (const sem of mySems) {
      const res = rankCohort(graded.filter((r) => r.semestreNum === sem), true);
      if (res) out.bySemester[sem] = res;
    }
    return out;
  }

  /**
   * Obtiene los promedios anónimos de la cohorte por asignatura y semestre (E1).
   */
  async function fetchCohortSubjectAverages() {
    if (APP_CONFIG.MODE === 'supabase') {
      const client = getSupabaseClient();
      const { data, error } = await client.rpc('get_promedios_cohorte_materias');
      if (error || !data) return [];
      return data.map((r) => ({
        semestreNum: Number(r.semestre_num),
        periodo: r.periodo,
        materia: r.materia,
        totalCursantes: Number(r.total_cursantes || 0),
        promedioGrupo: r.promedio_grupo !== null ? Number(r.promedio_grupo) : null,
        asistenciaGrupo: r.asistencia_grupo !== null ? Number(r.asistencia_grupo) : null,
      }));
    }

    const recs = activeLocalDataset.records || [];
    const buckets = new Map();
    for (const r of recs) {
      if (typeof r.calificacion !== 'number') continue;
      const key = `${r.semestreNum}||${r.materia.toUpperCase().trim()}`;
      if (!buckets.has(key)) {
        buckets.set(key, { semestreNum: r.semestreNum, periodo: r.periodo, materia: r.materia, grades: [], atts: [] });
      }
      const b = buckets.get(key);
      b.grades.push(r.calificacion);
      if (typeof r.asistencia === 'number') b.atts.push(r.asistencia);
    }
    return [...buckets.values()].map((b) => ({
      semestreNum: b.semestreNum,
      periodo: b.periodo,
      materia: b.materia,
      totalCursantes: b.grades.length,
      promedioGrupo: Number((b.grades.reduce((x, y) => x + y, 0) / b.grades.length).toFixed(2)),
      asistenciaGrupo: b.atts.length
        ? Number((b.atts.reduce((x, y) => x + y, 0) / b.atts.length).toFixed(1))
        : null,
    }));
  }

  /**
   * Carga el perfil, evaluaciones, benchmark institucional, benchmark por pregunta,
   * impacto de grupo y comentarios anónimos para un profesor.
   */
  async function fetchTeacherBundle(codigoAcceso) {
    const cleanCode = normalizeCedula(codigoAcceso);

    if (APP_CONFIG.MODE === 'supabase') {
      const client = getSupabaseClient();
      const [
        { data: prof, error: errProf },
        { data: evals, error: errEvals },
        benchResp,
        qBenchResp,
        impactResp,
        commentsResp,
        rankResp,
      ] = await Promise.all([
        client.from('profesores').select('*').eq('codigo_acceso', cleanCode).single(),
        client
          .from('evaluaciones_profesores')
          .select('*')
          .eq('codigo_acceso', cleanCode)
          .order('semestre_num', { ascending: true })
          .order('materia', { ascending: true })
          .order('pregunta_orden', { ascending: true }),
        client.rpc('get_benchmark_docente', { p_semestre_num: null }),
        client.rpc('get_benchmark_preguntas_docente', { p_semestre_num: null }),
        client.rpc('get_impacto_materias_profesor', { p_codigo_acceso: cleanCode }),
        client
          .from('comentarios_profesores')
          .select('*')
          .eq('codigo_acceso', cleanCode)
          .order('semestre_num', { ascending: false })
          .order('id', { ascending: true }),
        client.rpc('get_ranking_docente', { p_codigo_acceso: cleanCode }),
      ]);

      if (errProf || !prof) {
        throw new Error('No se encontró el perfil docente asociado a este código de acceso.');
      }
      if (errEvals) {
        throw new Error('No fue posible cargar las evaluaciones del docente.');
      }

      return {
        teacher: mapTeacherRow(prof),
        evaluations: (evals || []).map(mapEvaluationRow),
        benchmarks: benchResp.error ? { global: null, byTipo: {} } : formatBenchmarks(benchResp.data),
        questionBenchmarks: qBenchResp.error ? {} : formatQuestionBenchmarks(qBenchResp.data),
        courseImpacts: impactResp.error ? [] : (impactResp.data || []).map(mapImpactRow),
        comments: commentsResp.error ? [] : (commentsResp.data || []).map(mapCommentRow),
        ranking: rankResp.error ? { global: null, bySemester: {} } : formatTeacherRanking(rankResp.data),
      };
    }

    const localTeachers = global.ITVEC?.realTeachersData;
    if (!localTeachers) {
      throw new Error('No hay datos docentes locales cargados.');
    }
    const prof = localTeachers.teachers.find((t) => t.codigoAcceso === cleanCode);
    if (!prof) {
      throw new Error('No se encontró el perfil docente para este código.');
    }
    const evals = localTeachers.evaluations.filter((e) => e.codigoAcceso === cleanCode).map(mapEvaluationRow);
    const allEvals = localTeachers.evaluations.map(mapEvaluationRow);
    const byTipo = {};
    const buckets = {};
    const qBuckets = {};
    for (const e of allEvals) {
      if (!buckets[e.tipo]) buckets[e.tipo] = [];
      buckets[e.tipo].push(e.promedio);
      const qk = String(e.pregunta).trim().toLowerCase();
      if (!qBuckets[qk]) qBuckets[qk] = [];
      qBuckets[qk].push(e.promedio);
    }
    Object.keys(buckets).forEach((k) => {
      byTipo[k] = Number((buckets[k].reduce((a, b) => a + b, 0) / buckets[k].length).toFixed(2));
    });
    const questionBenchmarks = {};
    Object.keys(qBuckets).forEach((k) => {
      questionBenchmarks[k] = Number((qBuckets[k].reduce((a, b) => a + b, 0) / qBuckets[k].length).toFixed(2));
    });
    const globalAvg =
      allEvals.length > 0
        ? Number((allEvals.reduce((a, b) => a + b.promedio, 0) / allEvals.length).toFixed(2))
        : null;
    const comments = (localTeachers.comments || [])
      .filter((c) => c.codigoAcceso === cleanCode)
      .map(mapCommentRow);

    return {
      teacher: mapTeacherRow(prof),
      evaluations: evals,
      benchmarks: { global: globalAvg, byTipo },
      questionBenchmarks,
      courseImpacts: [],
      comments,
      ranking: computeLocalTeacherRanking(allEvals, cleanCode),
    };
  }

  /**
   * Carga todos los profesores y sus evaluaciones (solo disponible para cuentas Administrador).
   */
  async function fetchAllTeachersDataForAdmin() {
    if (APP_CONFIG.MODE === 'supabase') {
      const client = getSupabaseClient();
      const [{ data: profs, error: errP }, { data: evals, error: errE }, benchResp] =
        await Promise.all([
          client.from('profesores').select('*').order('nombre_completo', { ascending: true }),
          client
            .from('evaluaciones_profesores')
            .select('*')
            .order('semestre_num', { ascending: true })
            .order('materia', { ascending: true })
            .order('pregunta_orden', { ascending: true }),
          client.rpc('get_benchmark_docente', { p_semestre_num: null }),
        ]);

      if (errP || errE) {
        throw new Error(
          'No fue posible cargar el módulo de profesores. Verifica que ejecutaste supabase/instalar_modulo_profesores.sql en Supabase.'
        );
      }

      return {
        teachers: (profs || []).map(mapTeacherRow),
        evaluations: (evals || []).map(mapEvaluationRow),
        benchmarks: benchResp.error ? { global: null, byTipo: {} } : formatBenchmarks(benchResp.data),
      };
    }

    const localTeachers = global.ITVEC?.realTeachersData || { teachers: [], evaluations: [] };
    const evals = localTeachers.evaluations.map(mapEvaluationRow);
    const byTipo = {};
    const buckets = {};
    for (const e of evals) {
      if (!buckets[e.tipo]) buckets[e.tipo] = [];
      buckets[e.tipo].push(e.promedio);
    }
    Object.keys(buckets).forEach((k) => {
      byTipo[k] = Number((buckets[k].reduce((a, b) => a + b, 0) / buckets[k].length).toFixed(2));
    });
    const globalAvg =
      evals.length > 0
        ? Number((evals.reduce((a, b) => a + b.promedio, 0) / evals.length).toFixed(2))
        : null;

    return {
      teachers: localTeachers.teachers.map(mapTeacherRow),
      evaluations: evals,
      benchmarks: { global: globalAvg, byTipo },
    };
  }

  async function buildSupabaseSessionPayload(user, cedula) {
    const appRole = user?.app_metadata?.role || '';
    const isAdmin = appRole === 'admin';
    const isTeacher = appRole === 'profesor';
    const appMustChange = user?.app_metadata?.must_change_password;
    const mustChangePassword = isAdmin
      ? false
      : typeof appMustChange === 'boolean'
        ? appMustChange
        : Boolean(user?.user_metadata?.must_change_password);

    if (isAdmin) {
      const studentsList = await fetchAllStudentsForAdmin();
      if (studentsList.length === 0) {
        throw new Error('No hay estudiantes registrados en la base de datos.');
      }
      const firstBundle = await fetchStudentBundle(studentsList[0].cedula);
      return {
        ...firstBundle,
        role: 'admin',
        isAdmin: true,
        isTeacher: false,
        studentsList,
        authAccount: {
          cedula,
          nombreCompleto: user?.user_metadata?.nombre_completo || 'Administrador ITVEC',
        },
        mustChangePassword: false,
      };
    }

    // Si debe cambiar su contraseña inicial, no consultar tablas académicas bloqueadas por RLS aún
    if (mustChangePassword) {
      return {
        role: isTeacher ? 'profesor' : 'estudiante',
        isAdmin: false,
        isTeacher,
        student: null,
        records: [],
        studentsList: [],
        teacher: null,
        evaluations: [],
        benchmarks: { global: null, byTipo: {} },
        questionBenchmarks: {},
        courseImpacts: [],
        comments: [],
        ranking: { global: null, bySemester: {} },
        authAccount: {
          cedula,
          nombreCompleto:
            user?.user_metadata?.nombre_completo ||
            (isTeacher ? 'Docente ITVEC' : 'Estudiante ITVEC'),
        },
        mustChangePassword: true,
      };
    }

    if (isTeacher) {
      const teacherBundle = await fetchTeacherBundle(cedula);
      return {
        ...teacherBundle,
        role: 'profesor',
        isAdmin: false,
        isTeacher: true,
        student: null,
        records: [],
        studentsList: [],
        authAccount: {
          cedula: teacherBundle.teacher.codigoAcceso,
          nombreCompleto: teacherBundle.teacher.nombreCompleto,
        },
        mustChangePassword,
      };
    }

    const bundle = await fetchStudentBundle(cedula);
    return {
      ...bundle,
      role: 'estudiante',
      isAdmin: false,
      isTeacher: false,
      studentsList: [],
      authAccount: {
        cedula: bundle.student.cedula,
        nombreCompleto: bundle.student.nombreCompleto,
      },
      mustChangePassword,
    };
  }

  /**
   * Inicia sesión validando Cédula y Contraseña (RF-01).
   * Devuelve { student, records, isAdmin, studentsList, authAccount, mustChangePassword }.
   */
  async function loginStudent(rawCedula, password) {
    const cedula = normalizeCedula(rawCedula);
    if (!cedula || !password) {
      throw new Error('Por favor ingresa tu número de cédula y contraseña.');
    }

    if (APP_CONFIG.MODE === 'supabase') {
      const client = getSupabaseClient();
      const email = `${cedula}@${APP_CONFIG.SUPABASE_EMAIL_DOMAIN}`;
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || !data?.user) {
        console.warn('[ITVEC Supabase Auth]', error?.status, error?.message);
        if (error?.message && !/invalid login credentials/i.test(error.message)) {
          throw new Error(`Error de autenticación (${error.message}).`);
        }
        throw new Error('Cédula o contraseña incorrectas. Verifica tus credenciales.');
      }
      return buildSupabaseSessionPayload(data.user, cedula);
    }

    // Modo local con los 28 usuarios reales (o fallback demo)
    const studentExists = activeLocalDataset.students.some((s) => s.cedula === cedula);
    if (!studentExists) {
      throw new Error('No existe un usuario registrado con ese número de cédula.');
    }

    const store = loadLocalAuthStore();
    const userAuth = store[cedula];
    let mustChangePassword = false;

    if (userAuth && userAuth.passwordHash) {
      // Usuario ya personalizó su contraseña
      const enteredHash = await hashPassword(cedula, password);
      if (enteredHash !== userAuth.passwordHash) {
        throw new Error('Contraseña incorrecta. Ingresa la contraseña personal que creaste.');
      }
      mustChangePassword = Boolean(userAuth.mustChangePassword);
    } else {
      // Primer ingreso: contraseña inicial = número de cédula
      if (password.trim() !== cedula) {
        throw new Error(
          'Contraseña incorrecta. En tu primer ingreso debes usar tu mismo número de cédula.'
        );
      }
      mustChangePassword = true;
    }

    const bundle = await fetchStudentBundle(cedula);
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ cedula, mustChangePassword }));
    } catch {
      // Ignora si sessionStorage está restringido
    }
    return { ...bundle, mustChangePassword };
  }

  /**
   * Actualiza la contraseña del estudiante autenticado (primer ingreso o cambio voluntario).
   */
  async function changeStudentPassword(cedula, newPassword, confirmPassword) {
    const cleanCedula = normalizeCedula(cedula);
    const { valid, checks } = validateNewPassword(cleanCedula, newPassword, confirmPassword);
    if (!valid) {
      if (!checks.minLength) throw new Error('La nueva contraseña debe tener al menos 8 caracteres.');
      if (!checks.alphanum) throw new Error('Debe incluir al menos una letra y un número.');
      if (!checks.notCedula) throw new Error('La nueva contraseña no puede ser igual a tu número de cédula.');
      if (!checks.matches) throw new Error('Las contraseñas no coinciden.');
    }

    if (APP_CONFIG.MODE === 'supabase') {
      const client = getSupabaseClient();
      const { error } = await client.auth.updateUser({
        password: newPassword,
        data: { must_change_password: false },
      });
      if (error) {
        throw new Error(error.message || 'No fue posible actualizar tu contraseña en Supabase.');
      }
      const { error: finErr } = await client.rpc('finalizar_cambio_clave');
      if (finErr) {
        throw new Error(finErr.message || 'No fue posible confirmar el cambio de contraseña en el servidor.');
      }
      await client.auth.refreshSession();
      return true;
    }

    const store = loadLocalAuthStore();
    store[cleanCedula] = {
      passwordHash: await hashPassword(cleanCedula, newPassword),
      mustChangePassword: false,
      updatedAt: new Date().toISOString(),
    };
    saveLocalAuthStore(store);

    try {
      sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ cedula: cleanCedula, mustChangePassword: false })
      );
    } catch {
      // Ignora si sessionStorage está restringido
    }
    return true;
  }

  /**
   * Restaura sesión activa si existe.
   */
  async function restoreSession() {
    if (APP_CONFIG.MODE === 'supabase') {
      const client = getSupabaseClient();
      const { data } = await client.auth.getSession();
      const user = data?.session?.user;
      if (!user?.email) return null;
      const cedula = normalizeCedula(user.email.split('@')[0]);
      return buildSupabaseSessionPayload(user, cedula);
    }

    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (!saved) return null;
      const { cedula } = JSON.parse(saved);
      if (!cedula) return null;
      const bundle = await fetchStudentBundle(cedula);
      const mustChangePassword = !hasCustomLocalPassword(cedula);
      return { ...bundle, mustChangePassword };
    } catch {
      return null;
    }
  }

  /**
   * Cierra sesión de forma segura.
   */
  async function logoutStudent() {
    clearPrivateMediaCache();
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignora si sessionStorage está restringido
    }
    if (APP_CONFIG.MODE === 'supabase') {
      const client = getSupabaseClient();
      await client.auth.signOut();
    }
  }

  /**
   * Obtiene ÚNICAMENTE el perfil y calificaciones del estudiante autenticado (RF-08).
   */
  async function fetchStudentBundle(cedula) {
    if (APP_CONFIG.MODE === 'supabase') {
      const client = getSupabaseClient();
      const [{ data: student, error: errStu }, { data: rows, error: errRows }, rankResp] = await Promise.all([
        client.from('estudiantes').select('*').eq('cedula', cedula).single(),
        client
          .from('calificaciones')
          .select('*')
          .eq('cedula', cedula)
          .order('semestre_num', { ascending: true })
          .order('materia', { ascending: true }),
        client.rpc('get_ranking_estudiante', { p_cedula: cedula }),
      ]);

      if (errStu || !student) {
        throw new Error('No se encontró el perfil académico asociado a esta cédula.');
      }
      if (errRows) {
        throw new Error('No fue posible cargar las calificaciones.');
      }

      return {
        student: {
          cedula: student.cedula,
          nombreCompleto: student.nombre_completo,
          semestreActualNum: student.semestre_actual_num,
          semestreActualLabel: student.semestre_actual_label,
          periodoActual: student.periodo_actual,
        },
        records: rows.map((r) => ({
          id: r.id,
          cedula: r.cedula,
          semestreNum: r.semestre_num,
          semestreLabel: r.semestre_label,
          periodo: r.periodo,
          materia: r.materia,
          curso: r.curso,
          calificacion: r.calificacion !== null ? Number(r.calificacion) : null,
          asistencia: r.asistencia_pct !== null ? Number(r.asistencia_pct) : null,
          estado: r.estado,
          rankingSemestre: r.ranking_semestre,
          rankingAsistencia: r.ranking_asistencia ?? null,
          habilito: r.habilito ?? null,
        })),
        ranking: rankResp.error ? { global: null, bySemester: {} } : formatStudentRanking(rankResp.data),
      };
    }

    const student = activeLocalDataset.students.find((s) => s.cedula === cedula);
    if (!student) {
      throw new Error('No se encontraron datos académicos para esta cédula.');
    }
    const records = activeLocalDataset.records.filter((r) => r.cedula === cedula);

    return {
      student,
      records,
      ranking: computeLocalStudentRanking(activeLocalDataset.records, cedula),
    };
  }

  function getDemoHints() {
    if (APP_CONFIG.MODE !== 'demo') return [];
    const base = REAL_DATASET ? REAL_DEMO_HINTS : DEMO_CREDENTIALS;
    return base.map((item) => ({
      ...item,
      isFirstLogin: !hasCustomLocalPassword(item.cedula),
      initialPassword: item.cedula,
    }));
  }

  function getNormalizationAudit() {
    return APP_CONFIG.MODE === 'demo' ? activeLocalDataset.audit : null;
  }

  const RECOVERY_EMAIL_STORE_KEY = 'itvec_local_recovery_emails_v1';
  const RECOVERY_FUNCTION_NAME = 'recuperacion-acceso';

  function loadLocalRecoveryEmails() {
    try {
      return JSON.parse(localStorage.getItem(RECOVERY_EMAIL_STORE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  function saveLocalRecoveryEmails(map) {
    try {
      localStorage.setItem(RECOVERY_EMAIL_STORE_KEY, JSON.stringify(map));
    } catch {
      // Ignora si localStorage está restringido
    }
  }

  function isValidEmail(email) {
    return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(email || '').trim());
  }

  function maskEmailLocal(email) {
    const [local, domain] = String(email || '').split('@');
    if (!local || !domain) return '***';
    const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
    return `${visible}***@${domain}`;
  }

  /**
   * Consulta el correo personal de recuperación del usuario autenticado.
   */
  async function fetchRecoveryEmail(cedula) {
    const cleanCedula = normalizeCedula(cedula);
    if (APP_CONFIG.MODE === 'supabase') {
      try {
        const client = getSupabaseClient();
        const { data: userData } = await client.auth.getUser();
        const uid = userData?.user?.id;
        if (!uid) return null;
        const { data, error } = await client
          .from('correos_recuperacion')
          .select('correo')
          .eq('auth_user_id', uid)
          .maybeSingle();
        if (error) return null;
        return data?.correo || null;
      } catch {
        return null;
      }
    }
    const map = loadLocalRecoveryEmails();
    return map[cleanCedula]?.correo || null;
  }

  /**
   * Registra o actualiza el correo electrónico de recuperación del usuario autenticado.
   */
  async function saveRecoveryEmail({ cedula, role, email }) {
    const cleanCedula = normalizeCedula(cedula);
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      throw new Error('Ingresa un correo electrónico válido (ejemplo: tunombre@gmail.com).');
    }

    const cleanRole = role === 'admin' || role === 'profesor' ? role : 'estudiante';

    if (APP_CONFIG.MODE === 'supabase') {
      const client = getSupabaseClient();
      const { data: savedEmail, error } = await client.rpc('guardar_correo_recuperacion', {
        p_correo: cleanEmail,
      });
      if (error) {
        console.warn('[ITVEC Save Recovery Email]', error.message);
        throw new Error(
          'No fue posible guardar tu correo de recuperación. Verifica tu sesión e inténtalo de nuevo.'
        );
      }
      return savedEmail || cleanEmail;
    }

    const map = loadLocalRecoveryEmails();
    map[cleanCedula] = { cedula: cleanCedula, rol: cleanRole, correo: cleanEmail };
    saveLocalRecoveryEmails(map);
    return cleanEmail;
  }

  async function invokeRecoveryEdgeFunction(payload) {
    const url = `${APP_CONFIG.SUPABASE_URL}/functions/v1/${RECOVERY_FUNCTION_NAME}`;
    let resp;
    try {
      resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: APP_CONFIG.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${APP_CONFIG.SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify(payload),
      });
    } catch {
      throw new Error(
        'No fue posible conectar con el servicio de recuperación por correo. Verifica tu conexión o intenta con Coordinación ITVEC.'
      );
    }

    let data = {};
    try {
      data = await resp.json();
    } catch {
      data = {};
    }

    if (!resp.ok || data.ok === false) {
      const err = new Error(
        data.message ||
          'El servicio automático de códigos por correo aún no está disponible. Usa la opción de WhatsApp con Coordinación ITVEC.'
      );
      err.noEmailRegistered = Boolean(data.noEmailRegistered);
      err.status = resp.status;
      throw err;
    }

    return data;
  }

  /**
   * Solicita un código OTP de 6 dígitos al correo de recuperación registrado.
   */
  async function requestPasswordRecoveryCode(rawCedula) {
    const cedula = normalizeCedula(rawCedula);
    if (!cedula || cedula.length < 5) {
      throw new Error('Ingresa tu número de cédula o código docente (solo números).');
    }

    if (APP_CONFIG.MODE === 'supabase') {
      return invokeRecoveryEdgeFunction({ action: 'request_password_code', cedula });
    }

    // Modo local / QA: simula código 123456 si el usuario registró correo en localStorage
    const map = loadLocalRecoveryEmails();
    const rec = map[cedula];
    if (!rec?.correo) {
      const err = new Error(
        'Esta cuenta aún no tiene un correo electrónico de recuperación registrado.'
      );
      err.noEmailRegistered = true;
      throw err;
    }
    return {
      ok: true,
      maskedEmail: maskEmailLocal(rec.correo),
      expiresInMinutes: 10,
      demoCode: '123456',
    };
  }

  /**
   * Verifica el código de 6 dígitos y actualiza la contraseña del usuario.
   */
  async function verifyAndResetPasswordWithCode({ cedula, code, newPassword, confirmPassword }) {
    const cleanCedula = normalizeCedula(cedula);
    const cleanCode = String(code || '').replace(/\D/g, '').trim();
    if (!cleanCedula || cleanCode.length !== 6) {
      throw new Error('Ingresa el código numérico de 6 dígitos que llegó a tu correo.');
    }
    const { valid, checks } = validateNewPassword(cleanCedula, newPassword, confirmPassword);
    if (!valid) {
      if (!checks.minLength) throw new Error('La nueva contraseña debe tener al menos 8 caracteres.');
      if (!checks.alphanum) throw new Error('Debe incluir al menos una letra y un número.');
      if (!checks.notCedula) throw new Error('La nueva contraseña no puede ser igual a tu cédula.');
      if (!checks.matches) throw new Error('Las contraseñas no coinciden.');
    }

    if (APP_CONFIG.MODE === 'supabase') {
      return invokeRecoveryEdgeFunction({
        action: 'verify_and_reset_password',
        cedula: cleanCedula,
        code: cleanCode,
        newPassword,
      });
    }

    if (cleanCode !== '123456') {
      throw new Error('Código incorrecto (en modo prueba local el código es 123456).');
    }
    const store = loadLocalAuthStore();
    store[cleanCedula] = {
      passwordHash: await hashPassword(cleanCedula, newPassword),
      mustChangePassword: false,
      updatedAt: new Date().toISOString(),
    };
    saveLocalAuthStore(store);
    return {
      ok: true,
      message: '¡Contraseña actualizada correctamente! Ya puedes iniciar sesión con tu nueva clave.',
    };
  }

  /**
   * Envía recordatorio del usuario (cédula / código) al correo registrado.
   */
  async function requestUsernameRecoveryByEmail(email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      throw new Error('Ingresa un correo electrónico válido.');
    }

    if (APP_CONFIG.MODE === 'supabase') {
      return invokeRecoveryEdgeFunction({ action: 'recover_username', email: cleanEmail });
    }

    return {
      ok: true,
      message:
        'Si ese correo electrónico está registrado en el Portal ITVEC, recibirás en unos segundos un mensaje con tu usuario de acceso.',
    };
  }

  const LOCAL_ACTIVITY_KEY = 'itvec_local_activity_7d_v1';

  function detectDeviceType() {
    try {
      const isMob =
        (typeof global.innerWidth === 'number' && global.innerWidth < 768) ||
        /Mobi|Android|iPhone|iPad|iPod/i.test(global.navigator?.userAgent || '');
      return isMob ? 'Móvil' : 'Escritorio';
    } catch {
      return 'Escritorio';
    }
  }

  /**
   * Registra un evento ligero de actividad (no bloqueante, retención automática 7 días).
   */
  async function logPortalActivity(evento, detalle) {
    const dispositivo = detectDeviceType();
    if (APP_CONFIG.MODE === 'supabase') {
      try {
        const client = getSupabaseClient();
        await client.rpc('registrar_actividad_portal', {
          p_evento: String(evento || ''),
          p_detalle: detalle ? String(detalle).slice(0, 120) : null,
          p_dispositivo: dispositivo,
        });
      } catch {
        // Silencioso para nunca interrumpir la experiencia del usuario
      }
      return;
    }

    try {
      const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const list = JSON.parse(localStorage.getItem(LOCAL_ACTIVITY_KEY) || '[]').filter(
        (x) => new Date(x.createdAt).getTime() >= cutoff
      );
      list.unshift({
        id: Date.now(),
        usuario: 'local',
        nombre: 'Usuario Demo',
        rol: 'admin',
        evento,
        detalle: detalle || null,
        dispositivo,
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem(LOCAL_ACTIVITY_KEY, JSON.stringify(list.slice(0, 200)));
    } catch {
      // Ignora restricciones de almacenamiento local
    }
  }

  /**
   * Consulta actividad de los últimos 7 días y adopción de cuentas (exclusivo Admin).
   */
  async function fetchAdminActivityBundle() {
    if (APP_CONFIG.MODE === 'supabase') {
      const client = getSupabaseClient();
      const [evResp, accResp] = await Promise.all([
        client.rpc('get_actividad_portal_admin', { p_limit: 250 }),
        client.rpc('get_adopcion_cuentas_admin'),
      ]);
      if (evResp.error) {
        throw new Error(evResp.error.message || 'No fue posible consultar el registro de actividad.');
      }
      if (accResp.error) {
        throw new Error(accResp.error.message || 'No fue posible consultar la adopción de cuentas.');
      }
      return {
        events: (evResp.data || []).map((r) => ({
          id: r.id,
          usuario: r.usuario,
          nombre: r.nombre,
          rol: r.rol,
          evento: r.evento,
          detalle: r.detalle || '',
          dispositivo: r.dispositivo || 'Escritorio',
          createdAt: r.created_at,
        })),
        accounts: (accResp.data || []).map((a) => ({
          usuario: a.usuario,
          nombre: a.nombre,
          rol: a.rol,
          ultimoIngreso: a.ultimo_ingreso,
          cambioClave: Boolean(a.cambio_clave),
          tieneCorreo: Boolean(a.tiene_correo),
          eventos7d: Number(a.eventos_7d || 0),
        })),
      };
    }

    let events = [];
    try {
      const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      events = JSON.parse(localStorage.getItem(LOCAL_ACTIVITY_KEY) || '[]').filter(
        (x) => new Date(x.createdAt).getTime() >= cutoff
      );
    } catch {
      events = [];
    }
    return { events, accounts: [] };
  }

  ITVEC.dataService = {
    APP_CONFIG,
    loginStudent,
    changeStudentPassword,
    validateNewPassword,
    restoreSession,
    logoutStudent,
    fetchStudentBundle,
    fetchAllGradesForAdmin,
    fetchCohortSubjectAverages,
    fetchTeacherBundle,
    fetchAllTeachersDataForAdmin,
    fetchPrivateMedia,
    fetchPrivatePhoto,
    fetchPrivateSignatures,
    clearPrivateMediaCache,
    logPortalActivity,
    fetchAdminActivityBundle,
    fetchRecoveryEmail,
    saveRecoveryEmail,
    requestPasswordRecoveryCode,
    verifyAndResetPasswordWithCode,
    requestUsernameRecoveryByEmail,
    getDemoHints,
    getNormalizationAudit,
    resetAllLocalPasswords,
  };
})(window);
