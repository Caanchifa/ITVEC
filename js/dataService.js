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
    const mustChangePassword = Boolean(user?.user_metadata?.must_change_password);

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
        mustChangePassword,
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
      const [{ data: student, error: errStu }, { data: rows, error: errRows }] = await Promise.all([
        client.from('estudiantes').select('*').eq('cedula', cedula).single(),
        client
          .from('calificaciones')
          .select('*')
          .eq('cedula', cedula)
          .order('semestre_num', { ascending: true })
          .order('materia', { ascending: true }),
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
      };
    }

    const student = activeLocalDataset.students.find((s) => s.cedula === cedula);
    if (!student) {
      throw new Error('No se encontraron datos académicos para esta cédula.');
    }
    const records = activeLocalDataset.records.filter((r) => r.cedula === cedula);

    return { student, records };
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
    getDemoHints,
    getNormalizationAudit,
    resetAllLocalPasswords,
  };
})(window);
