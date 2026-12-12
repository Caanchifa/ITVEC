/**
 * Controlador Principal — Portal Académico y Dashboard ITVEC
 */
(function (global) {
  'use strict';

  const {
    APP_CONFIG,
    changeStudentPassword,
    clearPrivateMediaCache,
    fetchAdminActivityBundle,
    fetchAllGradesForAdmin,
    fetchAllTeachersDataForAdmin,
    fetchCohortSubjectAverages,
    fetchPrivateMedia,
    fetchPrivatePhoto,
    fetchPrivateSignatures,
    fetchRecoveryEmail,
    fetchStudentBundle,
    fetchTeacherBundle,
    getDemoHints,
    getNormalizationAudit,
    logPortalActivity,
    loginStudent,
    logoutStudent,
    requestPasswordRecoveryCode,
    requestUsernameRecoveryByEmail,
    resetAllLocalPasswords,
    restoreSession,
    saveRecoveryEmail,
    validateNewPassword,
    verifyAndResetPasswordWithCode,
  } = global.ITVEC.dataService;
  const { computeKpis } = global.ITVEC.normalizer;
  const { generateAcademicPdf, generateFullHistoryPdf, generateTeacherPdf, classifyGrade } =
    global.ITVEC.pdfGenerator;

  const state = {
    isAuthenticated: false,
    lastActivityAt: 0,
    lastActivityPersistAt: 0,
    idleIntervalId: null,
    idleWarningOpen: false,
    logoutInProgress: false,
    privacyShieldLockedUntil: 0,
    privacyShieldSuspendedUntil: 0,
    privacyWatermarkTimerId: null,
    privacyListenersBound: false,
    role: 'estudiante',
    selectedLoginProfile: 'estudiante',
    student: null,
    authAccount: null,
    isAdmin: false,
    isTeacher: false,
    adminOverviewActive: false,
    adminTeachersActive: false,
    adminTeacherDetailActive: false,
    adminActivityActive: false,
    adminAllGrades: null,
    adminAllGradesLoading: null,
    adminTeachersData: null,
    adminActivityData: null,
    adminStudentSemester: 'ALL',
    adminTeacherSemester: 'ALL',
    adminSearchQuery: '',
    adminTeacherSearchQuery: '',
    studentsList: [],
    allRecords: [],
    filteredRecords: [],
    studentRanking: { global: null, bySemester: {} },
    teacher: null,
    teacherEvaluations: [],
    teacherBenchmarks: { global: null, byTipo: {} },
    teacherQuestionBenchmarks: {},
    teacherCourseImpacts: [],
    teacherComments: [],
    teacherRanking: { global: null, bySemester: {} },
    cohortAveragesLoaded: false,
    cohortAveragesMap: new Map(),
    teacherFilters: {
      course: 'ALL',
      dimension: 'ALL',
    },
    mustChangePassword: false,
    passwordChangeIsVoluntary: false,
    recoveryEmail: null,
    recoveryEmailChecked: false,
    recoveryEmailBannerDismissed: false,
    filters: {
      semester: 'ALL',
      period: 'ALL',
      status: 'ALL',
      search: '',
    },
    sort: {
      key: 'semestreNum',
      dir: 'asc',
    },
    charts: {
      evolution: null,
      subjects: null,
      studentRanking: null,
      teacherDimensions: null,
      teacherQuestions: null,
      teacherRadar: null,
      adminCohortTrend: null,
    },
  };

  const el = {
    loginView: document.getElementById('login-view'),
    passwordChangeView: document.getElementById('password-change-view'),
    dashboardView: document.getElementById('dashboard-view'),

    loginForm: document.getElementById('login-form'),
    loginRoleHint: document.getElementById('login-role-hint'),
    btnRoleStudent: document.getElementById('btn-role-student'),
    btnRoleTeacher: document.getElementById('btn-role-teacher'),
    btnRoleAdmin: document.getElementById('btn-role-admin'),
    labelLoginUser: document.getElementById('label-login-user'),
    btnLogin: document.getElementById('btn-login'),
    btnLoginLabel: document.getElementById('btn-login-label'),
    inputCedula: document.getElementById('input-cedula'),
    inputPassword: document.getElementById('input-password'),
    togglePassword: document.getElementById('toggle-password'),
    loginError: document.getElementById('login-error'),
    loginInactivityBanner: document.getElementById('login-inactivity-banner'),
    idleTimeoutModal: document.getElementById('idle-timeout-modal'),
    idleCountdownSeconds: document.getElementById('idle-countdown-seconds'),
    btnIdleStay: document.getElementById('btn-idle-stay'),
    btnIdleLogout: document.getElementById('btn-idle-logout'),
    demoBox: document.getElementById('demo-credentials-box'),
    demoList: document.getElementById('demo-credentials-list'),
    btnResetDemoPasswords: document.getElementById('btn-reset-demo-passwords'),

    pwdChangeTitle: document.getElementById('pwd-change-title'),
    pwdChangeSubtitle: document.getElementById('pwd-change-subtitle'),
    pwdStudentName: document.getElementById('pwd-student-name'),
    pwdChangeForm: document.getElementById('password-change-form'),
    inputNewPassword: document.getElementById('input-new-password'),
    inputConfirmPassword: document.getElementById('input-confirm-password'),
    inputRecoveryEmail: document.getElementById('input-recovery-email'),
    pwdChangeError: document.getElementById('pwd-change-error'),
    btnSavePassword: document.getElementById('btn-save-password'),
    btnSaveOnlyEmail: document.getElementById('btn-save-only-email'),
    btnCancelPasswordChange: document.getElementById('btn-cancel-password-change'),
    btnLogoutFromPwd: document.getElementById('btn-logout-from-pwd'),
    recoveryEmailBanner: document.getElementById('recovery-email-banner'),
    bannerRecoveryEmailForm: document.getElementById('banner-recovery-email-form'),
    bannerRecoveryEmailInput: document.getElementById('banner-recovery-email-input'),
    btnBannerSaveEmail: document.getElementById('btn-banner-save-email'),
    btnDismissEmailBanner: document.getElementById('btn-dismiss-email-banner'),
    ruleLength: document.getElementById('rule-length'),
    ruleAlphanum: document.getElementById('rule-alphanum'),
    ruleNotCedula: document.getElementById('rule-not-cedula'),
    ruleMatch: document.getElementById('rule-match'),

    btnLogout: document.getElementById('btn-logout'),
    btnOpenChangePassword: document.getElementById('btn-open-change-password'),
    btnDownloadPdf: document.getElementById('btn-download-pdf'),
    btnDownloadPdfLabel: document.getElementById('btn-download-pdf-label'),
    btnDownloadPdfLabelSm: document.getElementById('btn-download-pdf-label-sm'),
    btnDownloadHistoryPdf: document.getElementById('btn-download-history-pdf'),
    btnPrint: document.getElementById('btn-print'),
    btnResetFilters: document.getElementById('btn-reset-filters'),

    btnForgotPassword: document.getElementById('btn-forgot-password'),
    forgotPasswordModal: document.getElementById('forgot-password-modal'),
    btnCloseForgotModal: document.getElementById('btn-close-forgot-modal'),
    btnOkForgotModal: document.getElementById('btn-ok-forgot-modal'),
    btnOkForgotModal2: document.getElementById('btn-ok-forgot-modal-2'),
    btnCopyResetMsg: document.getElementById('btn-copy-reset-msg'),
    tabRecoverPassword: document.getElementById('tab-recover-password'),
    tabRecoverUser: document.getElementById('tab-recover-user'),
    panelRecoverPassword: document.getElementById('panel-recover-password'),
    panelRecoverUser: document.getElementById('panel-recover-user'),
    otpStep1: document.getElementById('otp-step-1'),
    otpStep2: document.getElementById('otp-step-2'),
    otpSentBanner: document.getElementById('otp-sent-banner'),
    recoverPwdCedula: document.getElementById('recover-pwd-cedula'),
    btnSendRecoveryCode: document.getElementById('btn-send-recovery-code'),
    recoverOtpCode: document.getElementById('recover-otp-code'),
    recoverNewPassword: document.getElementById('recover-new-password'),
    recoverConfirmPassword: document.getElementById('recover-confirm-password'),
    btnVerifyRecoveryCode: document.getElementById('btn-verify-recovery-code'),
    btnResendRecoveryCode: document.getElementById('btn-resend-recovery-code'),
    recoverPwdFeedback: document.getElementById('recover-pwd-feedback'),
    recoverPwdFallback: document.getElementById('recover-pwd-fallback'),
    recoverUserEmail: document.getElementById('recover-user-email'),
    btnSendUserEmail: document.getElementById('btn-send-user-email'),
    recoverUserFeedback: document.getElementById('recover-user-feedback'),
    recoverUserRole: document.getElementById('recover-user-role'),
    recoverUserName: document.getElementById('recover-user-name'),
    btnCopyUserMsg: document.getElementById('btn-copy-user-msg'),

    adminToolbar: document.getElementById('admin-toolbar'),
    adminAccountLabel: document.getElementById('admin-account-label'),
    btnAdminOverview: document.getElementById('btn-admin-overview'),
    btnAdminTeachers: document.getElementById('btn-admin-teachers'),
    btnAdminActivity: document.getElementById('btn-admin-activity'),
    adminActivitySection: document.getElementById('admin-activity-section'),
    btnAdminActivityRefresh: document.getElementById('btn-admin-activity-refresh'),
    btnAdminActivityExportCsv: document.getElementById('btn-admin-activity-export-csv'),
    actKpiLogins: document.getElementById('act-kpi-logins'),
    actKpiLoginsSub: document.getElementById('act-kpi-logins-sub'),
    actKpiPdfs: document.getElementById('act-kpi-pdfs'),
    actKpiPdfsSub: document.getElementById('act-kpi-pdfs-sub'),
    actKpiAdopted: document.getElementById('act-kpi-adopted'),
    actKpiAdoptedSub: document.getElementById('act-kpi-adopted-sub'),
    actKpiEmails: document.getElementById('act-kpi-emails'),
    actKpiEmailsSub: document.getElementById('act-kpi-emails-sub'),
    actEventsCount: document.getElementById('act-events-count'),
    actFilterEvent: document.getElementById('act-filter-event'),
    actFilterRole: document.getElementById('act-filter-role'),
    actEventsTbody: document.getElementById('act-events-tbody'),
    actAccountsCount: document.getElementById('act-accounts-count'),
    actAccountsFilterStatus: document.getElementById('act-accounts-filter-status'),
    actAccountsFilterRole: document.getElementById('act-accounts-filter-role'),
    actAccountsTbody: document.getElementById('act-accounts-tbody'),
    adminStudentControls: document.getElementById('admin-student-controls'),
    adminStudentSemester: document.getElementById('admin-student-semester'),
    adminStudentSearch: document.getElementById('admin-student-search'),
    adminStudentSelect: document.getElementById('admin-student-select'),
    adminPrevStudent: document.getElementById('admin-prev-student'),
    adminNextStudent: document.getElementById('admin-next-student'),
    adminStudentCounter: document.getElementById('admin-student-counter'),

    adminTeacherControls: document.getElementById('admin-teacher-controls'),
    adminTeacherSemester: document.getElementById('admin-teacher-semester'),
    adminTeacherSearch: document.getElementById('admin-teacher-search'),
    adminTeacherSelect: document.getElementById('admin-teacher-select'),
    adminPrevTeacher: document.getElementById('admin-prev-teacher'),
    adminNextTeacher: document.getElementById('admin-next-teacher'),
    adminTeacherCounter: document.getElementById('admin-teacher-counter'),

    adminTeachersSection: document.getElementById('admin-teachers-section'),
    adminTeachersSemester: document.getElementById('admin-teachers-semester'),
    btnAdminTeachersExportCsv: document.getElementById('btn-admin-teachers-export-csv'),
    atKpiCount: document.getElementById('at-kpi-count'),
    atKpiAvg: document.getElementById('at-kpi-avg'),
    atKpiBestDim: document.getElementById('at-kpi-best-dim'),
    atKpiLowDim: document.getElementById('at-kpi-low-dim'),
    atTeachersTbody: document.getElementById('at-teachers-tbody'),
    atMatrixTbody: document.getElementById('at-matrix-tbody'),
    atMatrixTfoot: document.getElementById('at-matrix-tfoot'),
    atMatrixAnalysis: document.getElementById('at-matrix-analysis'),

    chartAdminCohortTrend: document.getElementById('chart-admin-cohort-trend'),
    chartAdminCohortAnalysis: document.getElementById('chart-admin-cohort-analysis'),
    ovSubjectsXrayTbody: document.getElementById('ov-subjects-xray-tbody'),

    teacherDashboardView: document.getElementById('teacher-dashboard-view'),
    teacherPhoto: document.getElementById('teacher-photo'),
    teacherAvatar: document.getElementById('teacher-avatar'),
    teacherName: document.getElementById('teacher-name'),
    teacherTitle: document.getElementById('teacher-title'),
    teacherIdLabel: document.getElementById('teacher-id-label'),
    teacherCode: document.getElementById('teacher-code'),
    teacherTempBadge: document.getElementById('teacher-temp-badge'),
    teacherRankingBox: document.getElementById('teacher-ranking-box'),
    teacherTierBadge: document.getElementById('teacher-tier-badge'),
    btnBackToAdminTeachers: document.getElementById('btn-back-to-admin-teachers'),
    teacherCourseFilter: document.getElementById('teacher-course-filter'),
    teacherDimensionFilter: document.getElementById('teacher-dimension-filter'),
    btnTeacherResetFilters: document.getElementById('btn-teacher-reset-filters'),
    tKpiAvg: document.getElementById('t-kpi-avg'),
    tKpiAvgSub: document.getElementById('t-kpi-avg-sub'),
    tKpiBestVal: document.getElementById('t-kpi-best-val'),
    tKpiBestSub: document.getElementById('t-kpi-best-sub'),
    tKpiLowVal: document.getElementById('t-kpi-low-val'),
    tKpiLowSub: document.getElementById('t-kpi-low-sub'),
    tKpiRecVal: document.getElementById('t-kpi-rec-val'),
    teacherRubricsGrid: document.getElementById('teacher-rubrics-grid'),
    teacherImpactCard: document.getElementById('teacher-impact-card'),
    tImpactSubtitle: document.getElementById('t-impact-subtitle'),
    tImpactTotal: document.getElementById('t-impact-total'),
    tImpactGrade: document.getElementById('t-impact-grade'),
    tImpactPass: document.getElementById('t-impact-pass'),
    tImpactAtt: document.getElementById('t-impact-att'),
    chartTeacherDimensions: document.getElementById('chart-teacher-dimensions'),
    chartTeacherQuestions: document.getElementById('chart-teacher-questions'),
    chartTeacherQuestionsTitle: document.getElementById('chart-teacher-questions-title'),
    chartTeacherQuestionsSubtitle: document.getElementById('chart-teacher-questions-subtitle'),
    chartTeacherDimAnalysis: document.getElementById('chart-teacher-dim-analysis'),
    chartTeacherQAnalysis: document.getElementById('chart-teacher-q-analysis'),
    chartTeacherRadar: document.getElementById('chart-teacher-radar'),
    chartTeacherRadarAnalysis: document.getElementById('chart-teacher-radar-analysis'),
    teacherHistoryCompCard: document.getElementById('teacher-history-comp-card'),
    tHistCompSubtitle: document.getElementById('t-hist-comp-subtitle'),
    tHistColPrev: document.getElementById('t-hist-col-prev'),
    tHistColCurr: document.getElementById('t-hist-col-curr'),
    tHistCompTbody: document.getElementById('t-hist-comp-tbody'),
    tHistCompAnalysis: document.getElementById('t-hist-comp-analysis'),
    teacherCommentsCard: document.getElementById('teacher-comments-card'),
    teacherCommentsCount: document.getElementById('teacher-comments-count'),
    teacherCommentsList: document.getElementById('teacher-comments-list'),
    tStrengthsList: document.getElementById('t-strengths-list'),
    tOpportunitiesList: document.getElementById('t-opportunities-list'),
    tTableCount: document.getElementById('t-table-count'),
    teacherEvalsTbody: document.getElementById('teacher-evals-tbody'),

    adminOverviewSection: document.getElementById('admin-overview-section'),
    adminOverviewSemester: document.getElementById('admin-overview-semester'),
    adminOverviewSubject: document.getElementById('admin-overview-subject'),
    btnAdminExportCsv: document.getElementById('btn-admin-export-csv'),
    ovSubtitle: document.getElementById('ov-subtitle'),
    ovKpiStudentsLabel: document.getElementById('ov-kpi-students-label'),
    ovKpiGradeLabel: document.getElementById('ov-kpi-grade-label'),
    ovKpiAttLabel: document.getElementById('ov-kpi-att-label'),
    ovKpiAlertsLabel: document.getElementById('ov-kpi-alerts-label'),
    ovKpiStudents: document.getElementById('ov-kpi-students'),
    ovKpiAvgGrade: document.getElementById('ov-kpi-avg-grade'),
    ovKpiAvgAtt: document.getElementById('ov-kpi-avg-att'),
    ovKpiAlerts: document.getElementById('ov-kpi-alerts'),
    ovHonorTitle: document.getElementById('ov-honor-title'),
    ovAlertsTitle: document.getElementById('ov-alerts-title'),
    ovHonorList: document.getElementById('ov-honor-list'),
    ovAlertsList: document.getElementById('ov-alerts-list'),
    ovTableTitle: document.getElementById('ov-table-title'),
    ovTableSubtitle: document.getElementById('ov-table-subtitle'),
    btnOvClearSubject: document.getElementById('btn-ov-clear-subject'),
    ovColGrade: document.getElementById('ov-col-grade'),
    ovColStatus: document.getElementById('ov-col-status'),
    ovCohortTbody: document.getElementById('ov-cohort-tbody'),
    studentIndividualView: document.getElementById('student-individual-view'),

    pensumCard: document.getElementById('pensum-card'),
    pensumSummaryText: document.getElementById('pensum-summary-text'),
    pensumPctBadge: document.getElementById('pensum-pct-badge'),
    pensumProgressBar: document.getElementById('pensum-progress-bar'),
    pensumPendingDetails: document.getElementById('pensum-pending-details'),

    studentPhoto: document.getElementById('student-photo'),
    studentAvatar: document.getElementById('student-avatar'),
    studentName: document.getElementById('student-name'),
    studentCedula: document.getElementById('student-cedula'),
    studentSemester: document.getElementById('student-semester'),
    studentPeriod: document.getElementById('student-period'),
    studentStatusBadge: document.getElementById('student-status-badge'),
    studentRankingBox: document.getElementById('student-ranking-box'),
    studentPerformanceBox: document.getElementById('student-performance-box'),

    filterSemester: document.getElementById('filter-semester'),
    filterPeriod: document.getElementById('filter-period'),
    filterStatus: document.getElementById('filter-status'),
    filterSearch: document.getElementById('filter-search'),

    kpiGradeLabel: document.getElementById('kpi-grade-label'),
    kpiGradeValue: document.getElementById('kpi-grade-value'),
    kpiGradeSub: document.getElementById('kpi-grade-sub'),
    kpiGradeGoal: document.getElementById('kpi-grade-goal'),
    kpiAttendanceValue: document.getElementById('kpi-attendance-value'),
    kpiAttendanceBar: document.getElementById('kpi-attendance-bar'),
    kpiSubjectsValue: document.getElementById('kpi-subjects-value'),
    kpiSubjectsSub: document.getElementById('kpi-subjects-sub'),
    kpiRankingValue: document.getElementById('kpi-ranking-value'),
    kpiRankingSub: document.getElementById('kpi-ranking-sub'),

    chartEvolutionCanvas: document.getElementById('chart-evolution'),
    chartSubjectsCanvas: document.getElementById('chart-subjects'),
    chartSubjectsSubtitle: document.getElementById('chart-subjects-subtitle'),
    chartEvolutionAnalysis: document.getElementById('chart-evolution-analysis'),
    chartSubjectsAnalysis: document.getElementById('chart-subjects-analysis'),
    chartStudentRanking: document.getElementById('chart-student-ranking'),
    chartRankingAnalysis: document.getElementById('chart-ranking-analysis'),
    studentAttCorrBox: document.getElementById('student-att-corr-box'),
    studentGradeSimBox: document.getElementById('student-grade-sim-box'),

    gradesTbody: document.getElementById('grades-tbody'),
    gradesTfoot: document.getElementById('grades-tfoot'),
    tableCountInfo: document.getElementById('table-count-info'),
    tableEmptyState: document.getElementById('table-empty-state'),

    printSubtitle: document.getElementById('print-subtitle'),
    printDate: document.getElementById('print-date'),
    printFooterDate: document.getElementById('print-footer-date'),
    footerModeNote: document.getElementById('footer-mode-note'),
    toastContainer: document.getElementById('toast-container'),
  };

  const IDLE_STORAGE_KEY = 'itvec_last_activity_ts_v1';
  const IDLE_TIMEOUT_MS = Number(global.ITVEC_IDLE_TIMEOUT_MS) || 3 * 60 * 1000;
  const IDLE_WARNING_WINDOW_MS = Number(global.ITVEC_IDLE_WARNING_MS) || 30 * 1000;

  function syncPasswordToggleBtn(btn, visible) {
    const eyeOpen = btn.querySelector('.icon-eye-open');
    const eyeOff = btn.querySelector('.icon-eye-off');
    const label = btn.querySelector('.pwd-toggle-label');
    eyeOpen?.classList.toggle('hidden', visible);
    eyeOff?.classList.toggle('hidden', !visible);
    if (label) label.textContent = visible ? 'Ocultar' : 'Ver';
    btn.setAttribute('aria-pressed', String(visible));
    btn.setAttribute('aria-label', visible ? 'Ocultar contraseña' : 'Mostrar contraseña');
    btn.title = visible ? 'Ocultar contraseña' : 'Mostrar contraseña';
  }

  function resetPasswordVisibility() {
    document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      const target = document.getElementById(btn.dataset.togglePassword);
      if (target) target.type = 'password';
      syncPasswordToggleBtn(btn, false);
    });
  }

  function persistLastActivity(ts) {
    try {
      localStorage.setItem(IDLE_STORAGE_KEY, String(ts));
    } catch {
      // Ignora si localStorage está restringido
    }
  }

  function clearPersistedActivity() {
    try {
      localStorage.removeItem(IDLE_STORAGE_KEY);
    } catch {
      // Ignora si localStorage está restringido
    }
  }

  function isStoredIdleExpired() {
    try {
      const raw = localStorage.getItem(IDLE_STORAGE_KEY);
      if (!raw) return false;
      const savedTs = Number(raw);
      return Number.isFinite(savedTs) && savedTs > 0 && Date.now() - savedTs >= IDLE_TIMEOUT_MS;
    } catch {
      return false;
    }
  }

  function hideIdleWarningModal() {
    state.idleWarningOpen = false;
    el.idleTimeoutModal?.classList.add('hidden');
  }

  function recordUserActivity(isPassivePointer, eventTarget) {
    if (!state.isAuthenticated) return;
    // Cuando el aviso de los últimos 30 s está abierto, ignorar movimiento pasivo y clics sobre sus botones
    if (state.idleWarningOpen) {
      if (isPassivePointer) return;
      if (eventTarget && typeof eventTarget.closest === 'function' && eventTarget.closest('#idle-timeout-modal')) {
        return;
      }
    }
    const now = Date.now();
    state.lastActivityAt = now;
    if (state.idleWarningOpen) {
      hideIdleWarningModal();
    }
    if (now - state.lastActivityPersistAt >= 1000) {
      state.lastActivityPersistAt = now;
      persistLastActivity(now);
    }
  }

  function checkIdleTimeout() {
    if (!state.isAuthenticated || state.logoutInProgress) return;
    const now = Date.now();
    const elapsed = now - (state.lastActivityAt || now);
    const remaining = IDLE_TIMEOUT_MS - elapsed;

    if (remaining <= 0) {
      performFullLogout({ reason: 'inactivity' });
      return;
    }

    if (remaining <= IDLE_WARNING_WINDOW_MS) {
      const secsLeft = Math.max(1, Math.ceil(remaining / 1000));
      if (el.idleCountdownSeconds) {
        el.idleCountdownSeconds.textContent = `${secsLeft} s`;
      }
      if (!state.idleWarningOpen) {
        state.idleWarningOpen = true;
        el.idleTimeoutModal?.classList.remove('hidden');
      }
    } else if (state.idleWarningOpen) {
      hideIdleWarningModal();
    }
  }

  function startIdleMonitor() {
    state.isAuthenticated = true;
    const now = Date.now();
    state.lastActivityAt = now;
    state.lastActivityPersistAt = now;
    persistLastActivity(now);
    hideIdleWarningModal();

    if (state.idleIntervalId !== null) {
      clearInterval(state.idleIntervalId);
    }
    state.idleIntervalId = setInterval(checkIdleTimeout, 1000);
  }

  function stopIdleMonitor() {
    state.isAuthenticated = false;
    if (state.idleIntervalId !== null) {
      clearInterval(state.idleIntervalId);
      state.idleIntervalId = null;
    }
    hideIdleWarningModal();
    clearPersistedActivity();
  }

  // ===========================================================================
  // PROTECCIÓN ANTI-CAPTURA Y PRIVACIDAD DE PANTALLA (SOLO ESTUDIANTES Y DOCENTES)
  // ===========================================================================
  function isPrivacyGuardEnforced() {
    return Boolean(state.isAuthenticated && !state.isAdmin && !state.mustChangePassword);
  }

  function formatWatermarkStamp() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }

  function renderPrivacyWatermark() {
    const wm = document.getElementById('privacy-watermark');
    if (!wm) return;
    if (!isPrivacyGuardEnforced()) {
      wm.classList.add('hidden');
      wm.textContent = '';
      return;
    }
    const account = state.authAccount || state.student || state.teacher || {};
    const name = String(account.nombreCompleto || 'Usuario ITVEC').trim();
    const code = String(account.cedula || account.codigoAcceso || '').trim();
    const label = `CONFIDENCIAL ITVEC · ${name}${code ? ` · C.C. ${code}` : ''} · ${formatWatermarkStamp()}`;

    const frag = document.createDocumentFragment();
    for (let i = 0; i < 18; i += 1) {
      const span = document.createElement('span');
      span.className = 'privacy-watermark-item';
      span.textContent = label;
      frag.appendChild(span);
    }
    wm.textContent = '';
    wm.appendChild(frag);
    wm.classList.remove('hidden');
  }

  function showPrivacyShield(customMessage, lockMs = 0) {
    if (!isPrivacyGuardEnforced()) return;
    if (lockMs <= 0 && Date.now() < state.privacyShieldSuspendedUntil) return;
    const overlay = document.getElementById('privacy-shield-overlay');
    const msgEl = document.getElementById('privacy-shield-msg');
    if (msgEl) {
      msgEl.textContent =
        customMessage ||
        'La información académica se oculta automáticamente al cambiar de ventana o abrir herramientas de captura.';
    }
    if (lockMs > 0) {
      state.privacyShieldLockedUntil = Math.max(state.privacyShieldLockedUntil, Date.now() + lockMs);
    }
    document.body.classList.add('privacy-shield-active');
    overlay?.classList.remove('hidden');
  }

  function hidePrivacyShield(force = false) {
    if (!force && Date.now() < state.privacyShieldLockedUntil) return;
    state.privacyShieldLockedUntil = 0;
    document.body.classList.remove('privacy-shield-active');
    document.getElementById('privacy-shield-overlay')?.classList.add('hidden');
  }

  function suspendPrivacyShieldTemporarily(ms = 4000) {
    state.privacyShieldSuspendedUntil = Date.now() + ms;
    hidePrivacyShield(true);
  }

  function enablePrivacyGuard() {
    if (!isPrivacyGuardEnforced()) {
      disablePrivacyGuard();
      return;
    }
    document.body.classList.add('privacy-protected');
    renderPrivacyWatermark();
    if (state.privacyWatermarkTimerId !== null) {
      clearInterval(state.privacyWatermarkTimerId);
    }
    state.privacyWatermarkTimerId = setInterval(renderPrivacyWatermark, 60000);
  }

  function disablePrivacyGuard() {
    document.body.classList.remove('privacy-protected', 'privacy-shield-active');
    hidePrivacyShield(true);
    const wm = document.getElementById('privacy-watermark');
    if (wm) {
      wm.classList.add('hidden');
      wm.textContent = '';
    }
    if (state.privacyWatermarkTimerId !== null) {
      clearInterval(state.privacyWatermarkTimerId);
      state.privacyWatermarkTimerId = null;
    }
  }

  function isEditableTarget(target) {
    if (!target || !target.tagName) return false;
    const tag = target.tagName.toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
  }

  function handleScreenshotAttempt(e) {
    if (!isPrivacyGuardEnforced()) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    showPrivacyShield(
      'Las capturas de pantalla están restringidas para proteger la privacidad de tu información académica.',
      2500
    );
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText('').catch(() => {});
    }
    showToast('Las capturas de pantalla están restringidas por privacidad académica.', 'info');
  }

  function bindPrivacyGuardListeners() {
    if (state.privacyListenersBound) return;
    state.privacyListenersBound = true;

    const resumeBtn = document.getElementById('btn-resume-privacy-shield');
    resumeBtn?.addEventListener('click', () => {
      hidePrivacyShield(true);
      recordUserActivity();
    });

    global.addEventListener('blur', () => {
      if (!isPrivacyGuardEnforced()) return;
      showPrivacyShield();
    });

    global.addEventListener('focus', () => {
      if (!isPrivacyGuardEnforced()) return;
      hidePrivacyShield(false);
    });

    document.addEventListener('visibilitychange', () => {
      if (!isPrivacyGuardEnforced()) return;
      if (document.hidden) {
        showPrivacyShield();
      } else if (document.hasFocus()) {
        hidePrivacyShield(false);
      }
    });

    global.addEventListener('beforeprint', () => {
      suspendPrivacyShieldTemporarily(15000);
    });

    global.addEventListener('afterprint', () => {
      state.privacyShieldSuspendedUntil = 0;
    });

    document.addEventListener('contextmenu', (e) => {
      if (!isPrivacyGuardEnforced() || isEditableTarget(e.target)) return;
      e.preventDefault();
    });

    document.addEventListener('dragstart', (e) => {
      if (!isPrivacyGuardEnforced()) return;
      e.preventDefault();
    });

    document.addEventListener('copy', (e) => {
      if (!isPrivacyGuardEnforced() || isEditableTarget(e.target)) return;
      e.preventDefault();
      showToast('La copia directa del contenido académico está restringida. Usa el botón Descargar PDF.', 'info');
    });

    global.addEventListener('keydown', (e) => {
      if (!isPrivacyGuardEnforced()) return;
      const key = String(e.key || '').toLowerCase();
      const hasCtrl = e.ctrlKey || e.metaKey;

      if (key === 'printscreen') {
        handleScreenshotAttempt(e);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && (key === 's' || key === '3' || key === '4' || key === '5')) {
        handleScreenshotAttempt(e);
        return;
      }
      if (hasCtrl && (key === 's' || key === 'u')) {
        e.preventDefault();
        return;
      }
      if (hasCtrl && key === 'c' && !isEditableTarget(e.target)) {
        e.preventDefault();
        showToast('La copia directa del contenido académico está restringida. Usa el botón Descargar PDF.', 'info');
      }
    });

    global.addEventListener('keyup', (e) => {
      if (!isPrivacyGuardEnforced()) return;
      if (String(e.key || '').toLowerCase() === 'printscreen') {
        handleScreenshotAttempt(e);
      }
    });
  }

  async function loadPrintSignatures() {
    try {
      const sigs = await fetchPrivateSignatures();
      const dirImg = document.getElementById('print-sig-director');
      const coordImg = document.getElementById('print-sig-coord');
      if (dirImg && sigs?.director?.dataUrl) {
        dirImg.src = sigs.director.dataUrl;
        dirImg.classList.remove('hidden');
      }
      if (coordImg && sigs?.coord?.dataUrl) {
        coordImg.src = sigs.coord.dataUrl;
        coordImg.classList.remove('hidden');
      }
    } catch {
      // Ignora si no hay firmas cargadas
    }
  }

  function clearPrintSignatures() {
    ['print-sig-director', 'print-sig-coord'].forEach((id) => {
      const img = document.getElementById(id);
      if (img) {
        img.removeAttribute('src');
        img.classList.add('hidden');
      }
    });
  }

  async function performFullLogout(options = {}) {
    if (state.logoutInProgress) return;
    state.logoutInProgress = true;
    stopIdleMonitor();
    disablePrivacyGuard();
    clearPrintSignatures();
    clearPrivateMediaCache();
    try {
      await logoutStudent();
    } catch {
      // Continúa limpieza local incluso si la sesión ya expiró en servidor
    }
    try {
      destroyCharts();
      state.role = 'estudiante';
      state.student = null;
      state.authAccount = null;
      state.isAdmin = false;
      state.isTeacher = false;
      state.adminOverviewActive = false;
      state.adminTeachersActive = false;
      state.adminTeacherDetailActive = false;
      state.adminActivityActive = false;
      state.adminAllGrades = null;
      state.adminAllGradesLoading = null;
      state.adminTeachersData = null;
      state.adminActivityData = null;
      state.adminStudentSemester = 'ALL';
      state.adminTeacherSemester = 'ALL';
      state.adminSearchQuery = '';
      state.adminTeacherSearchQuery = '';
      if (el.adminStudentSemester) el.adminStudentSemester.value = 'ALL';
      if (el.adminTeacherSemester) el.adminTeacherSemester.value = 'ALL';
      if (el.adminTeachersSemester) el.adminTeachersSemester.value = 'ALL';
      if (el.adminStudentSearch) el.adminStudentSearch.value = '';
      if (el.adminTeacherSearch) el.adminTeacherSearch.value = '';
      state.studentsList = [];
      state.allRecords = [];
      state.filteredRecords = [];
      state.studentRanking = { global: null, bySemester: {} };
      state.teacher = null;
      state.teacherEvaluations = [];
      state.teacherBenchmarks = { global: null, byTipo: {} };
      state.teacherCourseImpacts = [];
      state.teacherRanking = { global: null, bySemester: {} };
      state.mustChangePassword = false;
      state.passwordChangeIsVoluntary = false;
      state.recoveryEmail = null;
      state.recoveryEmailChecked = false;
      state.recoveryEmailBannerDismissed = false;
      el.recoveryEmailBanner?.classList.add('hidden');
      el.adminToolbar?.classList.add('hidden');
      el.adminOverviewSection?.classList.add('hidden');
      el.adminTeachersSection?.classList.add('hidden');
      el.adminActivitySection?.classList.add('hidden');
      el.teacherDashboardView?.classList.add('hidden');
      el.studentIndividualView?.classList.remove('hidden');
      el.btnDownloadHistoryPdf?.classList.remove('hidden');
      el.pwdChangeForm?.reset();
      el.loginForm?.reset();
      resetPasswordVisibility();
      renderDemoCredentials();
      showLoginView();

      if (options.reason === 'inactivity') {
        const msg =
          'Por tu seguridad, tu sesión se cerró automáticamente tras 3 minutos de inactividad. Ingresa nuevamente para continuar.';
        if (el.loginInactivityBanner) {
          el.loginInactivityBanner.textContent = msg;
          el.loginInactivityBanner.classList.remove('hidden');
        }
        showToast('Sesión cerrada automáticamente por 3 minutos de inactividad.', 'info');
      } else {
        el.loginInactivityBanner?.classList.add('hidden');
        showToast(options.message || 'Sesión cerrada de forma segura.', 'info');
      }
    } finally {
      state.logoutInProgress = false;
    }
  }

  async function init() {
    renderDemoCredentials();
    bindEvents();
    bindPrivacyGuardListeners();

    const existing = await restoreSession();
    if (existing) {
      if (isStoredIdleExpired()) {
        await performFullLogout({ reason: 'inactivity' });
      } else {
        handleAuthenticatedBundle(existing, false);
      }
    } else {
      clearPersistedActivity();
      showLoginView();
    }
  }

  function renderDemoCredentials() {
    const hints = getDemoHints();
    if (!hints.length) return;

    el.demoBox.classList.remove('hidden');
    el.demoList.innerHTML = hints
      .map((item) => {
        const badge = item.isFirstLogin
          ? '<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">1° ingreso</span>'
          : '<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">Clave cambiada</span>';

        return `
      <button
        type="button"
        data-cedula="${item.cedula}"
        data-first="${item.isFirstLogin ? '1' : '0'}"
        class="demo-fill-btn w-full text-left px-3 py-2 rounded-xl border border-slate-200 hover:border-itvec-navy/40 hover:bg-slate-50 transition flex items-center justify-between gap-2"
      >
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold text-slate-800">C.C. ${item.cedula}</span>
            ${badge}
          </div>
          <span class="block text-[11px] text-slate-500 truncate">${item.hint}</span>
        </div>
        <span class="text-[11px] font-semibold text-itvec-navy shrink-0">Usar →</span>
      </button>
    `;
      })
      .join('');

    el.demoList.querySelectorAll('.demo-fill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        el.inputCedula.value = btn.dataset.cedula;
        el.inputPassword.value = btn.dataset.first === '1' ? btn.dataset.cedula : '';
        hideLoginError();
        if (btn.dataset.first === '1') {
          el.inputCedula.focus();
        } else {
          el.inputPassword.focus();
        }
      });
    });
  }

  function bindEvents() {
    // Selector de perfil en pantalla de ingreso (Estudiante / Profesor / Administrador)
    const setLoginProfile = (profile) => {
      state.selectedLoginProfile = profile;
      const isStudent = profile === 'estudiante';
      const isTeacher = profile === 'profesor';
      const isAdmin = profile === 'admin';

      const activeBase = 'py-2 px-2 rounded-lg text-[11px] sm:text-xs font-bold text-white shadow-sm transition flex items-center justify-center gap-1';
      const inactiveBase = 'py-2 px-2 rounded-lg text-[11px] sm:text-xs font-semibold text-slate-600 hover:text-itvec-navy transition flex items-center justify-center gap-1';

      if (el.btnRoleStudent) {
        el.btnRoleStudent.className = isStudent ? `${activeBase} bg-itvec-navy` : inactiveBase;
        el.btnRoleStudent.setAttribute('aria-selected', String(isStudent));
      }
      if (el.btnRoleTeacher) {
        el.btnRoleTeacher.className = isTeacher ? `${activeBase} bg-[#0D9488]` : inactiveBase;
        el.btnRoleTeacher.setAttribute('aria-selected', String(isTeacher));
      }
      if (el.btnRoleAdmin) {
        el.btnRoleAdmin.className = isAdmin ? `${activeBase} bg-itvec-indigo` : inactiveBase;
        el.btnRoleAdmin.setAttribute('aria-selected', String(isAdmin));
      }

      if (isStudent) {
        if (el.loginRoleHint) {
          el.loginRoleHint.innerHTML =
            'Ingresa con tu número de cédula (sin puntos ni espacios). Si es tu <strong>primer ingreso</strong>, úsala también como contraseña inicial.';
        }
        if (el.labelLoginUser) el.labelLoginUser.textContent = 'Usuario (Número de Cédula)';
        if (el.inputCedula) el.inputCedula.placeholder = 'Ej. 1381828';
        if (el.inputPassword) el.inputPassword.placeholder = 'Tu contraseña (o tu cédula si es 1° ingreso)';
        if (el.btnLoginLabel) el.btnLoginLabel.textContent = 'Ingresar como Estudiante';
        if (el.btnLogin) {
          el.btnLogin.className =
            'w-full py-2.5 px-4 rounded-xl bg-itvec-navy hover:bg-itvec-navyLight text-white font-semibold text-sm shadow-md shadow-itvec-navy/20 transition flex items-center justify-center gap-2';
        }
        if (el.recoverUserRole) el.recoverUserRole.value = 'Estudiante';
      } else if (isTeacher) {
        if (el.loginRoleHint) {
          el.loginRoleHint.innerHTML =
            'Ingresa con tu <strong>código docente</strong> (o cédula registrada). Si es tu <strong>primer ingreso</strong>, úsalo también como contraseña inicial.';
        }
        if (el.labelLoginUser) el.labelLoginUser.textContent = 'Usuario (Código Docente o Cédula)';
        if (el.inputCedula) el.inputCedula.placeholder = 'Ej. 34084927';
        if (el.inputPassword) el.inputPassword.placeholder = 'Tu contraseña (o tu código si es 1° ingreso)';
        if (el.btnLoginLabel) el.btnLoginLabel.textContent = 'Ingresar como Profesor';
        if (el.btnLogin) {
          el.btnLogin.className =
            'w-full py-2.5 px-4 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white font-semibold text-sm shadow-md shadow-teal-900/20 transition flex items-center justify-center gap-2';
        }
        if (el.recoverUserRole) el.recoverUserRole.value = 'Profesor(a)';
      } else {
        if (el.loginRoleHint) {
          el.loginRoleHint.innerHTML =
            'Acceso exclusivo para <strong>Dirección y Coordinación Académica ITVEC</strong>. Ingresa con tu cédula de administrador y contraseña personal.';
        }
        if (el.labelLoginUser) el.labelLoginUser.textContent = 'Usuario (Cédula Administrador)';
        if (el.inputCedula) el.inputCedula.placeholder = 'Ej. 80233439';
        if (el.inputPassword) el.inputPassword.placeholder = 'Tu contraseña de administrador';
        if (el.btnLoginLabel) el.btnLoginLabel.textContent = 'Ingresar como Administrador';
        if (el.btnLogin) {
          el.btnLogin.className =
            'w-full py-2.5 px-4 rounded-xl bg-itvec-indigo hover:bg-itvec-navy text-white font-semibold text-sm shadow-md shadow-indigo-900/20 transition flex items-center justify-center gap-2';
        }
        if (el.recoverUserRole) el.recoverUserRole.value = 'Profesor(a)';
      }
      hideLoginError();
    };

    el.btnRoleStudent?.addEventListener('click', () => setLoginProfile('estudiante'));
    el.btnRoleTeacher?.addEventListener('click', () => setLoginProfile('profesor'));
    el.btnRoleAdmin?.addEventListener('click', () => setLoginProfile('admin'));
    setLoginProfile('estudiante');

    // Login
    el.inputCedula?.addEventListener('input', () => {
      el.loginInactivityBanner?.classList.add('hidden');
    });
    el.inputPassword?.addEventListener('input', () => {
      el.loginInactivityBanner?.classList.add('hidden');
    });

    el.loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideLoginError();
      el.loginInactivityBanner?.classList.add('hidden');
      try {
        const bundle = await loginStudent(el.inputCedula.value, el.inputPassword.value);
        resetPasswordVisibility();
        logPortalActivity(
          'login',
          bundle.isAdmin
            ? 'Ingreso Administrador'
            : bundle.isTeacher
              ? 'Ingreso Profesor'
              : 'Ingreso Estudiante'
        );
        handleAuthenticatedBundle(bundle, true);
      } catch (err) {
        showLoginError(err.message || 'Error al iniciar sesión.');
      }
    });

    // Monitor global de actividad para cierre automático tras 3 minutos de inactividad
    ['pointerdown', 'keydown', 'touchstart', 'scroll', 'wheel', 'click', 'input'].forEach((evt) => {
      document.addEventListener(evt, (e) => recordUserActivity(false, e.target), { passive: true, capture: true });
    });
    document.addEventListener('mousemove', (e) => recordUserActivity(true, e.target), { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && state.isAuthenticated) {
        checkIdleTimeout();
      }
    });
    global.addEventListener('focus', () => {
      if (state.isAuthenticated) {
        checkIdleTimeout();
      }
    });
    global.addEventListener('storage', (ev) => {
      if (ev.key !== IDLE_STORAGE_KEY || !state.isAuthenticated) return;
      if (!ev.newValue) {
        performFullLogout({ reason: 'inactivity' });
        return;
      }
      const remoteTs = Number(ev.newValue);
      if (Number.isFinite(remoteTs) && remoteTs > state.lastActivityAt) {
        state.lastActivityAt = remoteTs;
        if (state.idleWarningOpen && IDLE_TIMEOUT_MS - (Date.now() - remoteTs) > IDLE_WARNING_WINDOW_MS) {
          hideIdleWarningModal();
        }
      }
    });

    el.btnIdleStay?.addEventListener('click', () => {
      hideIdleWarningModal();
      recordUserActivity(false);
      persistLastActivity(state.lastActivityAt);
      showToast('Sesión renovada por 3 minutos más.', 'success');
    });

    el.btnIdleLogout?.addEventListener('click', () => {
      performFullLogout({ message: 'Sesión cerrada de forma segura.' });
    });

    document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.togglePassword);
        if (!target) return;
        const nextVisible = target.type === 'password';
        target.type = nextVisible ? 'text' : 'password';
        syncPasswordToggleBtn(btn, nextVisible);
      });
    });

    el.btnResetDemoPasswords.addEventListener('click', () => {
      resetAllLocalPasswords();
      renderDemoCredentials();
      showToast('Todas las contraseñas locales fueron restablecidas al primer ingreso (clave = cédula).', 'info');
    });

    // Modal de recuperación automática por correo (código 6 dígitos) y respaldo WhatsApp
    const showRecoveryFeedback = (box, message, kind) => {
      if (!box) return;
      if (!message) {
        box.classList.add('hidden');
        box.textContent = '';
        return;
      }
      const cls =
        kind === 'success'
          ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
          : 'bg-red-50 border border-red-200 text-red-700';
      box.className = `rounded-xl px-3.5 py-2.5 text-xs font-medium ${cls}`;
      box.textContent = message;
      box.classList.remove('hidden');
    };

    const resetOtpModalSteps = () => {
      el.otpStep1?.classList.remove('hidden');
      el.otpStep2?.classList.add('hidden');
      if (el.recoverOtpCode) el.recoverOtpCode.value = '';
      if (el.recoverNewPassword) el.recoverNewPassword.value = '';
      if (el.recoverConfirmPassword) el.recoverConfirmPassword.value = '';
      resetPasswordVisibility();
      showRecoveryFeedback(el.recoverPwdFeedback, '');
      showRecoveryFeedback(el.recoverUserFeedback, '');
      if (el.recoverPwdFallback) el.recoverPwdFallback.open = false;
    };

    const setRecoveryTab = (tab) => {
      const isUser = tab === 'user';
      el.panelRecoverPassword?.classList.toggle('hidden', isUser);
      el.panelRecoverUser?.classList.toggle('hidden', !isUser);
      if (el.tabRecoverPassword && el.tabRecoverUser) {
        el.tabRecoverPassword.className = isUser
          ? 'py-1.5 px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-itvec-navy transition'
          : 'py-1.5 px-2.5 rounded-lg text-xs font-bold bg-white text-itvec-navy shadow-sm transition';
        el.tabRecoverUser.className = isUser
          ? 'py-1.5 px-2.5 rounded-lg text-xs font-bold bg-white text-itvec-navy shadow-sm transition'
          : 'py-1.5 px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-itvec-navy transition';
      }
    };

    const closeForgotModal = () => el.forgotPasswordModal?.classList.add('hidden');
    el.btnForgotPassword?.addEventListener('click', () => {
      resetOtpModalSteps();
      if (el.recoverPwdCedula && el.inputCedula?.value?.trim()) {
        el.recoverPwdCedula.value = el.inputCedula.value.trim();
      }
      setRecoveryTab('password');
      el.forgotPasswordModal?.classList.remove('hidden');
      el.recoverPwdCedula?.focus();
    });
    el.tabRecoverPassword?.addEventListener('click', () => setRecoveryTab('password'));
    el.tabRecoverUser?.addEventListener('click', () => {
      setRecoveryTab('user');
      el.recoverUserEmail?.focus();
    });
    el.btnCloseForgotModal?.addEventListener('click', closeForgotModal);
    el.btnOkForgotModal?.addEventListener('click', closeForgotModal);
    el.btnOkForgotModal2?.addEventListener('click', closeForgotModal);
    el.forgotPasswordModal?.addEventListener('click', (e) => {
      if (e.target === el.forgotPasswordModal) closeForgotModal();
    });

    // Paso 1 OTP: enviar código de 6 dígitos al correo registrado
    el.btnSendRecoveryCode?.addEventListener('click', async () => {
      const cedula = el.recoverPwdCedula?.value?.trim() || '';
      showRecoveryFeedback(el.recoverPwdFeedback, '');
      const origTxt = el.btnSendRecoveryCode.textContent;
      el.btnSendRecoveryCode.disabled = true;
      el.btnSendRecoveryCode.textContent = 'Enviando código...';
      try {
        const res = await requestPasswordRecoveryCode(cedula);
        if (el.otpSentBanner) {
          el.otpSentBanner.textContent =
            res.message ||
            `Si tu cuenta tiene un correo de recuperación registrado, enviamos un código de 6 dígitos (válido por ${res.expiresInMinutes || 10} min). Revisa también tu carpeta de spam o usa el respaldo por WhatsApp abajo.`;
        }
        el.otpStep1?.classList.add('hidden');
        el.otpStep2?.classList.remove('hidden');
        el.recoverOtpCode?.focus();
      } catch (err) {
        showRecoveryFeedback(el.recoverPwdFeedback, err.message, 'error');
        if (err.noEmailRegistered && el.recoverPwdFallback) {
          el.recoverPwdFallback.open = true;
        }
      } finally {
        el.btnSendRecoveryCode.disabled = false;
        el.btnSendRecoveryCode.textContent = origTxt;
      }
    });

    el.btnResendRecoveryCode?.addEventListener('click', () => {
      el.otpStep2?.classList.add('hidden');
      el.otpStep1?.classList.remove('hidden');
      showRecoveryFeedback(el.recoverPwdFeedback, '');
      el.recoverPwdCedula?.focus();
    });

    // Paso 2 OTP: verificar código y actualizar contraseña
    el.btnVerifyRecoveryCode?.addEventListener('click', async () => {
      const cedula = el.recoverPwdCedula?.value?.trim() || '';
      const code = el.recoverOtpCode?.value?.trim() || '';
      const newPassword = el.recoverNewPassword?.value || '';
      const confirmPassword = el.recoverConfirmPassword?.value || '';
      showRecoveryFeedback(el.recoverPwdFeedback, '');
      const origTxt = el.btnVerifyRecoveryCode.textContent;
      el.btnVerifyRecoveryCode.disabled = true;
      el.btnVerifyRecoveryCode.textContent = 'Verificando código...';
      try {
        const res = await verifyAndResetPasswordWithCode({
          cedula,
          code,
          newPassword,
          confirmPassword,
        });
        showRecoveryFeedback(el.recoverPwdFeedback, res.message, 'success');
        showToast('¡Contraseña restablecida! Ya puedes iniciar sesión.', 'success');
        if (el.inputCedula && cedula) el.inputCedula.value = cedula.replace(/\D/g, '');
        if (el.inputPassword) el.inputPassword.value = '';
        setTimeout(() => {
          closeForgotModal();
          el.inputPassword?.focus();
        }, 1200);
      } catch (err) {
        showRecoveryFeedback(el.recoverPwdFeedback, err.message, 'error');
      } finally {
        el.btnVerifyRecoveryCode.disabled = false;
        el.btnVerifyRecoveryCode.textContent = origTxt;
      }
    });

    // Pestaña 2: recuperar usuario por correo electrónico
    el.btnSendUserEmail?.addEventListener('click', async () => {
      const email = el.recoverUserEmail?.value?.trim() || '';
      showRecoveryFeedback(el.recoverUserFeedback, '');
      const origTxt = el.btnSendUserEmail.textContent;
      el.btnSendUserEmail.disabled = true;
      el.btnSendUserEmail.textContent = 'Enviando recordatorio...';
      try {
        const res = await requestUsernameRecoveryByEmail(email);
        showRecoveryFeedback(el.recoverUserFeedback, res.message, 'success');
      } catch (err) {
        showRecoveryFeedback(el.recoverUserFeedback, err.message, 'error');
      } finally {
        el.btnSendUserEmail.disabled = false;
        el.btnSendUserEmail.textContent = origTxt;
      }
    });

    el.btnCopyResetMsg?.addEventListener('click', async () => {
      const typedCed =
        el.recoverPwdCedula?.value?.trim() || el.inputCedula?.value?.trim() || '[mi cédula o código]';
      const msg = `Hola Coordinación Académica ITVEC, solicito por favor restablecer mi contraseña del Portal Académico. Mi usuario es: ${typedCed}.`;
      try {
        await navigator.clipboard.writeText(msg);
        showToast('Solicitud de clave copiada. Pégala en WhatsApp para enviarla a Coordinación.', 'success');
      } catch {
        showToast(msg, 'info');
      }
    });
    el.btnCopyUserMsg?.addEventListener('click', async () => {
      const roleTxt = el.recoverUserRole?.value || 'Estudiante';
      const nameTxt = el.recoverUserName?.value?.trim() || '[mi nombre completo]';
      const msg = `Hola Coordinación Académica ITVEC, olvidé mi usuario/código de ingreso al Portal Académico. Soy ${roleTxt}: ${nameTxt}. ¿Podrían confirmármelo por favor?`;
      try {
        await navigator.clipboard.writeText(msg);
        showToast('Solicitud de usuario copiada. Pégala en WhatsApp para enviarla a Coordinación.', 'success');
      } catch {
        showToast(msg, 'info');
      }
    });

    // Banner rápido en Dashboard para registrar correo de recuperación
    el.bannerRecoveryEmailForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const account = state.authAccount || state.student;
      if (!account) return;
      const email = el.bannerRecoveryEmailInput?.value?.trim() || '';
      const origTxt = el.btnBannerSaveEmail?.textContent || 'Guardar';
      if (el.btnBannerSaveEmail) {
        el.btnBannerSaveEmail.disabled = true;
        el.btnBannerSaveEmail.textContent = 'Guardando...';
      }
      try {
        const saved = await saveRecoveryEmail({
          cedula: account.cedula,
          role: state.role,
          email,
        });
        state.recoveryEmail = saved;
        el.recoveryEmailBanner?.classList.add('hidden');
        logPortalActivity('registro_correo', 'Correo registrado desde aviso superior');
        showToast(`Correo de recuperación guardado (${saved}).`, 'success');
      } catch (err) {
        showToast(err.message || 'No se pudo guardar tu correo de recuperación.', 'error');
      } finally {
        if (el.btnBannerSaveEmail) {
          el.btnBannerSaveEmail.disabled = false;
          el.btnBannerSaveEmail.textContent = origTxt;
        }
      }
    });

    el.btnDismissEmailBanner?.addEventListener('click', () => {
      state.recoveryEmailBannerDismissed = true;
      el.recoveryEmailBanner?.classList.add('hidden');
    });

    // Guardar solo el correo desde la vista de Cambiar Contraseña (modo voluntario)
    el.btnSaveOnlyEmail?.addEventListener('click', async () => {
      hidePwdError();
      const account = state.authAccount || state.student;
      if (!account) return;
      const email = el.inputRecoveryEmail?.value?.trim() || '';
      if (!email) {
        showPwdError('Ingresa un correo electrónico válido para guardarlo.');
        return;
      }
      try {
        const saved = await saveRecoveryEmail({
          cedula: account.cedula,
          role: state.role,
          email,
        });
        state.recoveryEmail = saved;
        el.recoveryEmailBanner?.classList.add('hidden');
        logPortalActivity('registro_correo', 'Correo actualizado en seguridad');
        showToast(`Correo de recuperación actualizado: ${saved}`, 'success');
        if (!state.mustChangePassword) {
          state.passwordChangeIsVoluntary = false;
          showDashboardOnly();
        }
      } catch (err) {
        showPwdError(err.message || 'No fue posible guardar tu correo de recuperación.');
      }
    });

    // Validación en vivo de nueva contraseña
    const updatePasswordChecklist = () => {
      const account = state.authAccount || state.student;
      if (!account) return;
      const { checks } = validateNewPassword(
        account.cedula,
        el.inputNewPassword.value,
        el.inputConfirmPassword.value
      );
      setRuleState(el.ruleLength, checks.minLength);
      setRuleState(el.ruleAlphanum, checks.alphanum);
      setRuleState(el.ruleNotCedula, checks.notCedula);
      setRuleState(el.ruleMatch, checks.matches);
    };

    el.inputNewPassword.addEventListener('input', updatePasswordChecklist);
    el.inputConfirmPassword.addEventListener('input', updatePasswordChecklist);

    // Guardar nueva contraseña
    el.pwdChangeForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hidePwdError();
      const account = state.authAccount || state.student;
      if (!account) return;
      try {
        await changeStudentPassword(
          account.cedula,
          el.inputNewPassword.value,
          el.inputConfirmPassword.value
        );
        const recEmailInput = el.inputRecoveryEmail?.value?.trim() || '';
        if (recEmailInput) {
          try {
            const savedEmail = await saveRecoveryEmail({
              cedula: account.cedula,
              role: state.role,
              email: recEmailInput,
            });
            state.recoveryEmail = savedEmail;
            el.recoveryEmailBanner?.classList.add('hidden');
          } catch (emailErr) {
            showToast(emailErr.message || 'Contraseña guardada, pero revisa el formato de tu correo.', 'info');
          }
        }
        state.mustChangePassword = false;
        const wasVoluntary = state.passwordChangeIsVoluntary;
        state.passwordChangeIsVoluntary = false;
        logPortalActivity('cambio_clave', wasVoluntary ? 'Cambio voluntario' : 'Primer ingreso');
        el.pwdChangeForm.reset();
        renderDemoCredentials();
        if (state.isTeacher) {
          let teacherPayload = state.teacher
            ? {
                teacher: state.teacher,
                evaluations: state.teacherEvaluations,
                benchmarks: state.teacherBenchmarks,
                questionBenchmarks: state.teacherQuestionBenchmarks,
                courseImpacts: state.teacherCourseImpacts,
                comments: state.teacherComments,
                ranking: state.teacherRanking,
              }
            : null;
          if (!teacherPayload) {
            teacherPayload = await fetchTeacherBundle(account.cedula);
            state.teacher = teacherPayload.teacher;
            state.teacherEvaluations = teacherPayload.evaluations || [];
            state.teacherBenchmarks = teacherPayload.benchmarks || { global: null, byTipo: {} };
            state.teacherQuestionBenchmarks = teacherPayload.questionBenchmarks || {};
            state.teacherCourseImpacts = teacherPayload.courseImpacts || [];
            state.teacherComments = teacherPayload.comments || [];
            state.teacherRanking = teacherPayload.ranking || { global: null, bySemester: {} };
            if (teacherPayload.teacher?.nombreCompleto) {
              state.authAccount = {
                cedula: teacherPayload.teacher.codigoAcceso,
                nombreCompleto: teacherPayload.teacher.nombreCompleto,
              };
            }
          }
          enterTeacherDashboard(teacherPayload, false);
        } else {
          let studentPayload = state.student
            ? {
                student: state.student,
                records: state.allRecords,
                ranking: state.studentRanking,
              }
            : null;
          if (!studentPayload) {
            studentPayload = await fetchStudentBundle(account.cedula);
            state.student = studentPayload.student;
            state.allRecords = studentPayload.records || [];
            state.studentRanking = studentPayload.ranking || { global: null, bySemester: {} };
            if (studentPayload.student?.nombreCompleto) {
              state.authAccount = {
                cedula: studentPayload.student.cedula,
                nombreCompleto: studentPayload.student.nombreCompleto,
              };
            }
          }
          enterDashboard(studentPayload);
        }
        showToast(
          wasVoluntary
            ? 'Tu contraseña se actualizó correctamente.'
            : `¡Contraseña personal guardada! Bienvenido(a), ${account.nombreCompleto}`,
          'success'
        );
      } catch (err) {
        showPwdError(err.message || 'No fue posible actualizar la contraseña.');
      }
    });

    // Buscador, filtro por semestre y selector de estudiantes en Modo Administrador + Vista General (D)
    el.adminStudentSemester?.addEventListener('change', async (e) => {
      if (!state.isAdmin) return;
      await handleAdminStudentSemesterChange(e.target.value || 'ALL');
    });

    el.adminStudentSearch?.addEventListener('input', (e) => {
      state.adminSearchQuery = e.target.value;
      renderAdminToolbar();
    });

    el.btnAdminOverview?.addEventListener('click', async () => {
      if (!state.isAdmin) return;
      state.adminTeachersActive = false;
      state.adminTeacherDetailActive = false;
      state.adminActivityActive = false;
      state.adminOverviewActive = !state.adminOverviewActive;
      await syncAdminViewMode();
    });

    el.btnAdminTeachers?.addEventListener('click', async () => {
      if (!state.isAdmin) return;
      state.adminOverviewActive = false;
      state.adminTeacherDetailActive = false;
      state.adminActivityActive = false;
      state.adminTeachersActive = !state.adminTeachersActive;
      await syncAdminViewMode();
    });

    el.btnAdminActivity?.addEventListener('click', async () => {
      if (!state.isAdmin) return;
      state.adminOverviewActive = false;
      state.adminTeachersActive = false;
      state.adminTeacherDetailActive = false;
      state.adminActivityActive = !state.adminActivityActive;
      await syncAdminViewMode();
    });

    el.btnAdminActivityRefresh?.addEventListener('click', async () => {
      if (!state.isAdmin) return;
      await loadAndRenderAdminActivity(true);
    });

    el.btnAdminActivityExportCsv?.addEventListener('click', () => {
      if (!state.isAdmin) return;
      exportAdminActivityCsv();
    });

    el.actFilterEvent?.addEventListener('change', () => renderAdminActivityEvents());
    el.actFilterRole?.addEventListener('change', () => renderAdminActivityEvents());
    el.actAccountsFilterStatus?.addEventListener('change', () => renderAdminActivityAccounts());
    el.actAccountsFilterRole?.addEventListener('change', () => renderAdminActivityAccounts());

    el.btnBackToAdminTeachers?.addEventListener('click', async () => {
      if (!state.isAdmin) return;
      state.adminTeacherDetailActive = false;
      state.adminActivityActive = false;
      state.adminTeachersActive = true;
      await syncAdminViewMode();
    });

    el.adminTeachersSemester?.addEventListener('change', async (e) => {
      if (!state.isAdmin) return;
      await handleAdminTeacherSemesterChange(e.target.value || 'ALL');
    });

    el.adminTeacherSemester?.addEventListener('change', async (e) => {
      if (!state.isAdmin) return;
      await handleAdminTeacherSemesterChange(e.target.value || 'ALL');
    });

    el.adminTeacherSearch?.addEventListener('input', (e) => {
      state.adminTeacherSearchQuery = e.target.value;
      renderAdminTeacherControls();
      if (state.adminTeachersActive) {
        renderAdminTeachersOverview();
      }
    });

    el.adminTeacherSelect?.addEventListener('change', async (e) => {
      const code = e.target.value;
      if (!code || code === 'ALL') {
        state.adminTeacherDetailActive = false;
        state.adminTeachersActive = true;
        await syncAdminViewMode();
        return;
      }
      await openAdminTeacherDetail(code);
    });

    el.adminPrevTeacher?.addEventListener('click', async () => {
      const list = getFilteredAdminTeachers();
      if (!state.isAdmin || list.length === 0) return;
      const idx = list.findIndex((t) => t.codigoAcceso === state.teacher?.codigoAcceso);
      const nextIdx = idx <= 0 ? list.length - 1 : idx - 1;
      await openAdminTeacherDetail(list[nextIdx].codigoAcceso);
    });

    el.adminNextTeacher?.addEventListener('click', async () => {
      const list = getFilteredAdminTeachers();
      if (!state.isAdmin || list.length === 0) return;
      const idx = list.findIndex((t) => t.codigoAcceso === state.teacher?.codigoAcceso);
      const nextIdx = idx < 0 || idx >= list.length - 1 ? 0 : idx + 1;
      await openAdminTeacherDetail(list[nextIdx].codigoAcceso);
    });

    el.btnAdminTeachersExportCsv?.addEventListener('click', () => {
      exportAdminTeachersCsv();
    });

    el.teacherCourseFilter?.addEventListener('change', (e) => {
      state.teacherFilters.course = e.target.value;
      renderTeacherView();
    });

    el.teacherDimensionFilter?.addEventListener('change', (e) => {
      state.teacherFilters.dimension = e.target.value;
      renderTeacherView();
    });

    el.btnTeacherResetFilters?.addEventListener('click', () => {
      state.teacherFilters = { course: 'ALL', dimension: 'ALL' };
      if (el.teacherCourseFilter) el.teacherCourseFilter.value = 'ALL';
      if (el.teacherDimensionFilter) el.teacherDimensionFilter.value = 'ALL';
      renderTeacherView();
    });

    el.adminOverviewSemester?.addEventListener('change', () => {
      const semVal = el.adminOverviewSemester.value || 'ALL';
      state.adminStudentSemester = semVal;
      if (
        el.adminStudentSemester &&
        [...el.adminStudentSemester.options].some((o) => o.value === semVal)
      ) {
        el.adminStudentSemester.value = semVal;
      }
      renderAdminToolbar();
      populateAdminOverviewSubjects(true);
      renderAdminOverview();
    });

    el.adminOverviewSubject?.addEventListener('change', () => {
      renderAdminOverview();
    });

    el.btnOvClearSubject?.addEventListener('click', () => {
      if (el.adminOverviewSubject) {
        el.adminOverviewSubject.value = 'ALL';
      }
      renderAdminOverview();
    });

    el.btnAdminExportCsv?.addEventListener('click', () => {
      exportAdminOverviewCsv();
    });

    el.adminStudentSelect.addEventListener('change', async (e) => {
      const selectedVal = e.target.value;
      if (!selectedVal) return;
      state.adminActivityActive = false;
      if (selectedVal === 'ALL') {
        state.adminTeachersActive = false;
        state.adminTeacherDetailActive = false;
        state.adminOverviewActive = true;
        await syncAdminViewMode();
        return;
      }
      state.adminOverviewActive = false;
      state.adminTeachersActive = false;
      state.adminTeacherDetailActive = false;
      await syncAdminViewMode();
      await loadAdminSelectedStudent(selectedVal);
    });

    el.adminPrevStudent.addEventListener('click', async () => {
      const list = getFilteredAdminStudents();
      if (!state.isAdmin || list.length === 0) return;
      if (state.adminOverviewActive || state.adminActivityActive) {
        state.adminOverviewActive = false;
        state.adminActivityActive = false;
        await syncAdminViewMode();
      }
      const idx = list.findIndex((s) => s.cedula === state.student?.cedula);
      const nextIdx = idx <= 0 ? list.length - 1 : idx - 1;
      await loadAdminSelectedStudent(list[nextIdx].cedula);
    });

    el.adminNextStudent.addEventListener('click', async () => {
      const list = getFilteredAdminStudents();
      if (!state.isAdmin || list.length === 0) return;
      if (state.adminOverviewActive || state.adminActivityActive) {
        state.adminOverviewActive = false;
        state.adminActivityActive = false;
        await syncAdminViewMode();
      }
      const idx = list.findIndex((s) => s.cedula === state.student?.cedula);
      const nextIdx = idx < 0 || idx >= list.length - 1 ? 0 : idx + 1;
      await loadAdminSelectedStudent(list[nextIdx].cedula);
    });

    el.btnCancelPasswordChange.addEventListener('click', () => {
      if (state.mustChangePassword) return;
      state.passwordChangeIsVoluntary = false;
      el.pwdChangeForm.reset();
      hidePwdError();
      showDashboardOnly();
    });

    el.btnLogoutFromPwd?.addEventListener('click', async () => {
      await performFullLogout({ message: 'Sesión cerrada.' });
    });

    el.btnOpenChangePassword.addEventListener('click', () => {
      if (!state.authAccount && !state.student) return;
      state.passwordChangeIsVoluntary = true;
      showPasswordChangeView(false);
    });

    // Cerrar sesión
    el.btnLogout.addEventListener('click', async () => {
      await performFullLogout({ message: 'Sesión cerrada de forma segura.' });
    });

    // Filtros reactivos (RF-04)
    el.filterSemester.addEventListener('change', (e) => {
      state.filters.semester = e.target.value;
      if (state.filters.semester !== 'ALL') {
        const matching = state.allRecords.find(
          (r) => String(r.semestreNum) === state.filters.semester
        );
        if (matching && state.filters.period !== 'ALL' && state.filters.period !== matching.periodo) {
          state.filters.period = 'ALL';
          el.filterPeriod.value = 'ALL';
        }
      }
      applyFiltersAndRender();
    });

    el.filterPeriod.addEventListener('change', (e) => {
      state.filters.period = e.target.value;
      if (state.filters.period !== 'ALL') {
        const matching = state.allRecords.find((r) => r.periodo === state.filters.period);
        if (
          matching &&
          state.filters.semester !== 'ALL' &&
          String(matching.semestreNum) !== state.filters.semester
        ) {
          state.filters.semester = 'ALL';
          el.filterSemester.value = 'ALL';
        }
      }
      applyFiltersAndRender();
    });

    el.filterStatus.addEventListener('change', (e) => {
      state.filters.status = e.target.value;
      applyFiltersAndRender();
    });

    el.filterSearch.addEventListener('input', (e) => {
      state.filters.search = e.target.value;
      applyFiltersAndRender();
    });

    el.btnResetFilters.addEventListener('click', () => {
      state.filters = { semester: 'ALL', period: 'ALL', status: 'ALL', search: '' };
      el.filterSemester.value = 'ALL';
      el.filterPeriod.value = 'ALL';
      el.filterStatus.value = 'ALL';
      el.filterSearch.value = '';
      applyFiltersAndRender();
    });

    // Ordenamiento de tabla (RF-06)
    document.querySelectorAll('th.sortable').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.dataset.sortKey;
        if (state.sort.key === key) {
          state.sort.dir = state.sort.dir === 'asc' ? 'desc' : 'asc';
        } else {
          state.sort.key = key;
          state.sort.dir = 'asc';
        }
        updateSortIndicators();
        renderTable();
      });
    });

    // Descargar PDF oficial (RF-07 — Estudiante o Evaluación Docente)
    el.btnDownloadPdf.addEventListener('click', async () => {
      if (state.isTeacher || state.adminTeacherDetailActive) {
        if (!state.teacher || state.teacherEvaluations.length === 0) {
          showToast('No hay evaluaciones docentes para exportar al PDF.', 'error');
          return;
        }
        el.btnDownloadPdf.disabled = true;
        suspendPrivacyShieldTemporarily(5000);
        try {
          await generateTeacherPdf({
            teacher: state.teacher,
            evaluations: state.teacherEvaluations,
            benchmarks: state.teacherBenchmarks,
            questionBenchmarks: state.teacherQuestionBenchmarks,
            courseImpacts: state.teacherCourseImpacts,
            comments: state.teacherComments,
            ranking: state.teacherRanking,
            selectedCourseKey: state.teacherFilters.course,
          });
          logPortalActivity('pdf_docente', state.teacher.nombreCompleto);
          showToast(`Informe de Evaluación Docente de ${state.teacher.nombreCompleto} descargado.`, 'success');
        } catch (err) {
          console.error(err);
          showToast(err.message || 'No se pudo generar el PDF docente.', 'error');
        } finally {
          el.btnDownloadPdf.disabled = false;
        }
        return;
      }

      if (!state.student) return;
      if (state.filteredRecords.length === 0) {
        showToast('No hay asignaturas visibles para exportar al PDF.', 'error');
        return;
      }
      el.btnDownloadPdf.disabled = true;
      suspendPrivacyShieldTemporarily(5000);
      try {
        const targetSemNum = resolvePdfSemesterNumber();
        const scopeLabel = getActiveScopeLabel();
        const kpis = computeKpis(state.filteredRecords);
        await generateAcademicPdf({
          student: state.student,
          records: getSortedRecords(state.filteredRecords),
          allRecords: state.allRecords,
          selectedSemester: targetSemNum,
          cohortAveragesMap: state.cohortAveragesMap,
          studentRanking: state.studentRanking,
          kpis,
          scopeLabel,
        });
        logPortalActivity(
          'pdf_estudiante',
          targetSemNum ? `${targetSemNum}° Semestre (${state.student.nombreCompleto})` : state.student.nombreCompleto
        );
        showToast(
          targetSemNum
            ? `Informe PDF del ${targetSemNum}° Semestre generado correctamente.`
            : 'Informe PDF generado correctamente.',
          'success'
        );
      } catch (err) {
        console.error(err);
        showToast(err.message || 'No se pudo generar el PDF. Revisa la consola.', 'error');
      } finally {
        el.btnDownloadPdf.disabled = false;
      }
    });

    // Descargar PDF de Historial Completo (1° a 6° Semestre — G)
    el.btnDownloadHistoryPdf?.addEventListener('click', async () => {
      if (!state.student || state.allRecords.length === 0) return;
      el.btnDownloadHistoryPdf.disabled = true;
      suspendPrivacyShieldTemporarily(5000);
      try {
        await generateFullHistoryPdf({
          student: state.student,
          allRecords: state.allRecords,
          studentRanking: state.studentRanking,
        });
        logPortalActivity('pdf_historial', state.student.nombreCompleto);
        showToast('Historial Académico Completo descargado en PDF.', 'success');
      } catch (err) {
        console.error(err);
        showToast(err.message || 'No se pudo generar el historial PDF.', 'error');
      } finally {
        el.btnDownloadHistoryPdf.disabled = false;
      }
    });

    el.btnPrint.addEventListener('click', () => {
      suspendPrivacyShieldTemporarily(15000);
      updatePrintMetadata();
      logPortalActivity(
        'imprimir',
        state.isTeacher || state.adminTeacherDetailActive
          ? state.teacher?.nombreCompleto || 'Vista docente'
          : state.student?.nombreCompleto || 'Vista estudiante'
      );
      global.print();
    });
  }

  function handleAuthenticatedBundle(bundle, showWelcomeToast) {
    state.role = bundle.role || (bundle.isAdmin ? 'admin' : bundle.isTeacher ? 'profesor' : 'estudiante');
    state.isAdmin = Boolean(bundle.isAdmin);
    state.isTeacher = Boolean(bundle.isTeacher);
    state.student = bundle.student || null;
    state.allRecords = bundle.records || [];
    state.studentRanking = bundle.ranking && !bundle.isTeacher ? bundle.ranking : { global: null, bySemester: {} };
    state.studentsList = bundle.studentsList || [];
    state.teacher = bundle.teacher || null;
    state.teacherEvaluations = bundle.evaluations || [];
    state.teacherBenchmarks = bundle.benchmarks || { global: null, byTipo: {} };
    state.teacherQuestionBenchmarks = bundle.questionBenchmarks || {};
    state.teacherCourseImpacts = bundle.courseImpacts || [];
    state.teacherComments = bundle.comments || [];
    state.teacherRanking = bundle.ranking && bundle.isTeacher ? bundle.ranking : { global: null, bySemester: {} };
    state.authAccount = bundle.authAccount || {
      cedula: bundle.teacher?.codigoAcceso || bundle.student?.cedula || '',
      nombreCompleto: bundle.teacher?.nombreCompleto || bundle.student?.nombreCompleto || '',
    };
    state.mustChangePassword = Boolean(bundle.mustChangePassword);
    startIdleMonitor();

    if (state.mustChangePassword) {
      state.passwordChangeIsVoluntary = false;
      showPasswordChangeView(true);
      return;
    }

    if (state.isTeacher) {
      enterTeacherDashboard(bundle, false);
    } else {
      enterDashboard(bundle);
      // Si el Administrador eligió ingresar como Profesor, abrir directo el Panel de Profesores
      if (state.isAdmin && state.selectedLoginProfile === 'profesor') {
        state.adminOverviewActive = false;
        state.adminTeacherDetailActive = false;
        state.adminTeachersActive = true;
        syncAdminViewMode();
      }
    }
    if (showWelcomeToast) {
      showToast(`Bienvenido(a), ${state.authAccount.nombreCompleto}`, 'success');
    }
  }

  async function loadAdminSelectedStudent(cedula) {
    if (!state.isAdmin || !cedula) return;
    try {
      el.adminStudentSelect.disabled = true;
      const bundle = await fetchStudentBundle(cedula);
      enterDashboard(bundle);
    } catch (err) {
      showToast(err.message || 'No se pudo cargar el estudiante seleccionado.', 'error');
    } finally {
      el.adminStudentSelect.disabled = false;
    }
  }

  async function ensureAdminAllGradesLoaded() {
    if (!state.isAdmin) return null;
    if (state.adminAllGrades) return state.adminAllGrades;
    if (!state.adminAllGradesLoading) {
      state.adminAllGradesLoading = fetchAllGradesForAdmin()
        .then((grades) => {
          state.adminAllGrades = grades || [];
          populateAdminStudentSemesters();
          renderAdminToolbar();
          return state.adminAllGrades;
        })
        .catch((err) => {
          state.adminAllGradesLoading = null;
          throw err;
        });
    }
    return state.adminAllGradesLoading;
  }

  function populateAdminStudentSemesters() {
    if (!el.adminStudentSemester || !state.isAdmin) return;
    const grades = state.adminAllGrades || [];
    const semMap = new Map();
    for (const r of grades) {
      if (typeof r.semestreNum !== 'number') continue;
      if (!(r.curso === 'SI' || typeof r.calificacion === 'number')) continue;
      if (!semMap.has(r.semestreNum)) {
        semMap.set(r.semestreNum, {
          num: r.semestreNum,
          label: r.semestreLabel || `${r.semestreNum}° Semestre`,
          periodo: r.periodo || '',
          cedulas: new Set(),
        });
      }
      semMap.get(r.semestreNum).cedulas.add(r.cedula);
    }

    if (semMap.size === 0) return;

    const ordered = [...semMap.values()].sort((a, b) => b.num - a.num);
    const totalCount = state.studentsList.length;
    el.adminStudentSemester.innerHTML =
      `<option value="ALL">Todos los semestres (${totalCount} est.)</option>` +
      ordered
        .map(
          (s) =>
            `<option value="${s.num}">${escapeHtml(s.label)}${s.periodo ? ` (${escapeHtml(s.periodo)})` : ''} · ${s.cedulas.size} est.</option>`
        )
        .join('');

    const validValues = new Set(['ALL', ...ordered.map((s) => String(s.num))]);
    if (!validValues.has(String(state.adminStudentSemester))) {
      state.adminStudentSemester = 'ALL';
    }
    el.adminStudentSemester.value = String(state.adminStudentSemester);
  }

  function getFilteredAdminStudents() {
    let list = state.studentsList || [];
    const semVal = String(state.adminStudentSemester || 'ALL');
    if (semVal !== 'ALL') {
      if (state.adminAllGrades && state.adminAllGrades.length > 0) {
        const cedSet = new Set(
          state.adminAllGrades
            .filter(
              (r) =>
                String(r.semestreNum) === semVal &&
                (r.curso === 'SI' || typeof r.calificacion === 'number')
            )
            .map((r) => r.cedula)
        );
        list = list.filter((s) => cedSet.has(s.cedula));
      } else {
        const semNum = Number(semVal);
        if (!Number.isNaN(semNum)) {
          list = list.filter((s) => Number(s.semestreActualNum) >= semNum);
        }
      }
    }

    const q = (state.adminSearchQuery || '').trim().toLowerCase();
    if (q) {
      const qDigits = q.replace(/[^\d]/g, '');
      list = list.filter(
        (s) =>
          s.nombreCompleto.toLowerCase().includes(q) ||
          String(s.cedula).includes(qDigits || q)
      );
    }
    return list;
  }

  async function handleAdminStudentSemesterChange(semVal) {
    state.adminStudentSemester = semVal || 'ALL';
    try {
      await ensureAdminAllGradesLoaded();
    } catch {
      // Mantiene respaldo local si falla la precarga
    }

    if (
      el.adminStudentSemester &&
      [...el.adminStudentSemester.options].some((o) => o.value === state.adminStudentSemester)
    ) {
      el.adminStudentSemester.value = state.adminStudentSemester;
    }

    if (
      el.adminOverviewSemester &&
      [...el.adminOverviewSemester.options].some((o) => o.value === state.adminStudentSemester)
    ) {
      el.adminOverviewSemester.value = state.adminStudentSemester;
    }

    renderAdminToolbar();

    if (state.adminOverviewActive) {
      populateAdminOverviewSubjects(true);
      renderAdminOverview();
      return;
    }

    const filtered = getFilteredAdminStudents();
    if (filtered.length > 0) {
      const currentInList = state.student && filtered.some((s) => s.cedula === state.student.cedula);
      if (!currentInList) {
        await loadAdminSelectedStudent(filtered[0].cedula);
        return;
      }
      if (state.adminStudentSemester === 'ALL') {
        state.filters.semester = 'ALL';
        state.filters.period = 'ALL';
        if (el.filterSemester) el.filterSemester.value = 'ALL';
        if (el.filterPeriod) el.filterPeriod.value = 'ALL';
        applyFiltersAndRender();
      } else if (state.allRecords.some((r) => String(r.semestreNum) === String(state.adminStudentSemester))) {
        state.filters.semester = String(state.adminStudentSemester);
        state.filters.period = 'ALL';
        if (el.filterSemester) el.filterSemester.value = String(state.adminStudentSemester);
        if (el.filterPeriod) el.filterPeriod.value = 'ALL';
        applyFiltersAndRender();
      }
    }
  }

  function getFilteredAdminTeachers() {
    const data = state.adminTeachersData || { teachers: [], evaluations: [] };
    let list = data.teachers || [];
    const semVal = String(state.adminTeacherSemester || 'ALL');
    if (semVal !== 'ALL') {
      const codeSet = new Set(
        (data.evaluations || [])
          .filter((e) => String(e.semestreNum) === semVal)
          .map((e) => e.codigoAcceso)
      );
      list = list.filter((t) => codeSet.has(t.codigoAcceso));
    }

    const q = (state.adminTeacherSearchQuery || '').trim().toLowerCase();
    if (q) {
      const qDigits = q.replace(/[^\d]/g, '');
      list = list.filter((t) => {
        if (t.nombreCompleto.toLowerCase().includes(q)) return true;
        if (String(t.codigoAcceso).toLowerCase().includes(qDigits || q)) return true;
        return (data.evaluations || []).some(
          (e) =>
            e.codigoAcceso === t.codigoAcceso &&
            (semVal === 'ALL' || String(e.semestreNum) === semVal) &&
            e.materia.toLowerCase().includes(q)
        );
      });
    }
    return list;
  }

  async function handleAdminTeacherSemesterChange(semVal) {
    state.adminTeacherSemester = semVal || 'ALL';
    if (
      el.adminTeacherSemester &&
      [...el.adminTeacherSemester.options].some((o) => o.value === state.adminTeacherSemester)
    ) {
      el.adminTeacherSemester.value = state.adminTeacherSemester;
    }
    if (
      el.adminTeachersSemester &&
      [...el.adminTeachersSemester.options].some((o) => o.value === state.adminTeacherSemester)
    ) {
      el.adminTeachersSemester.value = state.adminTeacherSemester;
    }

    renderAdminTeacherControls();

    if (state.adminTeachersActive) {
      renderAdminTeachersOverview();
      return;
    }

    if (state.adminTeacherDetailActive) {
      const filtered = getFilteredAdminTeachers();
      if (filtered.length === 0) {
        state.adminTeacherDetailActive = false;
        state.adminTeachersActive = true;
        await syncAdminViewMode();
        return;
      }
      const currentInList =
        state.teacher && filtered.some((t) => t.codigoAcceso === state.teacher.codigoAcceso);
      if (!currentInList) {
        await openAdminTeacherDetail(filtered[0].codigoAcceso);
        return;
      }
      if (state.adminTeacherSemester === 'ALL') {
        state.teacherFilters.course = 'ALL';
        if (el.teacherCourseFilter) el.teacherCourseFilter.value = 'ALL';
      } else {
        const semCourses = [
          ...new Set(
            state.teacherEvaluations
              .filter((e) => String(e.semestreNum) === String(state.adminTeacherSemester))
              .map((e) => `${e.semestreNum}||${e.materia}`)
          ),
        ];
        const nextCourse = semCourses.length === 1 ? semCourses[0] : 'ALL';
        state.teacherFilters.course = nextCourse;
        if (el.teacherCourseFilter) el.teacherCourseFilter.value = nextCourse;
      }
      renderTeacherView();
    }
  }

  function renderAdminToolbar() {
    if (!state.isAdmin || state.studentsList.length === 0) {
      el.adminToolbar.classList.add('hidden');
      return;
    }

    el.adminToolbar.classList.remove('hidden');
    const filteredList = getFilteredAdminStudents();
    const semVal = String(state.adminStudentSemester || 'ALL');

    if (!state.adminTeachersActive && !state.adminTeacherDetailActive && el.adminAccountLabel) {
      el.adminAccountLabel.textContent =
        semVal !== 'ALL'
          ? `C.C. ${formatCedula(state.authAccount.cedula)} · ${filteredList.length} est. (${semVal}° Sem)`
          : `C.C. ${formatCedula(state.authAccount.cedula)} · ${state.studentsList.length} estudiantes`;
    }

    if (
      el.adminStudentSemester &&
      [...el.adminStudentSemester.options].some((o) => o.value === semVal)
    ) {
      el.adminStudentSemester.value = semVal;
    }

    const allOptionLabel =
      semVal !== 'ALL'
        ? `Todos los estudiantes del ${semVal}° Sem (Resumen)`
        : 'Todos los estudiantes (Resumen)';

    el.adminStudentSelect.innerHTML =
      `<option value="ALL">${escapeHtml(allOptionLabel)}</option>` +
      (filteredList.length > 0
        ? filteredList
            .map(
              (s) =>
                `<option value="${escapeHtml(s.cedula)}">${escapeHtml(s.nombreCompleto)} — C.C. ${escapeHtml(s.cedula)}</option>`
            )
            .join('')
        : '<option value="ALL" disabled>Sin coincidencias...</option>');

    if (
      !state.adminOverviewActive &&
      state.student &&
      filteredList.some((s) => s.cedula === state.student.cedula)
    ) {
      el.adminStudentSelect.value = state.student.cedula;
    } else {
      el.adminStudentSelect.value = 'ALL';
    }

    const idx = filteredList.findIndex((s) => s.cedula === state.student?.cedula);
    el.adminStudentCounter.textContent = state.adminOverviewActive
      ? `${filteredList.length} / ${state.studentsList.length}`
      : filteredList.length > 0
        ? `${idx >= 0 ? idx + 1 : 1} / ${filteredList.length}`
        : '0 / 0';
  }

  function renderAdminTeacherControls() {
    if (!state.isAdmin || !el.adminTeacherSelect) return;
    const allTeachers = state.adminTeachersData?.teachers || [];
    const filtered = getFilteredAdminTeachers();
    const semVal = String(state.adminTeacherSemester || 'ALL');

    if (el.adminAccountLabel) {
      el.adminAccountLabel.textContent =
        semVal !== 'ALL'
          ? `C.C. ${formatCedula(state.authAccount.cedula)} · ${filtered.length} prof. (${semVal}° Sem)`
          : `C.C. ${formatCedula(state.authAccount.cedula)} · ${allTeachers.length} profesores`;
    }

    if (
      el.adminTeacherSemester &&
      [...el.adminTeacherSemester.options].some((o) => o.value === semVal)
    ) {
      el.adminTeacherSemester.value = semVal;
    }

    const allOptionLabel =
      semVal !== 'ALL'
        ? `Todos los profesores del ${semVal}° Sem (Resumen)`
        : 'Todos los profesores (Resumen)';

    el.adminTeacherSelect.innerHTML =
      `<option value="ALL">${escapeHtml(allOptionLabel)}</option>` +
      (filtered.length > 0
        ? filtered
            .map(
              (t) =>
                `<option value="${escapeHtml(t.codigoAcceso)}">${escapeHtml(t.nombreCompleto)} — ${escapeHtml(t.codigoAcceso)}</option>`
            )
            .join('')
        : '<option value="ALL" disabled>Sin coincidencias...</option>');

    if (
      state.adminTeacherDetailActive &&
      state.teacher &&
      filtered.some((t) => t.codigoAcceso === state.teacher.codigoAcceso)
    ) {
      el.adminTeacherSelect.value = state.teacher.codigoAcceso;
    } else {
      el.adminTeacherSelect.value = 'ALL';
    }

    const idx = filtered.findIndex((t) => t.codigoAcceso === state.teacher?.codigoAcceso);
    if (el.adminTeacherCounter) {
      el.adminTeacherCounter.textContent =
        state.adminTeacherDetailActive
          ? `${filtered.length > 0 ? (idx >= 0 ? idx + 1 : 1) : 0} / ${filtered.length}`
          : `${filtered.length} / ${allTeachers.length}`;
    }
  }

  async function syncAdminViewMode() {
    if (!state.isAdmin) return;

    const inTeacherScope = state.adminTeachersActive || state.adminTeacherDetailActive;
    const hideSelectors = state.adminActivityActive;
    el.adminStudentControls?.classList.toggle('hidden', inTeacherScope || hideSelectors);
    el.adminTeacherControls?.classList.toggle('hidden', !inTeacherScope || hideSelectors);
    if (!inTeacherScope && !hideSelectors) {
      renderAdminToolbar();
    }

    // 0. Vista Actividad / Visitas (Últimos 7 días — borrado automático)
    if (state.adminActivityActive) {
      el.btnAdminOverview.textContent = 'Resumen por Curso / Materia';
      if (el.btnAdminTeachers) el.btnAdminTeachers.textContent = 'Panel de Profesores';
      if (el.btnAdminActivity) el.btnAdminActivity.textContent = '← Volver a Estudiantes';
      if (el.adminAccountLabel) {
        el.adminAccountLabel.textContent = `C.C. ${formatCedula(state.authAccount.cedula)} · Registro 7 días`;
      }
      el.studentIndividualView.classList.add('hidden');
      el.adminOverviewSection.classList.add('hidden');
      el.adminTeachersSection?.classList.add('hidden');
      el.teacherDashboardView?.classList.add('hidden');
      el.adminActivitySection?.classList.remove('hidden');
      el.btnDownloadHistoryPdf?.classList.add('hidden');
      await loadAndRenderAdminActivity(false);
      return;
    }

    el.adminActivitySection?.classList.add('hidden');
    if (el.btnAdminActivity) el.btnAdminActivity.textContent = 'Actividad / Visitas';

    // 1. Vista Detalle de un Profesor (auditando desde Admin)
    if (state.adminTeacherDetailActive) {
      el.btnAdminOverview.textContent = 'Resumen por Curso / Materia';
      if (el.btnAdminTeachers) el.btnAdminTeachers.textContent = '← Panel de Profesores';
      el.studentIndividualView.classList.add('hidden');
      el.adminOverviewSection.classList.add('hidden');
      el.adminTeachersSection?.classList.add('hidden');
      el.teacherDashboardView?.classList.remove('hidden');
      el.btnDownloadHistoryPdf?.classList.add('hidden');
      if (el.btnDownloadPdfLabel) el.btnDownloadPdfLabel.textContent = 'Descargar PDF Docente';
      if (el.btnDownloadPdfLabelSm) el.btnDownloadPdfLabelSm.textContent = 'PDF';
      renderAdminTeacherControls();
      return;
    }

    // 2. Vista Panel Consolidado de Profesores
    if (state.adminTeachersActive) {
      el.btnAdminOverview.textContent = 'Resumen por Curso / Materia';
      if (el.btnAdminTeachers) el.btnAdminTeachers.textContent = '← Volver a Estudiantes';
      el.studentIndividualView.classList.add('hidden');
      el.adminOverviewSection.classList.add('hidden');
      el.teacherDashboardView?.classList.add('hidden');
      el.adminTeachersSection?.classList.remove('hidden');
      el.btnDownloadHistoryPdf?.classList.add('hidden');

      if (!state.adminTeachersData) {
        try {
          if (el.atTeachersTbody) {
            el.atTeachersTbody.innerHTML =
              '<tr><td colspan="7" class="px-4 py-8 text-center text-xs text-slate-500">Cargando evaluaciones de profesores...</td></tr>';
          }
          state.adminTeachersData = await fetchAllTeachersDataForAdmin();
        } catch (err) {
          showToast(err.message || 'No se pudo cargar el panel de profesores.', 'error');
          state.adminTeachersActive = false;
          el.adminTeachersSection?.classList.add('hidden');
          el.studentIndividualView.classList.remove('hidden');
          el.adminStudentControls?.classList.remove('hidden');
          el.adminTeacherControls?.classList.add('hidden');
          el.btnDownloadHistoryPdf?.classList.remove('hidden');
          if (el.btnAdminTeachers) el.btnAdminTeachers.textContent = 'Panel de Profesores';
          return;
        }
      }
      populateAdminTeachersSemesters();
      renderAdminTeacherControls();
      renderAdminTeachersOverview();
      return;
    }

    // 3. Vista Resumen General del Curso / Materia (Estudiantes)
    if (state.adminOverviewActive) {
      el.btnAdminOverview.textContent = '← Volver a Vista Individual';
      if (el.btnAdminTeachers) el.btnAdminTeachers.textContent = 'Panel de Profesores';
      el.studentIndividualView.classList.add('hidden');
      el.adminTeachersSection?.classList.add('hidden');
      el.teacherDashboardView?.classList.add('hidden');
      el.adminOverviewSection.classList.remove('hidden');
      el.btnDownloadHistoryPdf?.classList.remove('hidden');
      if (!state.adminAllGrades) {
        try {
          el.ovCohortTbody.innerHTML =
            '<tr><td colspan="7" class="px-4 py-8 text-center text-xs text-slate-500">Cargando consolidado del curso...</td></tr>';
          await ensureAdminAllGradesLoaded();
        } catch (err) {
          showToast(err.message || 'No se pudo cargar el resumen del curso.', 'error');
          state.adminOverviewActive = false;
          el.studentIndividualView.classList.remove('hidden');
          el.adminOverviewSection.classList.add('hidden');
          el.btnAdminOverview.textContent = 'Resumen por Curso / Materia';
          return;
        }
      }
      if (
        el.adminOverviewSemester &&
        [...el.adminOverviewSemester.options].some((o) => o.value === state.adminStudentSemester)
      ) {
        el.adminOverviewSemester.value = state.adminStudentSemester;
      }
      populateAdminOverviewSubjects(false);
      renderAdminOverview();
      return;
    }

    // 4. Vista Individual de Estudiante (por defecto en Admin)
    el.btnAdminOverview.textContent = 'Resumen por Curso / Materia';
    if (el.btnAdminTeachers) el.btnAdminTeachers.textContent = 'Panel de Profesores';
    el.adminOverviewSection.classList.add('hidden');
    el.adminTeachersSection?.classList.add('hidden');
    el.teacherDashboardView?.classList.add('hidden');
    el.studentIndividualView.classList.remove('hidden');
    el.btnDownloadHistoryPdf?.classList.remove('hidden');
    updatePdfButtonLabel();
  }

  // ===========================================================================
  // PANEL DE ACTIVIDAD Y VISITAS (EXCLUSIVO ADMINISTRADOR · AUTO-BORRADO 7 DÍAS)
  // ===========================================================================
  const ACTIVITY_EVENT_META = {
    login: { label: 'Ingreso', cls: 'bg-[#DBEAFE] text-[#1D4ED8]' },
    pdf_estudiante: { label: 'PDF Estudiante', cls: 'bg-[#D1FAE5] text-[#047857]' },
    pdf_historial: { label: 'PDF Historial', cls: 'bg-[#E0E7FF] text-[#3730A3]' },
    pdf_docente: { label: 'PDF Docente', cls: 'bg-[#CCFBF1] text-[#0F766E]' },
    imprimir: { label: 'Imprimir', cls: 'bg-slate-200 text-slate-700' },
    cambio_clave: { label: 'Cambió clave', cls: 'bg-[#FEF3C7] text-[#B45309]' },
    registro_correo: { label: 'Registró correo', cls: 'bg-[#F3E8FF] text-[#7E22CE]' },
  };

  function formatActivityDateTime(isoStr) {
    if (!isoStr) return 'Sin ingreso';
    try {
      return new Intl.DateTimeFormat('es-CO', {
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(new Date(isoStr));
    } catch {
      return String(isoStr);
    }
  }

  function renderRolePill(rol) {
    if (rol === 'admin') {
      return '<span class="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-itvec-navy">Admin</span>';
    }
    if (rol === 'profesor') {
      return '<span class="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-[#0F766E]">Profesor</span>';
    }
    return '<span class="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">Estudiante</span>';
  }

  async function loadAndRenderAdminActivity(showFeedbackToast) {
    if (!state.isAdmin) return;
    if (el.actEventsTbody) {
      el.actEventsTbody.innerHTML =
        '<tr><td colspan="6" class="px-4 py-8 text-center text-xs text-slate-500">Consultando actividad de los últimos 7 días...</td></tr>';
    }
    if (el.actAccountsTbody) {
      el.actAccountsTbody.innerHTML =
        '<tr><td colspan="6" class="px-4 py-8 text-center text-xs text-slate-500">Consultando estado de cuentas...</td></tr>';
    }
    if (el.btnAdminActivityRefresh) el.btnAdminActivityRefresh.disabled = true;

    try {
      state.adminActivityData = await fetchAdminActivityBundle();
      renderAdminActivityView();
      if (showFeedbackToast) {
        showToast('Registro de actividad actualizado (ventana automática de 7 días).', 'success');
      }
    } catch (err) {
      showToast(err.message || 'No se pudo cargar el registro de actividad.', 'error');
      if (el.actEventsTbody) {
        el.actEventsTbody.innerHTML =
          '<tr><td colspan="6" class="px-4 py-6 text-center text-xs text-rose-600">No fue posible cargar los registros.</td></tr>';
      }
    } finally {
      if (el.btnAdminActivityRefresh) el.btnAdminActivityRefresh.disabled = false;
    }
  }

  function renderAdminActivityView() {
    const data = state.adminActivityData || { events: [], accounts: [] };
    const events = data.events || [];
    const accounts = data.accounts || [];

    const loginEvents = events.filter((e) => e.evento === 'login');
    const uniqueLoginUsers = new Set(loginEvents.map((e) => e.usuario)).size;
    const pdfEvents = events.filter(
      (e) =>
        e.evento === 'pdf_estudiante' ||
        e.evento === 'pdf_historial' ||
        e.evento === 'pdf_docente' ||
        e.evento === 'imprimir'
    );
    const adoptedAccounts = accounts.filter((a) => Boolean(a.ultimoIngreso));
    const emailCount = accounts.filter((a) => a.tieneCorreo).length;
    const customPwdCount = accounts.filter((a) => a.cambioClave).length;

    if (el.actKpiLogins) el.actKpiLogins.textContent = String(loginEvents.length);
    if (el.actKpiLoginsSub) {
      el.actKpiLoginsSub.textContent = `${uniqueLoginUsers} usuario(s) único(s) · ${events.length} evento(s) total`;
    }
    if (el.actKpiPdfs) el.actKpiPdfs.textContent = String(pdfEvents.length);
    if (el.actKpiPdfsSub) {
      const onlyPdfs = events.filter((e) => e.evento.startsWith('pdf_')).length;
      const prints = events.filter((e) => e.evento === 'imprimir').length;
      el.actKpiPdfsSub.textContent = `${onlyPdfs} PDF(s) · ${prints} impresión(es)`;
    }
    if (el.actKpiAdopted) {
      el.actKpiAdopted.textContent = `${adoptedAccounts.length} / ${accounts.length}`;
    }
    if (el.actKpiAdoptedSub) {
      const pct = accounts.length > 0 ? Math.round((adoptedAccounts.length / accounts.length) * 100) : 0;
      el.actKpiAdoptedSub.textContent = `${pct}% del total ya ingresó al portal`;
    }
    if (el.actKpiEmails) el.actKpiEmails.textContent = String(emailCount);
    if (el.actKpiEmailsSub) {
      el.actKpiEmailsSub.textContent = `Claves personalizadas: ${customPwdCount}`;
    }

    renderAdminActivityEvents();
    renderAdminActivityAccounts();
  }

  function renderAdminActivityEvents() {
    if (!el.actEventsTbody) return;
    const events = state.adminActivityData?.events || [];
    const evFilter = el.actFilterEvent?.value || 'ALL';
    const roleFilter = el.actFilterRole?.value || 'ALL';

    const filtered = events.filter((e) => {
      if (roleFilter !== 'ALL' && e.rol !== roleFilter) return false;
      if (evFilter === 'ALL') return true;
      if (evFilter === 'pdf') return e.evento.startsWith('pdf_');
      return e.evento === evFilter;
    });

    if (el.actEventsCount) {
      el.actEventsCount.textContent = `Mostrando ${filtered.length} de ${events.length} evento(s) registrados en los últimos 7 días`;
    }

    el.actEventsTbody.innerHTML =
      filtered.length > 0
        ? filtered
            .map((e) => {
              const meta = ACTIVITY_EVENT_META[e.evento] || {
                label: e.evento,
                cls: 'bg-slate-100 text-slate-700',
              };
              return `
                <tr class="hover:bg-slate-50 transition-colors">
                  <td class="px-4 py-2.5 whitespace-nowrap text-xs font-medium text-slate-600">${escapeHtml(formatActivityDateTime(e.createdAt))}</td>
                  <td class="px-4 py-2.5">
                    <span class="font-semibold text-slate-900 block">${escapeHtml(e.nombre)}</span>
                    <span class="text-[11px] text-slate-500">${escapeHtml(e.usuario)}</span>
                  </td>
                  <td class="px-4 py-2.5 text-center">${renderRolePill(e.rol)}</td>
                  <td class="px-4 py-2.5 text-center">
                    <span class="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold ${meta.cls}">${escapeHtml(meta.label)}</span>
                  </td>
                  <td class="px-4 py-2.5 text-xs text-slate-600">${escapeHtml(e.detalle || '—')}</td>
                  <td class="px-4 py-2.5 text-center text-xs font-semibold text-slate-600">${escapeHtml(e.dispositivo)}</td>
                </tr>`;
            })
            .join('')
        : '<tr><td colspan="6" class="px-4 py-8 text-center text-xs text-slate-500">Aún no hay eventos registrados con este filtro en los últimos 7 días. Los nuevos ingresos y descargas aparecerán aquí automáticamente.</td></tr>';
  }

  function renderAdminActivityAccounts() {
    if (!el.actAccountsTbody) return;
    const accounts = state.adminActivityData?.accounts || [];
    const statusFilter = el.actAccountsFilterStatus?.value || 'ALL';
    const roleFilter = el.actAccountsFilterRole?.value || 'ALL';

    const filtered = accounts.filter((a) => {
      if (roleFilter !== 'ALL' && a.rol !== roleFilter) return false;
      if (statusFilter === 'ACTIVE' && !a.ultimoIngreso) return false;
      if (statusFilter === 'PENDING' && a.ultimoIngreso) return false;
      return true;
    });

    if (el.actAccountsCount) {
      el.actAccountsCount.textContent = `Mostrando ${filtered.length} de ${accounts.length} cuentas registradas`;
    }

    el.actAccountsTbody.innerHTML =
      filtered.length > 0
        ? filtered
            .map((a) => {
              const pwdBadge = a.cambioClave
                ? '<span class="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#D1FAE5] text-[#047857]">Personalizada</span>'
                : '<span class="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FEF3C7] text-[#B45309]">Inicial</span>';
              const mailBadge = a.tieneCorreo
                ? '<span class="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#D1FAE5] text-[#047857]">Registrado</span>'
                : '<span class="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500">Pendiente</span>';
              const lastLoginHtml = a.ultimoIngreso
                ? `<span class="text-xs font-semibold text-slate-700">${escapeHtml(formatActivityDateTime(a.ultimoIngreso))}</span>`
                : '<span class="text-xs text-slate-400">Sin ingresar</span>';
              return `
                <tr class="hover:bg-slate-50 transition-colors">
                  <td class="px-4 py-2.5">
                    <span class="font-semibold text-slate-900 block">${escapeHtml(a.nombre)}</span>
                    <span class="text-[11px] text-slate-500">${escapeHtml(a.usuario)}</span>
                  </td>
                  <td class="px-4 py-2.5 text-center">${renderRolePill(a.rol)}</td>
                  <td class="px-4 py-2.5 text-center whitespace-nowrap">${lastLoginHtml}</td>
                  <td class="px-4 py-2.5 text-center">${pwdBadge}</td>
                  <td class="px-4 py-2.5 text-center">${mailBadge}</td>
                  <td class="px-4 py-2.5 text-center font-bold text-itvec-navy">${a.eventos7d}</td>
                </tr>`;
            })
            .join('')
        : '<tr><td colspan="6" class="px-4 py-8 text-center text-xs text-slate-500">No hay cuentas que coincidan con este filtro.</td></tr>';
  }

  function exportAdminActivityCsv() {
    const events = state.adminActivityData?.events || [];
    if (events.length === 0) {
      showToast('No hay eventos de los últimos 7 días para exportar.', 'info');
      return;
    }
    const header = ['Fecha y Hora', 'Usuario', 'Nombre', 'Rol', 'Evento', 'Detalle', 'Dispositivo'];
    const lines = [header.join(';')];
    events.forEach((e) => {
      const evLabel = ACTIVITY_EVENT_META[e.evento]?.label || e.evento;
      lines.push(
        [
          sanitizeCsvCell(formatActivityDateTime(e.createdAt)),
          sanitizeCsvCell(e.usuario),
          sanitizeCsvCell(e.nombre),
          sanitizeCsvCell(e.rol),
          sanitizeCsvCell(evLabel),
          sanitizeCsvCell(e.detalle),
          sanitizeCsvCell(e.dispositivo),
        ].join(';')
      );
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Actividad_Portal_ITVEC_Ultimos_7_Dias.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Registro de actividad (últimos 7 días) exportado a CSV.', 'success');
  }

  // ===========================================================================
  // PANEL DE PROFESORES (MODO ADMINISTRADOR) Y DASHBOARD INDIVIDUAL DOCENTE
  // ===========================================================================
  function populateAdminTeachersSemesters() {
    if (!state.adminTeachersData) return;
    const allTeachers = state.adminTeachersData.teachers || [];
    const evals = state.adminTeachersData.evaluations || [];
    const sems = new Map();
    for (const e of evals) {
      if (!sems.has(e.semestreNum)) {
        sems.set(e.semestreNum, {
          label: `${e.semestreLabel} (${e.periodo})`,
          codes: new Set(),
        });
      }
      sems.get(e.semestreNum).codes.add(e.codigoAcceso);
    }

    const optionsHtml =
      `<option value="ALL">Todos los semestres (${allTeachers.length} prof.)</option>` +
      [...sems.entries()]
        .sort((a, b) => b[0] - a[0])
        .map(
          ([num, info]) =>
            `<option value="${num}">${escapeHtml(info.label)} · ${info.codes.size} prof.</option>`
        )
        .join('');

    const validKeys = new Set(['ALL', ...[...sems.keys()].map(String)]);
    const targetVal = validKeys.has(String(state.adminTeacherSemester))
      ? String(state.adminTeacherSemester)
      : 'ALL';
    state.adminTeacherSemester = targetVal;

    if (el.adminTeachersSemester) {
      el.adminTeachersSemester.innerHTML = optionsHtml;
      el.adminTeachersSemester.value = targetVal;
    }
    if (el.adminTeacherSemester) {
      el.adminTeacherSemester.innerHTML = optionsHtml;
      el.adminTeacherSemester.value = targetVal;
    }
  }

  function buildAdminTeacherSummaries(semVal) {
    const data = state.adminTeachersData || { teachers: [], evaluations: [] };
    const evals =
      semVal && semVal !== 'ALL'
        ? data.evaluations.filter((e) => String(e.semestreNum) === String(semVal))
        : data.evaluations;

    const teacherMap = new Map(data.teachers.map((t) => [t.codigoAcceso, t]));
    const byCode = new Map();
    for (const e of evals) {
      if (!byCode.has(e.codigoAcceso)) byCode.set(e.codigoAcceso, []);
      byCode.get(e.codigoAcceso).push(e);
    }

    const rows = [];
    for (const [code, list] of byCode.entries()) {
      const t = teacherMap.get(code) || {
        codigoAcceso: code,
        nombreCompleto: code,
        titulo: 'Docente ITVEC',
        esCodigoTemporal: true,
      };
      const avg = list.reduce((s, r) => s + r.promedio, 0) / list.length;
      const courses = [...new Set(list.map((r) => `${r.materia} (${r.semestreNum}°)`))];

      const dimMap = new Map();
      for (const r of list) {
        if (!dimMap.has(r.tipo)) dimMap.set(r.tipo, []);
        dimMap.get(r.tipo).push(r.promedio);
      }
      const dims = [...dimMap.entries()].map(([tipo, vals]) => ({
        tipo,
        avg: vals.reduce((a, b) => a + b, 0) / vals.length,
      }));
      dims.sort((a, b) => b.avg - a.avg);

      rows.push({
        teacher: t,
        evaluations: list,
        avg,
        courses,
        bestDim: dims[0] || null,
        lowDim: dims[dims.length - 1] || null,
      });
    }

    rows.sort((a, b) => b.avg - a.avg);
    const q = (state.adminTeacherSearchQuery || '').trim().toLowerCase();
    const filteredRows = q
      ? rows.filter(
          (r) =>
            r.teacher.nombreCompleto.toLowerCase().includes(q) ||
            String(r.teacher.codigoAcceso).includes(q.replace(/[^\d]/g, '') || q) ||
            r.courses.some((c) => c.toLowerCase().includes(q))
        )
      : rows;
    return { rows: filteredRows, evals };
  }

  function renderAdminTeachersOverview() {
    if (!state.adminTeachersData || !el.atTeachersTbody) return;
    const semVal = state.adminTeacherSemester || el.adminTeachersSemester?.value || 'ALL';
    const { rows, evals } = buildAdminTeacherSummaries(semVal);

    const globalAvg =
      evals.length > 0 ? evals.reduce((s, e) => s + e.promedio, 0) / evals.length : null;

    const dimMap = new Map();
    for (const e of evals) {
      if (!dimMap.has(e.tipo)) dimMap.set(e.tipo, []);
      dimMap.get(e.tipo).push(e.promedio);
    }
    const globalDims = [...dimMap.entries()]
      .map(([tipo, vals]) => ({ tipo, avg: vals.reduce((a, b) => a + b, 0) / vals.length }))
      .sort((a, b) => b.avg - a.avg);

    if (el.atKpiCount) el.atKpiCount.textContent = String(rows.length);
    if (el.atKpiAvg) el.atKpiAvg.textContent = globalAvg !== null ? globalAvg.toFixed(2) : '—';
    if (el.atKpiBestDim) {
      el.atKpiBestDim.textContent = globalDims[0]
        ? `${globalDims[0].tipo} (${globalDims[0].avg.toFixed(2)})`
        : '—';
    }
    if (el.atKpiLowDim) {
      const low = globalDims[globalDims.length - 1];
      el.atKpiLowDim.textContent = low ? `${low.tipo} (${low.avg.toFixed(2)})` : '—';
    }

    el.atTeachersTbody.innerHTML =
      rows.length > 0
        ? rows
            .map((item, idx) => {
              const tmpTag = item.teacher.esCodigoTemporal
                ? ' <span class="ml-1 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#FEF3C7] text-[#B45309]">Temp</span>'
                : '';
              const idLabel = item.teacher.esCodigoTemporal
                ? `Usuario: ${escapeHtml(item.teacher.codigoAcceso)}`
                : `C.C. ${escapeHtml(formatCedula(item.teacher.codigoAcceso))}`;
              const tInit = (item.teacher.nombreCompleto || 'PR')
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((w) => w[0].toUpperCase())
                .join('');
              return `
            <tr class="hover:bg-slate-50 transition-colors">
              <td class="px-4 py-3 text-center font-bold text-itvec-navy">#${idx + 1}</td>
              <td class="px-4 py-3">
                <div class="flex items-center gap-3">
                  <div class="relative w-9 h-9 rounded-xl bg-itvec-navy text-white flex items-center justify-center shrink-0 overflow-hidden border border-slate-200 shadow-sm">
                    <img data-teacher-photo-code="${escapeHtml(item.teacher.codigoAcceso)}" alt="" class="hidden w-full h-full object-cover object-top" />
                    <span class="text-xs font-extrabold">${escapeHtml(tInit)}</span>
                  </div>
                  <div>
                    <span class="font-bold text-slate-900 block">${escapeHtml(item.teacher.nombreCompleto)}</span>
                    <span class="text-[11px] text-slate-500">${idLabel}${tmpTag}</span>
                  </div>
                </div>
              </td>
              <td class="px-4 py-3 text-xs font-medium text-slate-700">${escapeHtml(item.courses.join(', '))}</td>
              <td class="px-4 py-3 text-center font-extrabold text-slate-900">${item.avg.toFixed(2)}</td>
              <td class="px-4 py-3 text-center">${renderPerformanceBadge(item.avg)}</td>
              <td class="px-4 py-3 text-center text-xs font-semibold text-[#047857]">
                ${item.bestDim ? `${escapeHtml(item.bestDim.tipo)} (${item.bestDim.avg.toFixed(2)})` : '—'}
              </td>
              <td class="px-4 py-3 text-center whitespace-nowrap">
                <div class="inline-flex items-center gap-1.5">
                  <button type="button" data-teacher-code="${escapeHtml(item.teacher.codigoAcceso)}" class="at-open-btn px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-itvec-navy hover:text-white text-itvec-navy text-xs font-semibold transition">
                    Ver dashboard
                  </button>
                  <button type="button" data-teacher-pdf="${escapeHtml(item.teacher.codigoAcceso)}" class="at-pdf-btn px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-[#0D9488] hover:text-white text-[#0D9488] text-xs font-semibold transition">
                    PDF
                  </button>
                </div>
              </td>
            </tr>`;
            })
            .join('')
        : '<tr><td colspan="7" class="px-4 py-8 text-center text-xs text-slate-500">No hay evaluaciones docentes para este semestre.</td></tr>';

    if (rows.length > 0 && el.atTeachersTbody) {
      const photoKeys = rows.map((item) => `foto:${item.teacher.codigoAcceso}`);
      fetchPrivateMedia(photoKeys)
        .then((mediaMap) => {
          el.atTeachersTbody.querySelectorAll('img[data-teacher-photo-code]').forEach((imgEl) => {
            const code = imgEl.getAttribute('data-teacher-photo-code');
            const entry = mediaMap[`foto:${code}`];
            if (entry && entry.dataUrl) {
              imgEl.onload = () => {
                imgEl.classList.remove('hidden');
                imgEl.nextElementSibling?.classList.add('hidden');
              };
              imgEl.src = entry.dataUrl;
            }
          });
        })
        .catch(() => {});
    }

    el.atTeachersTbody.querySelectorAll('.at-open-btn').forEach((btn) => {
      btn.addEventListener('click', () => openAdminTeacherDetail(btn.dataset.teacherCode));
    });

    el.atTeachersTbody.querySelectorAll('.at-pdf-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const code = btn.dataset.teacherPdf;
        if (!code) return;
        btn.disabled = true;
        try {
          const bundle = await fetchTeacherBundle(code);
          await generateTeacherPdf({
            teacher: bundle.teacher,
            evaluations: bundle.evaluations,
            benchmarks: bundle.benchmarks,
            questionBenchmarks: bundle.questionBenchmarks,
            courseImpacts: bundle.courseImpacts,
            comments: bundle.comments,
            ranking: bundle.ranking,
            selectedCourseKey: 'ALL',
          });
          showToast(`PDF docente de ${bundle.teacher.nombreCompleto} descargado.`, 'success');
        } catch (err) {
          showToast(err.message || 'No se pudo generar el PDF docente.', 'error');
        } finally {
          btn.disabled = false;
        }
      });
    });

    // A2: Matriz Mapa de Calor (Profesores x 4 Rúbricas)
    renderAdminTeachersMatrix(rows, evals);
  }

  function renderHeatmapCell(score) {
    if (score === null || score === undefined || !Number.isFinite(score)) {
      return '<td class="px-3 py-2.5 text-center text-xs text-slate-400">—</td>';
    }
    let cls = 'bg-[#FFE4E6] text-[#BE123C]';
    if (score >= 4.6) cls = 'bg-[#D1FAE5] text-[#047857]';
    else if (score >= 4.0) cls = 'bg-[#E0F2FE] text-[#0369A1]';
    else if (score >= 3.5) cls = 'bg-[#FEF3C7] text-[#B45309]';
    else if (score >= 3.0) cls = 'bg-[#FFEDD5] text-[#C2410C]';
    return `<td class="px-3 py-2.5 text-center"><span class="inline-block min-w-[46px] px-2 py-1 rounded-lg text-xs font-extrabold ${cls}">${score.toFixed(2)}</span></td>`;
  }

  function renderAdminTeachersMatrix(rows, allEvals) {
    if (!el.atMatrixTbody) return;
    const dims = ['GENERAL', 'CONTENIDO', 'IMPARTICIÓN', 'RECURSOS DIDÁCTICOS'];

    if (!rows || rows.length === 0) {
      el.atMatrixTbody.innerHTML =
        '<tr><td colspan="6" class="px-4 py-6 text-center text-xs text-slate-500">Sin evaluaciones docentes para construir la matriz.</td></tr>';
      if (el.atMatrixTfoot) el.atMatrixTfoot.innerHTML = '';
      return;
    }

    el.atMatrixTbody.innerHTML = rows
      .map((item) => {
        const byDim = {};
        for (const d of dims) {
          const matching = item.evaluations.filter((e) => e.tipo === d);
          byDim[d] =
            matching.length > 0
              ? matching.reduce((s, e) => s + e.promedio, 0) / matching.length
              : null;
        }
        return `
          <tr class="hover:bg-slate-50 transition-colors">
            <td class="px-4 py-2.5 font-bold text-slate-900 whitespace-nowrap">${escapeHtml(item.teacher.nombreCompleto)}</td>
            ${dims.map((d) => renderHeatmapCell(byDim[d])).join('')}
            ${renderHeatmapCell(item.avg)}
          </tr>`;
      })
      .join('');

    // Fila institucional al pie
    const instDims = dims.map((d) => {
      const m = allEvals.filter((e) => e.tipo === d);
      return m.length > 0 ? m.reduce((s, e) => s + e.promedio, 0) / m.length : null;
    });
    const instGlobal =
      allEvals.length > 0 ? allEvals.reduce((s, e) => s + e.promedio, 0) / allEvals.length : null;

    if (el.atMatrixTfoot) {
      el.atMatrixTfoot.innerHTML = `
        <tr>
          <td class="px-4 py-3 text-itvec-navy font-extrabold">PROMEDIO INSTITUCIONAL ITVEC</td>
          ${instDims.map((v) => `<td class="px-3 py-3 text-center text-itvec-navy">${v !== null ? v.toFixed(2) : '—'}</td>`).join('')}
          <td class="px-3 py-3 text-center text-itvec-indigo font-black">${instGlobal !== null ? instGlobal.toFixed(2) : '—'}</td>
        </tr>`;
    }

    if (el.atMatrixAnalysis) {
      const dimPairs = dims
        .map((d, i) => ({ d, v: instDims[i] }))
        .filter((x) => x.v !== null)
        .sort((a, b) => b.v - a.v);
      const topInst = dimPairs[0];
      const lowInst = dimPairs[dimPairs.length - 1];
      const supTeachers = rows.filter((r) => r.avg >= 4.6).length;
      el.atMatrixAnalysis.innerHTML =
        `<strong class="text-[#0F766E]">Lectura directiva:</strong> De los <strong>${rows.length} docentes</strong> en la matriz, <strong>${supTeachers}</strong> se ubican en nivel Superior (>= 4.60). ` +
        (topInst ? `La fortaleza transversal del equipo docente es <strong>${escapeHtml(topInst.d)}</strong> (${topInst.v.toFixed(2)}), ` : '') +
        (lowInst
          ? `mientras que el principal foco sugerido para capacitaciones docentes ITVEC es <strong>${escapeHtml(lowInst.d)}</strong> (${lowInst.v.toFixed(2)}).`
          : '');
    }
  }

  async function openAdminTeacherDetail(codigoAcceso) {
    if (!state.isAdmin || !codigoAcceso) return;
    try {
      const bundle = await fetchTeacherBundle(codigoAcceso);
      state.adminTeachersActive = false;
      state.adminTeacherDetailActive = true;
      enterTeacherDashboard(bundle, true);
      await syncAdminViewMode();
    } catch (err) {
      showToast(err.message || 'No se pudo abrir el dashboard del docente.', 'error');
    }
  }

  function exportAdminTeachersCsv() {
    const semVal = el.adminTeachersSemester?.value || 'ALL';
    const { rows } = buildAdminTeacherSummaries(semVal);
    if (rows.length === 0) {
      showToast('No hay evaluaciones docentes para exportar.', 'error');
      return;
    }
    const header = [
      'Puesto',
      'Usuario/Código',
      'Código Temporal',
      'Profesor',
      'Materia(s)',
      'Promedio General',
      'Desempeño',
      'Dimensión Destacada',
      'Oportunidad de Mejora',
    ];
    const lines = [header.join(';')];
    rows.forEach((r, idx) => {
      lines.push(
        [
          idx + 1,
          sanitizeCsvCell(r.teacher.codigoAcceso),
          r.teacher.esCodigoTemporal ? 'Sí' : 'No',
          sanitizeCsvCell(r.teacher.nombreCompleto),
          sanitizeCsvCell(r.courses.join(', ')),
          r.avg.toFixed(2).replace('.', ','),
          sanitizeCsvCell(classifyGrade(r.avg).label),
          r.bestDim ? sanitizeCsvCell(`${r.bestDim.tipo} (${r.bestDim.avg.toFixed(2)})`) : '',
          r.lowDim ? sanitizeCsvCell(`${r.lowDim.tipo} (${r.lowDim.avg.toFixed(2)})`) : '',
        ].join(';')
      );
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      semVal === 'ALL'
        ? 'Evaluacion_Docente_ITVEC_Consolidado.csv'
        : `Evaluacion_Docente_ITVEC_Semestre_${semVal}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Consolidado de evaluación docente exportado a CSV.', 'success');
  }

  function enterTeacherDashboard(bundle, isAdminAudit) {
    state.teacher = bundle.teacher;
    state.teacherEvaluations = bundle.evaluations || [];
    state.teacherBenchmarks = bundle.benchmarks || { global: null, byTipo: {} };
    state.teacherQuestionBenchmarks = bundle.questionBenchmarks || {};
    state.teacherCourseImpacts = bundle.courseImpacts || [];
    state.teacherComments = bundle.comments || [];
    state.teacherRanking = bundle.ranking || { global: null, bySemester: {} };
    state.teacherFilters = { course: 'ALL', dimension: 'ALL' };

    if (!isAdminAudit) {
      el.adminToolbar?.classList.add('hidden');
      el.adminOverviewSection?.classList.add('hidden');
      el.adminTeachersSection?.classList.add('hidden');
      el.studentIndividualView?.classList.add('hidden');
      el.teacherDashboardView?.classList.remove('hidden');
      el.btnDownloadHistoryPdf?.classList.add('hidden');
      el.btnBackToAdminTeachers?.classList.add('hidden');
      if (el.btnDownloadPdfLabel) el.btnDownloadPdfLabel.textContent = 'Descargar Informe PDF';
      if (el.btnDownloadPdfLabelSm) el.btnDownloadPdfLabelSm.textContent = 'PDF';
      if (el.footerModeNote) {
        el.footerModeNote.textContent =
          'Instituto Teológico VEC · Portal Docente Oficial · Sesión privada protegida con Supabase RLS';
      }
    } else {
      el.btnBackToAdminTeachers?.classList.remove('hidden');
    }

    const t = state.teacher;
    const initials = (t.nombreCompleto || 'PR')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
    if (el.teacherAvatar) {
      el.teacherAvatar.textContent = initials || 'PR';
      el.teacherAvatar.classList.remove('hidden');
    }
    if (el.teacherPhoto) {
      const requestedCode = String(t.codigoAcceso);
      el.teacherPhoto.dataset.expectedCode = requestedCode;
      el.teacherPhoto.classList.add('hidden');
      el.teacherPhoto.removeAttribute('src');
      el.teacherPhoto.onload = () => {
        if (el.teacherPhoto.dataset.expectedCode !== requestedCode) return;
        el.teacherPhoto.classList.remove('hidden');
        el.teacherAvatar?.classList.add('hidden');
      };
      el.teacherPhoto.onerror = () => {
        el.teacherPhoto.classList.add('hidden');
        el.teacherAvatar?.classList.remove('hidden');
      };
      el.teacherPhoto.alt = `Fotografía de ${t.nombreCompleto}`;
      fetchPrivatePhoto(requestedCode).then((dataUrl) => {
        if (!dataUrl || el.teacherPhoto.dataset.expectedCode !== requestedCode) return;
        el.teacherPhoto.src = dataUrl;
      });
    }
    if (el.teacherName) el.teacherName.textContent = t.nombreCompleto;
    if (el.teacherTitle) el.teacherTitle.textContent = t.titulo || 'Docente ITVEC';
    if (el.teacherIdLabel) el.teacherIdLabel.textContent = t.esCodigoTemporal ? 'Usuario:' : 'C.C.';
    if (el.teacherCode) {
      el.teacherCode.textContent = t.esCodigoTemporal
        ? t.codigoAcceso
        : formatCedula(t.codigoAcceso);
    }
    el.teacherTempBadge?.classList.toggle('hidden', !t.esCodigoTemporal);

    populateTeacherFilters();
    if (isAdminAudit && state.adminTeacherSemester !== 'ALL') {
      const semCourses = [
        ...new Set(
          state.teacherEvaluations
            .filter((e) => String(e.semestreNum) === String(state.adminTeacherSemester))
            .map((e) => `${e.semestreNum}||${e.materia}`)
        ),
      ];
      if (semCourses.length === 1) {
        state.teacherFilters.course = semCourses[0];
        if (el.teacherCourseFilter) el.teacherCourseFilter.value = semCourses[0];
      }
    }
    renderTeacherView();
    loadPrintSignatures();
    showDashboardOnly();
    enablePrivacyGuard();
    ensureRecoveryEmailBanner();
  }

  function populateTeacherFilters() {
    if (!el.teacherCourseFilter || !el.teacherDimensionFilter) return;
    const courses = new Map();
    const dims = new Set();
    for (const e of state.teacherEvaluations) {
      const key = `${e.semestreNum}||${e.materia}`;
      if (!courses.has(key)) {
        courses.set(key, `${e.materia} — ${e.semestreLabel} (${e.periodo})`);
      }
      dims.add(e.tipo);
    }

    el.teacherCourseFilter.innerHTML =
      '<option value="ALL">Todas mis materias evaluadas</option>' +
      [...courses.entries()]
        .map(([k, lbl]) => `<option value="${escapeHtml(k)}">${escapeHtml(lbl)}</option>`)
        .join('');

    const dimOrder = ['GENERAL', 'CONTENIDO', 'IMPARTICIÓN', 'RECURSOS DIDÁCTICOS'];
    const orderedDims = [...dims].sort((a, b) => {
      const ia = dimOrder.indexOf(a);
      const ib = dimOrder.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      return a.localeCompare(b, 'es');
    });
    el.teacherDimensionFilter.innerHTML =
      '<option value="ALL">Todas las dimensiones</option>' +
      orderedDims.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('');
  }

  const TEACHER_RUBRIC_DEFINITIONS = [
    {
      tipo: 'GENERAL',
      subtitle: 'Experiencia Global e Impacto Formativo',
      accentBg: 'bg-blue-50/70',
      accentBorder: 'border-blue-200',
      accentTitle: 'text-[#1E3A8A]',
      description:
        'Evalúa la percepción integral del estudiante frente al curso: el nivel de satisfacción con los conocimientos teológicos y prácticos adquiridos, la pertinencia de la experiencia de aprendizaje, el cumplimiento de sus expectativas formativas y su disposición a recomendar la asignatura a otros compañeros.',
    },
    {
      tipo: 'CONTENIDO',
      subtitle: 'Pertinencia y Profundidad Temática',
      accentBg: 'bg-indigo-50/70',
      accentBorder: 'border-indigo-200',
      accentTitle: 'text-[#4F46E5]',
      description:
        'Valora la solidez, coherencia y alcance de los temas desarrollados durante el semestre, contrastando el aprendizaje efectivamente alcanzado frente a las expectativas académicas, bíblicas y ministeriales que el estudiante esperaba cubrir en la asignatura.',
    },
    {
      tipo: 'IMPARTICIÓN',
      subtitle: 'Maestría Pedagógica y Conducción de Clase',
      accentBg: 'bg-teal-50/70',
      accentBorder: 'border-teal-200',
      accentTitle: 'text-[#0F766E]',
      description:
        'Mide la excelencia en el ejercicio docente dentro del aula: preparación previa, dominio del tema, claridad y didáctica en las explicaciones, fomento de la participación estudiantil, resolución de inquietudes y gestión efectiva del tiempo durante cada sesión.',
    },
    {
      tipo: 'RECURSOS DIDÁCTICOS',
      subtitle: 'Mediación Pedagógica, Actividades y Tecnología',
      accentBg: 'bg-violet-50/70',
      accentBorder: 'border-violet-200',
      accentTitle: 'text-[#6D28D9]',
      description:
        'Analiza la calidad, claridad y eficacia de los apoyos utilizados para potenciar el aprendizaje: ilustraciones, presentaciones, material de estudio, actividades individuales o grupales (lecturas, talleres y trabajos) y el aprovechamiento de herramientas tecnológicas y plataformas como Zoom.',
    },
  ];

  function renderTeacherRubrics(dimStats) {
    if (!el.teacherRubricsGrid) return;
    const scoreByDim = new Map((dimStats || []).map((d) => [d.tipo, d.avg]));
    el.teacherRubricsGrid.innerHTML = TEACHER_RUBRIC_DEFINITIONS.map((r) => {
      const score = scoreByDim.has(r.tipo) ? scoreByDim.get(r.tipo) : null;
      const scoreHtml =
        score !== null
          ? `<div class="flex items-center gap-1.5 shrink-0"><span class="text-sm font-extrabold text-slate-900">${score.toFixed(2)}</span>${renderPerformanceBadge(score)}</div>`
          : '<span class="text-[11px] font-semibold text-slate-400 shrink-0">Sin registro</span>';

      return `
        <article class="rounded-xl border ${r.accentBorder} ${r.accentBg} p-3.5 flex flex-col justify-between gap-2">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h4 class="text-xs font-extrabold uppercase tracking-wider ${r.accentTitle}">${escapeHtml(r.tipo)}</h4>
              <p class="text-[11px] font-semibold text-slate-700">${escapeHtml(r.subtitle)}</p>
            </div>
            ${scoreHtml}
          </div>
          <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(r.description)}</p>
        </article>`;
    }).join('');
  }

  function renderTeacherView() {
    const courseFilter = state.teacherFilters.course;
    const dimFilter = state.teacherFilters.dimension;

    const courseEvals =
      courseFilter === 'ALL'
        ? state.teacherEvaluations
        : state.teacherEvaluations.filter((e) => `${e.semestreNum}||${e.materia}` === courseFilter);

    const filteredEvals =
      dimFilter === 'ALL' ? courseEvals : courseEvals.filter((e) => e.tipo === dimFilter);

    const avg =
      filteredEvals.length > 0
        ? filteredEvals.reduce((s, e) => s + e.promedio, 0) / filteredEvals.length
        : null;
    const tier = classifyGrade(avg);
    const benchGlobal = state.teacherBenchmarks?.global ?? null;

    if (el.teacherTierBadge) {
      renderBannerPerformanceBox(el.teacherTierBadge, avg, 'Desempeño Docente');
    }
    if (el.teacherRankingBox) {
      renderTeacherRankingBox(courseFilter);
    }
    if (el.tKpiAvg) el.tKpiAvg.textContent = avg !== null ? avg.toFixed(2) : '—';
    if (el.tKpiAvgSub) {
      el.tKpiAvgSub.textContent =
        benchGlobal !== null && avg !== null
          ? `Ref. ITVEC: ${benchGlobal.toFixed(2)} (${avg - benchGlobal >= 0 ? '+' : ''}${(avg - benchGlobal).toFixed(2)})`
          : `Escala 0.00 a 5.00 · ${filteredEvals.length} pregunta(s)`;
    }

    // Dimensiones del curso activo
    const dimOrder = ['GENERAL', 'CONTENIDO', 'IMPARTICIÓN', 'RECURSOS DIDÁCTICOS'];
    const dimBuckets = new Map();
    for (const e of courseEvals) {
      if (!dimBuckets.has(e.tipo)) dimBuckets.set(e.tipo, []);
      dimBuckets.get(e.tipo).push(e.promedio);
    }
    const dimStats = [...dimBuckets.entries()]
      .map(([tipo, vals]) => ({
        tipo,
        avg: vals.reduce((a, b) => a + b, 0) / vals.length,
      }))
      .sort((a, b) => {
        const ia = dimOrder.indexOf(a.tipo);
        const ib = dimOrder.indexOf(b.tipo);
        if (ia !== -1 && ib !== -1) return ia - ib;
        return a.tipo.localeCompare(b.tipo, 'es');
      });

    const sortedDimsDesc = [...dimStats].sort((a, b) => b.avg - a.avg);
    const bestDim = sortedDimsDesc[0];
    const lowDim = sortedDimsDesc[sortedDimsDesc.length - 1];
    if (el.tKpiBestVal) el.tKpiBestVal.textContent = bestDim ? bestDim.avg.toFixed(2) : '—';
    if (el.tKpiBestSub) el.tKpiBestSub.textContent = bestDim ? bestDim.tipo : '—';
    if (el.tKpiLowVal) el.tKpiLowVal.textContent = lowDim ? lowDim.avg.toFixed(2) : '—';
    if (el.tKpiLowSub) el.tKpiLowSub.textContent = lowDim ? lowDim.tipo : '—';

    const recItems = courseEvals.filter((e) => /recomiend/i.test(e.pregunta));
    const recAvg =
      recItems.length > 0 ? recItems.reduce((s, e) => s + e.promedio, 0) / recItems.length : null;
    if (el.tKpiRecVal) el.tKpiRecVal.textContent = recAvg !== null ? recAvg.toFixed(2) : '—';

    renderTeacherRubrics(dimStats);

    // Impacto académico agregado del grupo
    const activeKeys = new Set(courseEvals.map((e) => `${e.semestreNum}||${e.materia}`));
    const impacts = (state.teacherCourseImpacts || []).filter((imp) =>
      activeKeys.has(`${imp.semestreNum}||${imp.materia}`)
    );
    if (impacts.length > 0 && el.teacherImpactCard) {
      el.teacherImpactCard.classList.remove('hidden');
      const totStu = impacts.reduce((s, i) => s + i.totalEstudiantes, 0);
      const totAprob = impacts.reduce((s, i) => s + i.aprobados, 0);
      const gradesWithVal = impacts.filter((i) => i.promedioGrupo !== null);
      const grpAvg =
        gradesWithVal.length > 0
          ? gradesWithVal.reduce((s, i) => s + i.promedioGrupo, 0) / gradesWithVal.length
          : null;
      const attWithVal = impacts.filter((i) => i.asistenciaPromedio !== null);
      const grpAtt =
        attWithVal.length > 0
          ? attWithVal.reduce((s, i) => s + i.asistenciaPromedio, 0) / attWithVal.length
          : null;
      const passRate = totStu > 0 ? Math.round((totAprob / totStu) * 100) : 0;

      if (el.tImpactSubtitle) {
        el.tImpactSubtitle.textContent = `Métricas agregadas de ${impacts.map((i) => i.materia).join(', ')} (confidencialidad individual protegida)`;
      }
      if (el.tImpactTotal) el.tImpactTotal.textContent = String(totStu);
      if (el.tImpactGrade) el.tImpactGrade.textContent = grpAvg !== null ? grpAvg.toFixed(2) : '—';
      if (el.tImpactPass) el.tImpactPass.textContent = `${passRate}% (${totAprob}/${totStu})`;
      if (el.tImpactAtt) el.tImpactAtt.textContent = grpAtt !== null ? `${grpAtt.toFixed(1)}%` : '—';
    } else {
      el.teacherImpactCard?.classList.add('hidden');
    }

    // Fortalezas (Top 3) y Oportunidades (3 menores)
    const byScoreDesc = [...courseEvals].sort((a, b) => b.promedio - a.promedio);
    const byScoreAsc = [...courseEvals].sort((a, b) => a.promedio - b.promedio);

    if (el.tStrengthsList) {
      el.tStrengthsList.innerHTML = byScoreDesc
        .slice(0, 3)
        .map(
          (e) => `
          <div class="px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <span class="text-[10px] font-bold uppercase text-[#047857]">${escapeHtml(e.tipo)}</span>
              <p class="text-xs text-slate-800">${escapeHtml(e.pregunta)}</p>
            </div>
            <span class="text-sm font-extrabold text-[#047857] shrink-0">${e.promedio.toFixed(2)}</span>
          </div>`
        )
        .join('');
    }
    if (el.tOpportunitiesList) {
      el.tOpportunitiesList.innerHTML = byScoreAsc
        .slice(0, 3)
        .map(
          (e) => `
          <div class="px-3 py-2 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <span class="text-[10px] font-bold uppercase text-[#B45309]">${escapeHtml(e.tipo)}</span>
              <p class="text-xs text-slate-800">${escapeHtml(e.pregunta)}</p>
            </div>
            <span class="text-sm font-extrabold text-[#B45309] shrink-0">${e.promedio.toFixed(2)}</span>
          </div>`
        )
        .join('');
    }

    // Tabla detallada (con P3: columna Vs. ITVEC)
    if (el.tTableCount) {
      el.tTableCount.textContent = `Mostrando ${filteredEvals.length} de ${state.teacherEvaluations.length} pregunta(s)`;
    }
    if (el.teacherEvalsTbody) {
      el.teacherEvalsTbody.innerHTML = filteredEvals
        .map((e) => {
          const qKey = String(e.pregunta).trim().toLowerCase();
          const qBench = state.teacherQuestionBenchmarks?.[qKey];
          let diffCell = '<span class="text-xs text-slate-400">—</span>';
          if (typeof qBench === 'number') {
            const diff = e.promedio - qBench;
            const sign = diff > 0 ? '+' : '';
            const cls =
              diff >= 0.05
                ? 'bg-[#D1FAE5] text-[#047857]'
                : diff <= -0.05
                  ? 'bg-[#FEF3C7] text-[#B45309]'
                  : 'bg-slate-100 text-slate-600';
            diffCell = `<span class="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${cls}" title="Ref. ITVEC: ${qBench.toFixed(2)}">${sign}${diff.toFixed(2)}</span>`;
          }
          return `
          <tr class="hover:bg-slate-50/80 transition-colors">
            <td class="px-4 py-2.5 whitespace-nowrap">
              <span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-itvec-navy">${escapeHtml(e.tipo)}</span>
            </td>
            <td class="px-4 py-2.5 text-xs font-semibold text-slate-700 whitespace-nowrap">${escapeHtml(e.materia)} <span class="text-slate-400">(${e.semestreNum}°)</span></td>
            <td class="px-4 py-2.5 text-xs sm:text-sm text-slate-800">${escapeHtml(e.pregunta)}</td>
            <td class="px-4 py-2.5 text-center font-extrabold text-slate-900 whitespace-nowrap">${e.promedio.toFixed(2)}</td>
            <td class="px-4 py-2.5 text-center whitespace-nowrap">${diffCell}</td>
            <td class="px-4 py-2.5 text-center whitespace-nowrap">${renderPerformanceBadge(e.promedio)}</td>
          </tr>`;
        })
        .join('');
    }

    renderTeacherHistoryComparison();
    renderTeacherComments(courseFilter);
    renderTeacherCharts(dimStats, filteredEvals);
    renderTeacherRadarChart(dimStats);
    updatePrintMetadata();
  }

  // P1: Comparativo Histórico por Rúbrica (% de Mejora entre primer y último semestre)
  function renderTeacherHistoryComparison() {
    if (!el.tHistCompTbody || !el.tHistCompAnalysis) return;
    const allEvals = state.teacherEvaluations || [];
    const semMap = new Map();
    for (const e of allEvals) {
      if (!semMap.has(e.semestreNum)) {
        semMap.set(e.semestreNum, {
          semNum: e.semestreNum,
          label: `${e.semestreNum}° Sem (${e.periodo})`,
          materias: new Set(),
          evals: [],
        });
      }
      const b = semMap.get(e.semestreNum);
      b.materias.add(e.materia);
      b.evals.push(e);
    }

    const sems = [...semMap.values()].sort((a, b) => a.semNum - b.semNum);
    if (sems.length < 2) {
      if (el.tHistCompSubtitle) {
        el.tHistCompSubtitle.textContent = 'Se activa automáticamente al acumular 2 o más semestres dictados';
      }
      if (el.tHistColPrev) el.tHistColPrev.textContent = 'Sem. Base';
      if (el.tHistColCurr) el.tHistColCurr.textContent = 'Último Sem.';
      el.tHistCompTbody.innerHTML =
        '<tr><td colspan="5" class="px-3 py-6 text-center text-xs text-slate-500">Actualmente tienes 1 semestre evaluado registrado. Cuando dictes un próximo semestre aquí verás tu variación y % de mejora en cada rúbrica.</td></tr>';
      el.tHistCompAnalysis.innerHTML =
        '<strong class="text-itvec-navy">Proyección:</strong> Este semestre establece tu línea base oficial en las 4 rúbricas ITVEC.';
      return;
    }

    const prevSem = sems[0];
    const currSem = sems[sems.length - 1];
    const dims = ['GENERAL', 'CONTENIDO', 'IMPARTICIÓN', 'RECURSOS DIDÁCTICOS'];

    if (el.tHistCompSubtitle) {
      el.tHistCompSubtitle.textContent = `${prevSem.label} (${[...prevSem.materias].join(', ')}) vs. ${currSem.label} (${[...currSem.materias].join(', ')})`;
    }
    if (el.tHistColPrev) el.tHistColPrev.textContent = `${prevSem.semNum}° Sem`;
    if (el.tHistColCurr) el.tHistColCurr.textContent = `${currSem.semNum}° Sem`;

    const calcAvg = (list, dim) => {
      const subset = dim ? list.filter((x) => x.tipo === dim) : list;
      return subset.length ? subset.reduce((s, x) => s + x.promedio, 0) / subset.length : null;
    };

    const compRows = dims.map((d) => {
      const a = calcAvg(prevSem.evals, d);
      const b = calcAvg(currSem.evals, d);
      const delta = a !== null && b !== null ? b - a : null;
      const pct = a && delta !== null ? (delta / a) * 100 : null;
      return { label: d, a, b, delta, pct, isTotal: false };
    });
    const totA = calcAvg(prevSem.evals, null);
    const totB = calcAvg(currSem.evals, null);
    const totDelta = totA !== null && totB !== null ? totB - totA : null;
    const totPct = totA && totDelta !== null ? (totDelta / totA) * 100 : null;
    compRows.push({ label: 'PROMEDIO GENERAL', a: totA, b: totB, delta: totDelta, pct: totPct, isTotal: true });

    el.tHistCompTbody.innerHTML = compRows
      .map((r) => {
        const dCls =
          r.delta === null
            ? 'text-slate-400'
            : r.delta >= 0.05
              ? 'text-[#047857] font-bold'
              : r.delta <= -0.05
                ? 'text-[#BE123C] font-bold'
                : 'text-slate-600 font-semibold';
        const pctBadge =
          r.pct === null
            ? '—'
            : `<span class="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${
                r.pct >= 1 ? 'bg-[#D1FAE5] text-[#047857]' : r.pct <= -1 ? 'bg-[#FFE4E6] text-[#BE123C]' : 'bg-slate-100 text-slate-600'
              }">${r.pct > 0 ? '+' : ''}${r.pct.toFixed(1)}%</span>`;
        return `
          <tr class="${r.isTotal ? 'bg-indigo-50/70 font-bold' : 'hover:bg-slate-50'}">
            <td class="px-3 py-2 font-bold text-slate-900">${escapeHtml(r.label)}</td>
            <td class="px-3 py-2 text-center text-slate-700">${r.a !== null ? r.a.toFixed(2) : '—'}</td>
            <td class="px-3 py-2 text-center font-bold text-itvec-navy">${r.b !== null ? r.b.toFixed(2) : '—'}</td>
            <td class="px-3 py-2 text-center ${dCls}">${r.delta !== null ? `${r.delta > 0 ? '+' : ''}${r.delta.toFixed(2)}` : '—'}</td>
            <td class="px-3 py-2 text-center">${pctBadge}</td>
          </tr>`;
      })
      .join('');

    const bestGrowth = compRows
      .filter((r) => !r.isTotal && r.pct !== null)
      .sort((a, b) => b.pct - a.pct)[0];
    const prevTier = classifyGrade(totA).label;
    const currTier = classifyGrade(totB).label;
    if (totDelta !== null && totDelta >= 0.05) {
      el.tHistCompAnalysis.innerHTML =
        `<strong class="text-itvec-navy">¡Excelente progreso!</strong> Creciste <strong>+${totDelta.toFixed(2)} pts (+${totPct.toFixed(1)}%)</strong> entre ${prevSem.semNum}° Sem (${prevTier}) y ${currSem.semNum}° Sem (${currTier}). ` +
        (bestGrowth
          ? `Tu mayor salto fue en <strong>${escapeHtml(bestGrowth.label)}</strong> (+${bestGrowth.pct.toFixed(1)}%).`
          : '');
    } else if (totDelta !== null && totDelta <= -0.05) {
      el.tHistCompAnalysis.innerHTML =
        `<strong class="text-itvec-navy">Análisis de evolución:</strong> Variación de <strong>${totDelta.toFixed(2)} pts (${totPct.toFixed(1)}%)</strong> frente a ${prevSem.semNum}° Sem (${totA.toFixed(2)} → ${totB.toFixed(2)}). ` +
        'Revisa las preguntas con menor puntaje para retomar tu nivel más alto en el próximo periodo.';
    } else {
      el.tHistCompAnalysis.innerHTML =
        `<strong class="text-itvec-navy">Constancia destacada:</strong> Mantienes un nivel muy sólido y estable (<strong>${totB?.toFixed(2) ?? '—'}</strong>, ${currTier}) entre ${prevSem.semNum}° y ${currSem.semNum}° Semestre.`;
    }
  }

  // P2: Gráfico Radar (Telaraña) de las 4 Rúbricas vs. Referencia Institucional Anónima
  function renderTeacherRadarChart(dimStats) {
    if (typeof global.Chart === 'undefined' || !el.chartTeacherRadar) return;
    if (state.charts.teacherRadar) {
      state.charts.teacherRadar.destroy();
      state.charts.teacherRadar = null;
    }
    if (!dimStats || dimStats.length === 0) return;

    const labels = dimStats.map((d) => d.tipo);
    const myVals = dimStats.map((d) => Number(d.avg.toFixed(2)));
    const benchVals = dimStats.map((d) => {
      const b = state.teacherBenchmarks?.byTipo?.[d.tipo];
      return typeof b === 'number' ? Number(b.toFixed(2)) : null;
    });
    const hasBench = benchVals.some((v) => v !== null);

    const datasets = [
      {
        label: 'Mi Huella Docente',
        data: myVals,
        fill: true,
        borderColor: '#2563EB',
        backgroundColor: 'rgba(37, 99, 235, 0.24)',
        pointBackgroundColor: '#2563EB',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        pointRadius: 4,
        pointHoverRadius: 6,
        borderWidth: 2.5,
      },
    ];
    if (hasBench) {
      datasets.push({
        label: 'Referencia ITVEC',
        data: benchVals,
        fill: true,
        borderColor: '#8B5CF6',
        backgroundColor: 'rgba(139, 92, 246, 0.14)',
        pointBackgroundColor: '#8B5CF6',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        pointRadius: 3.5,
        pointHoverRadius: 5,
        borderDash: [5, 4],
        borderWidth: 2,
      });
    }

    const allRadarNums = [...myVals, ...benchVals.filter((v) => typeof v === 'number')];
    const minValAll = allRadarNums.length ? Math.min(...allRadarNums) : 0;
    const radarMin = minValAll >= 3.2 ? 2.5 : minValAll >= 2.2 ? 1.5 : 0;

    state.charts.teacherRadar = new global.Chart(el.chartTeacherRadar, {
      type: 'radar',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 300 },
        plugins: {
          legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } } },
        },
        scales: {
          r: {
            min: radarMin,
            max: 5,
            ticks: { stepSize: 0.5, backdropColor: 'transparent', font: { size: 9 }, color: '#64748b' },
            pointLabels: { font: { size: 10, weight: 'bold' }, color: '#1E3A8A' },
            grid: { color: '#e2e8f0' },
            angleLines: { color: '#e2e8f0' },
          },
        },
      },
    });

    if (el.chartTeacherRadarAnalysis) {
      const maxVal = Math.max(...myVals);
      const minVal = Math.min(...myVals);
      const spread = maxVal - minVal;
      const balanceTxt =
        spread <= 0.25
          ? `Tu huella pedagógica es <strong>altamente equilibrada</strong> (brecha de solo ${spread.toFixed(2)} pts entre tu rúbrica más alta y la más baja).`
          : `Presentas una brecha de <strong>${spread.toFixed(2)} pts</strong> entre tu rúbrica más alta (${maxVal.toFixed(2)}) y la más baja (${minVal.toFixed(2)}); fortalecer esta última hará tu perfil aún más balanceado.`;
      el.chartTeacherRadarAnalysis.innerHTML = `<strong class="text-itvec-navy">Equilibrio pedagógico:</strong> ${balanceTxt}`;
    }
  }

  // P4: Comentarios Cualitativos Anónimos de Estudiantes
  function renderTeacherComments(courseFilter) {
    if (!el.teacherCommentsCard || !el.teacherCommentsList) return;
    const allComments = state.teacherComments || [];
    const visible =
      courseFilter === 'ALL'
        ? allComments
        : allComments.filter((c) => `${c.semestreNum}||${c.materia}` === courseFilter);

    if (visible.length === 0) {
      el.teacherCommentsCard.classList.add('hidden');
      return;
    }

    el.teacherCommentsCard.classList.remove('hidden');
    if (el.teacherCommentsCount) {
      el.teacherCommentsCount.textContent = `${visible.length} comentario${visible.length === 1 ? '' : 's'} anónimo${visible.length === 1 ? '' : 's'}`;
    }
    el.teacherCommentsList.innerHTML = visible
      .map((c) => {
        const isSug = c.categoria === 'sugerencia';
        const boxCls = isSug
          ? 'bg-amber-50/70 border-amber-200 border-l-4 border-l-amber-500'
          : 'bg-emerald-50/50 border-emerald-200 border-l-4 border-l-[#0D9488]';
        const tagCls = isSug
          ? 'bg-[#FEF3C7] text-[#B45309]'
          : 'bg-[#D1FAE5] text-[#047857]';
        const tagLbl = isSug ? 'Sugerencia constructiva' : 'Gratitud estudiantil';
        return `
          <blockquote class="rounded-xl border p-3.5 ${boxCls}">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${tagCls}">${tagLbl}</span>
              <span class="text-[11px] font-semibold text-slate-500">${escapeHtml(c.materia)} · ${c.semestreNum}° Sem (${escapeHtml(c.periodo)})</span>
            </div>
            <p class="text-xs sm:text-sm text-slate-700 italic leading-relaxed">«${escapeHtml(c.comentario)}»</p>
          </blockquote>`;
      })
      .join('');
  }

  function renderTeacherCharts(dimStats, evalsList) {
    if (typeof global.Chart === 'undefined') return;

    if (state.charts.teacherDimensions) {
      state.charts.teacherDimensions.destroy();
      state.charts.teacherDimensions = null;
    }
    if (state.charts.teacherQuestions) {
      state.charts.teacherQuestions.destroy();
      state.charts.teacherQuestions = null;
    }

    if (el.chartTeacherDimensions && dimStats.length > 0) {
      const labels = dimStats.map((d) => d.tipo);
      const teacherVals = dimStats.map((d) => Number(d.avg.toFixed(2)));
      const benchVals = dimStats.map((d) => {
        const b = state.teacherBenchmarks?.byTipo?.[d.tipo];
        return typeof b === 'number' ? Number(b.toFixed(2)) : null;
      });
      const hasBench = benchVals.some((v) => v !== null);

      const datasets = [
        {
          label: 'Mi Evaluación',
          data: teacherVals,
          backgroundColor: '#2563EB',
          borderRadius: 6,
          maxBarThickness: 34,
        },
      ];
      if (hasBench) {
        datasets.push({
          label: 'Referencia ITVEC (Anónima)',
          data: benchVals,
          backgroundColor: '#8B5CF6',
          borderRadius: 6,
          maxBarThickness: 34,
        });
      }

      state.charts.teacherDimensions = new global.Chart(el.chartTeacherDimensions, {
        type: 'bar',
        data: { labels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } } },
          },
          scales: {
            y: { min: 0, max: 5, ticks: { stepSize: 1 }, grid: { color: '#f1f5f9' } },
            x: { grid: { display: false }, ticks: { font: { size: 10 } } },
          },
        },
      });

      // Análisis automático del Gráfico 1 Docente (Dimensiones vs. Referencia ITVEC)
      if (el.chartTeacherDimAnalysis) {
        const sortedD = [...dimStats].sort((a, b) => b.avg - a.avg);
        const topD = sortedD[0];
        const lowD = sortedD[sortedD.length - 1];
        const myOverall = dimStats.reduce((s, d) => s + d.avg, 0) / dimStats.length;
        const benchOverall = state.teacherBenchmarks?.global ?? null;
        let benchSentence = '';
        if (hasBench) {
          const validPairs = dimStats.filter(
            (d) => typeof state.teacherBenchmarks?.byTipo?.[d.tipo] === 'number'
          );
          const aboveCount = validPairs.filter(
            (d) => d.avg >= state.teacherBenchmarks.byTipo[d.tipo] - 0.005
          ).length;
          const diffGlobal = benchOverall !== null ? myOverall - benchOverall : null;
          benchSentence =
            `Superas o igualas la referencia institucional anónima ITVEC en <strong>${aboveCount} de ${validPairs.length} rúbricas</strong>` +
            (diffGlobal !== null
              ? ` (${diffGlobal >= 0 ? '+' : ''}${diffGlobal.toFixed(2)} pts frente al promedio institucional de ${benchOverall.toFixed(2)}). `
              : '. ');
        }
        el.chartTeacherDimAnalysis.innerHTML =
          `<strong class="text-itvec-navy">Interpretación:</strong> ${benchSentence}` +
          `Tu mayor fortaleza pedagógica se destaca en <strong>${escapeHtml(topD.tipo)}</strong> (${topD.avg.toFixed(2)}, ${classifyGrade(topD.avg).label})` +
          (lowD && lowD.tipo !== topD.tipo
            ? `, mientras que el principal margen de crecimiento se ubica en <strong>${escapeHtml(lowD.tipo)}</strong> (${lowD.avg.toFixed(2)}, ${classifyGrade(lowD.avg).label}).`
            : '.');
      }
    }

    if (el.chartTeacherQuestions && evalsList.length > 0) {
      const distinctCourses = new Map();
      for (const e of evalsList) {
        const ck = `${e.semestreNum}||${e.materia}`;
        if (!distinctCourses.has(ck)) {
          distinctCourses.set(ck, {
            semNum: e.semestreNum,
            periodo: e.periodo,
            materia: e.materia,
            label: `${e.semestreNum}° ${e.materia}`,
            full: `${e.materia} (${e.semestreLabel} · ${e.periodo})`,
            vals: [],
          });
        }
        distinctCourses.get(ck).vals.push(e.promedio);
      }

      const useCourseSummary = distinctCourses.size > 1 && evalsList.length > 12;
      let labels;
      let fullLabels;
      let values;

      if (useCourseSummary) {
        const list = [...distinctCourses.values()].sort((a, b) => a.semNum - b.semNum);
        labels = list.map((c) => (c.label.length > 28 ? `${c.label.slice(0, 27)}…` : c.label));
        fullLabels = list.map((c) => `${c.full} (${c.vals.length} preguntas)`);
        values = list.map((c) => Number((c.vals.reduce((a, b) => a + b, 0) / c.vals.length).toFixed(2)));
        if (el.chartTeacherQuestionsTitle) {
          el.chartTeacherQuestionsTitle.textContent = 'Evolución por Materia Dictada';
        }
        if (el.chartTeacherQuestionsSubtitle) {
          el.chartTeacherQuestionsSubtitle.textContent =
            'Promedio por curso (filtra una materia arriba para ver el detalle de cada pregunta)';
        }
        if (el.chartTeacherQAnalysis) {
          const first = list[0];
          const last = list[list.length - 1];
          const firstAvg = values[0];
          const lastAvg = values[values.length - 1];
          const delta = lastAvg - firstAvg;
          const pct = firstAvg > 0 ? (delta / firstAvg) * 100 : 0;
          const bestIdx = values.indexOf(Math.max(...values));
          const trendTxt =
            delta >= 0.05
              ? `evidenciando un crecimiento de <strong>+${delta.toFixed(2)} pts (+${pct.toFixed(1)}%)</strong>`
              : delta <= -0.05
                ? `con una variación de <strong>${delta.toFixed(2)} pts (${pct.toFixed(1)}%)</strong> respecto a tu primer curso`
                : `manteniendo un nivel altamente estable (<strong>${delta >= 0 ? '+' : ''}${delta.toFixed(2)} pts</strong>)`;
          el.chartTeacherQAnalysis.innerHTML =
            `<strong class="text-[#0F766E]">Análisis evolutivo:</strong> Entre <strong>${escapeHtml(first.label)}</strong> (${firstAvg.toFixed(2)}) y <strong>${escapeHtml(last.label)}</strong> (${lastAvg.toFixed(2)}), ${trendTxt}. ` +
            `Tu calificación más alta corresponde a <strong>${escapeHtml(list[bestIdx].label)}</strong> (${values[bestIdx].toFixed(2)}, ${classifyGrade(values[bestIdx].toFixed ? values[bestIdx] : 0).label}).`;
        }
      } else {
        labels = evalsList.map((e, i) => `P${i + 1}: ${e.pregunta.length > 28 ? `${e.pregunta.slice(0, 27)}…` : e.pregunta}`);
        fullLabels = evalsList.map((e) => `${e.tipo} — ${e.pregunta}`);
        values = evalsList.map((e) => e.promedio);
        if (el.chartTeacherQuestionsTitle) {
          el.chartTeacherQuestionsTitle.textContent = 'Resultados por Pregunta Evaluada';
        }
        if (el.chartTeacherQuestionsSubtitle) {
          el.chartTeacherQuestionsSubtitle.textContent = 'Escala oficial de 5 niveles (0.00 a 5.00)';
        }
        if (el.chartTeacherQAnalysis) {
          const sortedQ = [...evalsList].sort((a, b) => b.promedio - a.promedio);
          const bestQ = sortedQ[0];
          const lowQ = sortedQ[sortedQ.length - 1];
          const supCount = evalsList.filter((e) => e.promedio >= 4.6).length;
          const highOrSup = evalsList.filter((e) => e.promedio >= 4.0).length;
          const shortBest = bestQ.pregunta.length > 68 ? `${bestQ.pregunta.slice(0, 67)}…` : bestQ.pregunta;
          const shortLow = lowQ.pregunta.length > 68 ? `${lowQ.pregunta.slice(0, 67)}…` : lowQ.pregunta;
          el.chartTeacherQAnalysis.innerHTML =
            `<strong class="text-[#0F766E]">Interpretación:</strong> De <strong>${evalsList.length} pregunta(s)</strong> analizada(s), <strong>${supCount}</strong> alcanzaron nivel Superior y <strong>${highOrSup}</strong> superaron 4.00. ` +
            `El aspecto mejor valorado fue <em>"${escapeHtml(shortBest)}"</em> (<strong>${bestQ.promedio.toFixed(2)}</strong>), mientras que el principal foco de mejora es <em>"${escapeHtml(shortLow)}"</em> (<strong>${lowQ.promedio.toFixed(2)}</strong>).`;
        }
      }

      const colors = values.map((v) => {
        if (v >= 4.6) return '#047857';
        if (v >= 4.0) return '#0369A1';
        if (v >= 3.5) return '#B45309';
        if (v >= 3.0) return '#C2410C';
        return '#BE123C';
      });

      state.charts.teacherQuestions = new global.Chart(el.chartTeacherQuestions, {
        type: 'bar',
        data: {
          labels,
          datasets: [{ label: 'Puntaje', data: values, backgroundColor: colors, borderRadius: 5, maxBarThickness: 24 }],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                title(items) {
                  return fullLabels[items[0]?.dataIndex ?? 0] || '';
                },
                label(ctx) {
                  return `Promedio: ${Number(ctx.parsed.x).toFixed(2)} / 5.00`;
                },
              },
            },
          },
          scales: {
            x: { min: 0, max: 5, ticks: { stepSize: 1 }, grid: { color: '#f1f5f9' } },
            y: { grid: { display: false }, ticks: { font: { size: 10 } } },
          },
        },
      });
    }
  }

  function populateAdminOverviewSubjects(resetSelection) {
    if (!el.adminOverviewSubject) return;
    const semVal = el.adminOverviewSemester?.value || '5';
    const isAllSem = semVal === 'ALL';
    const semNum = isAllSem ? null : Number(semVal);
    const prevValue = resetSelection ? 'ALL' : el.adminOverviewSubject.value || 'ALL';

    const grades = (state.adminAllGrades || []).filter(
      (r) =>
        (isAllSem ? r.semestreNum <= 5 : r.semestreNum === semNum) &&
        (r.curso === 'SI' || typeof r.calificacion === 'number') &&
        typeof r.calificacion === 'number'
    );

    const subjectMap = new Map();
    for (const r of grades) {
      const key = `${r.semestreNum}||${r.materia}`;
      if (!subjectMap.has(key)) {
        subjectMap.set(key, {
          key,
          semestreNum: r.semestreNum,
          periodo: r.periodo,
          materia: r.materia,
          count: 0,
        });
      }
      subjectMap.get(key).count += 1;
    }

    const subjects = [...subjectMap.values()].sort((a, b) => {
      if (a.semestreNum !== b.semestreNum) return a.semestreNum - b.semestreNum;
      return a.materia.localeCompare(b.materia, 'es');
    });

    const defaultLabel = isAllSem
      ? 'Todas las materias (1° a 5° sem)'
      : 'Todas las materias del semestre';

    el.adminOverviewSubject.innerHTML =
      `<option value="ALL">${defaultLabel}</option>` +
      subjects
        .map((s) => {
          const label = isAllSem
            ? `${s.semestreNum}° Sem · ${s.materia} (${s.count})`
            : `${s.materia} (${s.count})`;
          return `<option value="${escapeHtml(s.key)}">${escapeHtml(label)}</option>`;
        })
        .join('');

    if (prevValue !== 'ALL' && subjectMap.has(prevValue)) {
      el.adminOverviewSubject.value = prevValue;
    } else {
      el.adminOverviewSubject.value = 'ALL';
    }
  }

  function buildCohortSummaries(semVal) {
    const isAllSem = semVal === 'ALL';
    const semNum = isAllSem ? null : Number(semVal);
    const records = (state.adminAllGrades || []).filter(
      (r) =>
        (isAllSem ? r.semestreNum <= 5 : r.semestreNum === semNum) &&
        (r.curso === 'SI' || typeof r.calificacion === 'number')
    );
    const byCed = new Map();
    for (const r of records) {
      if (!byCed.has(r.cedula)) byCed.set(r.cedula, []);
      byCed.get(r.cedula).push(r);
    }

    const stuMap = new Map(state.studentsList.map((s) => [s.cedula, s]));
    const rows = [];

    for (const [ced, recs] of byCed.entries()) {
      const graded = recs.filter((r) => typeof r.calificacion === 'number');
      if (graded.length === 0) continue;
      const avgGrade = graded.reduce((s, r) => s + r.calificacion, 0) / graded.length;
      const withAtt = recs.filter((r) => typeof r.asistencia === 'number');
      const avgAtt =
        withAtt.length > 0 ? withAtt.reduce((s, r) => s + r.asistencia, 0) / withAtt.length : null;
      const aprobadas = recs.filter((r) => r.estado === 'APROBÓ').length;
      const reprobadas = recs.filter((r) => r.estado === 'REPROBÓ').length;
      const habilito = recs.some((r) => r.habilito === 'Sí');
      const rankRec = !isAllSem ? recs.find((r) => typeof r.rankingSemestre === 'number') : null;
      const rankAttRec = !isAllSem ? recs.find((r) => typeof r.rankingAsistencia === 'number') : null;
      const stu = stuMap.get(ced) || { cedula: ced, nombreCompleto: ced };

      const reasons = [];
      if (reprobadas > 0) reasons.push(`${reprobadas} reprobada(s)`);
      if (avgAtt !== null && avgAtt < 80) reasons.push(`Asistencia ${avgAtt.toFixed(1)}%`);
      if (habilito) reasons.push('Habilitó');

      rows.push({
        cedula: ced,
        nombre: stu.nombreCompleto,
        avgGrade,
        avgAtt,
        aprobadas,
        cursadas: graded.length,
        reprobadas,
        habilito,
        rankGrade: rankRec ? rankRec.rankingSemestre : null,
        rankAtt: rankAttRec ? rankAttRec.rankingAsistencia : null,
        alertReasons: reasons,
      });
    }

    rows.sort((a, b) => {
      if (a.rankGrade !== null && b.rankGrade !== null) return a.rankGrade - b.rankGrade;
      return b.avgGrade - a.avgGrade;
    });
    return rows;
  }

  function buildSubjectStudentRows(subjectKey) {
    const [semStr, ...rest] = String(subjectKey).split('||');
    const targetSem = Number(semStr);
    const targetMateria = rest.join('||');
    const stuMap = new Map(state.studentsList.map((s) => [s.cedula, s]));

    const matching = (state.adminAllGrades || []).filter(
      (r) =>
        r.semestreNum === targetSem &&
        r.materia === targetMateria &&
        (r.curso === 'SI' || typeof r.calificacion === 'number') &&
        typeof r.calificacion === 'number'
    );

    const rows = matching.map((r) => {
      const stu = stuMap.get(r.cedula) || { cedula: r.cedula, nombreCompleto: r.cedula };
      const reasons = [];
      if (r.estado === 'REPROBÓ' || r.calificacion < 3.0) reasons.push('Reprobó');
      if (typeof r.asistencia === 'number' && r.asistencia < 80) {
        reasons.push(`Asistencia ${r.asistencia.toFixed(0)}%`);
      }
      if (r.habilito === 'Sí') reasons.push('Habilitó');

      return {
        cedula: r.cedula,
        nombre: stu.nombreCompleto,
        semestreNum: r.semestreNum,
        semestreLabel: r.semestreLabel,
        periodo: r.periodo,
        materia: r.materia,
        calificacion: r.calificacion,
        asistencia: typeof r.asistencia === 'number' ? r.asistencia : null,
        estado: r.estado,
        habilito: r.habilito === 'Sí',
        alertReasons: reasons,
      };
    });

    rows.sort((a, b) => {
      if (b.calificacion !== a.calificacion) return b.calificacion - a.calificacion;
      const attA = a.asistencia ?? -1;
      const attB = b.asistencia ?? -1;
      if (attB !== attA) return attB - attA;
      return a.nombre.localeCompare(b.nombre, 'es');
    });

    return {
      semestreNum: targetSem,
      periodo: rows[0]?.periodo || '',
      materia: targetMateria,
      rows,
    };
  }

  function bindOverviewJumpButtons() {
    el.adminOverviewSection.querySelectorAll('.ov-jump-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ced = btn.dataset.openCed;
        if (!ced) return;
        state.adminOverviewActive = false;
        await syncAdminViewMode();
        await loadAdminSelectedStudent(ced);
      });
    });
  }

  function renderAdminOverview() {
    const semVal = el.adminOverviewSemester?.value || '5';
    const subjectVal = el.adminOverviewSubject?.value || 'ALL';

    if (subjectVal !== 'ALL') {
      const data = buildSubjectStudentRows(subjectVal);
      const rows = data.rows;
      const avgGrade =
        rows.length > 0 ? rows.reduce((s, r) => s + r.calificacion, 0) / rows.length : null;
      const attRows = rows.filter((r) => r.asistencia !== null);
      const avgAtt =
        attRows.length > 0 ? attRows.reduce((s, r) => s + r.asistencia, 0) / attRows.length : null;
      const aprobCount = rows.filter((r) => r.estado === 'APROBÓ').length;
      const alerts = rows.filter((r) => r.alertReasons.length > 0);

      if (el.ovSubtitle) {
        el.ovSubtitle.textContent = `Filtro por materia activo: ${data.materia} (${data.semestreNum}° Semestre · ${data.periodo})`;
      }
      if (el.ovKpiStudentsLabel) el.ovKpiStudentsLabel.textContent = 'Alumnos que Cursaron';
      if (el.ovKpiGradeLabel) el.ovKpiGradeLabel.textContent = 'Promedio de la Materia';
      if (el.ovKpiAttLabel) el.ovKpiAttLabel.textContent = 'Asistencia en Materia';
      if (el.ovKpiAlertsLabel) el.ovKpiAlertsLabel.textContent = 'Alertas en Materia';

      el.ovKpiStudents.textContent = String(rows.length);
      el.ovKpiAvgGrade.textContent = avgGrade !== null ? avgGrade.toFixed(2) : '—';
      el.ovKpiAvgAtt.textContent = avgAtt !== null ? `${avgAtt.toFixed(1)}%` : '—';
      el.ovKpiAlerts.textContent = String(alerts.length);

      if (el.ovHonorTitle) el.ovHonorTitle.textContent = 'Mejores Calificaciones en la Materia (Top 5)';
      if (el.ovAlertsTitle) el.ovAlertsTitle.textContent = 'Alertas en la Materia';
      if (el.ovTableTitle) el.ovTableTitle.textContent = `Calificaciones — ${data.materia}`;
      if (el.ovTableSubtitle) {
        el.ovTableSubtitle.textContent = `${data.semestreNum}° Semestre (${data.periodo}) · ${rows.length} estudiante(s) cursaron · ${aprobCount} aprobado(s), ${rows.length - aprobCount} reprobado(s)`;
        el.ovTableSubtitle.classList.remove('hidden');
      }
      el.btnOvClearSubject?.classList.remove('hidden');
      if (el.ovColGrade) el.ovColGrade.textContent = 'Calificación';
      if (el.ovColStatus) el.ovColStatus.textContent = 'Estado';

      const top5 = rows.slice(0, 5);
      el.ovHonorList.innerHTML =
        top5.length > 0
          ? top5
              .map(
                (item, idx) => `
              <button type="button" data-open-ced="${escapeHtml(item.cedula)}" class="ov-jump-btn w-full text-left px-3 py-2.5 rounded-xl border border-slate-200 hover:border-itvec-indigo hover:bg-indigo-50/40 transition flex items-center justify-between gap-2">
                <div class="flex items-center gap-3 min-w-0">
                  <span class="w-7 h-7 rounded-lg bg-itvec-navy text-white text-xs font-extrabold flex items-center justify-center shrink-0">#${idx + 1}</span>
                  <div class="min-w-0">
                    <p class="text-xs sm:text-sm font-bold text-slate-900 truncate">${escapeHtml(item.nombre)}</p>
                    <p class="text-[11px] text-slate-500">Asist. ${item.asistencia !== null ? `${item.asistencia.toFixed(0)}%` : '—'} · ${escapeHtml(item.estado)}${item.habilito ? ' · Habilitó' : ''}</p>
                  </div>
                </div>
                <span class="text-sm font-extrabold text-[#047857] shrink-0">${item.calificacion.toFixed(2)}</span>
              </button>`
              )
              .join('')
          : '<p class="text-xs text-slate-500">Ningún estudiante cursó esta materia.</p>';

      el.ovAlertsList.innerHTML =
        alerts.length > 0
          ? alerts
              .map(
                (item) => `
              <button type="button" data-open-ced="${escapeHtml(item.cedula)}" class="ov-jump-btn w-full text-left px-3 py-2.5 rounded-xl border border-rose-200 bg-rose-50/40 hover:bg-rose-50 transition flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-xs sm:text-sm font-bold text-slate-900 truncate">${escapeHtml(item.nombre)} <span class="font-semibold text-slate-500">(${item.calificacion.toFixed(2)})</span></p>
                  <div class="flex flex-wrap gap-1 mt-1">
                    ${item.alertReasons
                      .map(
                        (reason) =>
                          `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFE4E6] text-[#BE123C]">${escapeHtml(reason)}</span>`
                      )
                      .join('')}
                  </div>
                </div>
                <span class="text-xs font-bold text-itvec-navy shrink-0">Ver →</span>
              </button>`
              )
              .join('')
          : '<div class="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-3 text-xs font-semibold text-[#047857]">Sin alertas en esta materia: todos los estudiantes aprobaron con buena asistencia.</div>';

      el.ovCohortTbody.innerHTML =
        rows.length > 0
          ? rows
              .map((item, idx) => {
                const statusBadge =
                  item.estado === 'APROBÓ'
                    ? '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#D1FAE5] text-[#047857]">APROBÓ</span>'
                    : '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FFE4E6] text-[#BE123C]">REPROBÓ</span>';
                const habBadge = item.habilito
                  ? ' <span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#FEF3C7] text-[#B45309] border border-amber-300">Habilitó</span>'
                  : '';
                return `
              <tr class="hover:bg-slate-50 transition-colors">
                <td class="px-4 py-2.5 text-center font-bold text-itvec-navy">#${idx + 1}</td>
                <td class="px-4 py-2.5">
                  <span class="font-semibold text-slate-900 block">${escapeHtml(item.nombre)}</span>
                  <span class="text-[11px] text-slate-500">C.C. ${escapeHtml(item.cedula)}</span>
                </td>
                <td class="px-4 py-2.5 text-center font-extrabold text-slate-900">${item.calificacion.toFixed(2)}</td>
                <td class="px-4 py-2.5 text-center">${renderPerformanceBadge(item.calificacion)}</td>
                <td class="px-4 py-2.5 text-center font-semibold text-[#0D9488]">${item.asistencia !== null ? `${item.asistencia.toFixed(0)}%` : '—'}</td>
                <td class="px-4 py-2.5 text-center">${statusBadge}${habBadge}</td>
                <td class="px-4 py-2.5 text-center">
                  <button type="button" data-open-ced="${escapeHtml(item.cedula)}" class="ov-jump-btn px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-itvec-navy hover:text-white text-itvec-navy text-xs font-semibold transition">
                    Ver ficha
                  </button>
                </td>
              </tr>`;
              })
              .join('')
          : '<tr><td colspan="7" class="px-4 py-8 text-center text-xs text-slate-500">No hay estudiantes con calificación en esta asignatura.</td></tr>';

      bindOverviewJumpButtons();
      renderAdminCohortTrendChart();
      renderAdminSubjectsXray();
      return;
    }

    // Vista consolidada por semestre (o todos los semestres)
    const summaries = buildCohortSummaries(semVal);

    if (el.ovSubtitle) {
      el.ovSubtitle.textContent =
        semVal === 'ALL'
          ? 'Consolidado acumulado de todos los semestres cursados (1° a 5°)'
          : 'Cuadro de honor, alertas tempranas y calificaciones por semestre o por materia';
    }
    if (el.ovKpiStudentsLabel) el.ovKpiStudentsLabel.textContent = 'Estudiantes Evaluados';
    if (el.ovKpiGradeLabel) el.ovKpiGradeLabel.textContent = 'Promedio del Curso';
    if (el.ovKpiAttLabel) el.ovKpiAttLabel.textContent = 'Asistencia del Curso';
    if (el.ovKpiAlertsLabel) el.ovKpiAlertsLabel.textContent = 'Alertas de Seguimiento';
    if (el.ovHonorTitle) el.ovHonorTitle.textContent = 'Cuadro de Honor (Top 5)';
    if (el.ovAlertsTitle) el.ovAlertsTitle.textContent = 'Alertas de Seguimiento Pastoral / Académico';
    if (el.ovTableTitle) {
      el.ovTableTitle.textContent =
        semVal === 'ALL'
          ? 'Listado Consolidado Acumulado (1° a 5° Semestre)'
          : `Listado Consolidado — ${semVal}° Semestre`;
    }
    el.ovTableSubtitle?.classList.add('hidden');
    el.btnOvClearSubject?.classList.add('hidden');
    if (el.ovColGrade) el.ovColGrade.textContent = 'Promedio';
    if (el.ovColStatus) el.ovColStatus.textContent = 'Aprobadas';

    const avgCourseGrade =
      summaries.length > 0
        ? summaries.reduce((s, r) => s + r.avgGrade, 0) / summaries.length
        : null;
    const attRows = summaries.filter((r) => r.avgAtt !== null);
    const avgCourseAtt =
      attRows.length > 0 ? attRows.reduce((s, r) => s + r.avgAtt, 0) / attRows.length : null;
    const alerts = summaries.filter((r) => r.alertReasons.length > 0);

    el.ovKpiStudents.textContent = String(summaries.length);
    el.ovKpiAvgGrade.textContent = avgCourseGrade !== null ? avgCourseGrade.toFixed(2) : '—';
    el.ovKpiAvgAtt.textContent = avgCourseAtt !== null ? `${avgCourseAtt.toFixed(1)}%` : '—';
    el.ovKpiAlerts.textContent = String(alerts.length);

    // Top 5 Cuadro de Honor
    const top5 = summaries.slice(0, 5);
    el.ovHonorList.innerHTML =
      top5.length > 0
        ? top5
            .map(
              (item, idx) => `
            <button type="button" data-open-ced="${escapeHtml(item.cedula)}" class="ov-jump-btn w-full text-left px-3 py-2.5 rounded-xl border border-slate-200 hover:border-itvec-indigo hover:bg-indigo-50/40 transition flex items-center justify-between gap-2">
              <div class="flex items-center gap-3 min-w-0">
                <span class="w-7 h-7 rounded-lg bg-itvec-navy text-white text-xs font-extrabold flex items-center justify-center shrink-0">#${item.rankGrade ?? idx + 1}</span>
                <div class="min-w-0">
                  <p class="text-xs sm:text-sm font-bold text-slate-900 truncate">${escapeHtml(item.nombre)}</p>
                  <p class="text-[11px] text-slate-500">Asist. ${item.avgAtt !== null ? `${item.avgAtt.toFixed(1)}%` : '—'} · ${item.aprobadas}/${item.cursadas} aprob.</p>
                </div>
              </div>
              <span class="text-sm font-extrabold text-[#047857] shrink-0">${item.avgGrade.toFixed(2)}</span>
            </button>`
            )
            .join('')
        : '<p class="text-xs text-slate-500">Sin datos registrados para este semestre.</p>';

    // Alertas de seguimiento
    el.ovAlertsList.innerHTML =
      alerts.length > 0
        ? alerts
            .map(
              (item) => `
            <button type="button" data-open-ced="${escapeHtml(item.cedula)}" class="ov-jump-btn w-full text-left px-3 py-2.5 rounded-xl border border-rose-200 bg-rose-50/40 hover:bg-rose-50 transition flex items-center justify-between gap-2">
              <div class="min-w-0">
                <p class="text-xs sm:text-sm font-bold text-slate-900 truncate">${escapeHtml(item.nombre)}</p>
                <div class="flex flex-wrap gap-1 mt-1">
                  ${item.alertReasons
                    .map(
                      (reason) =>
                        `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFE4E6] text-[#BE123C]">${escapeHtml(reason)}</span>`
                    )
                    .join('')}
                </div>
              </div>
              <span class="text-xs font-bold text-itvec-navy shrink-0">Ver →</span>
            </button>`
            )
            .join('')
        : '<div class="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-3 text-xs font-semibold text-[#047857]">Sin alertas en este semestre: todos los estudiantes cumplen las metas.</div>';

    // Tabla consolidada del semestre
    el.ovCohortTbody.innerHTML = summaries
      .map(
        (item, idx) => `
        <tr class="hover:bg-slate-50 transition-colors">
          <td class="px-4 py-2.5 text-center font-bold text-itvec-navy">#${item.rankGrade ?? idx + 1}</td>
          <td class="px-4 py-2.5">
            <span class="font-semibold text-slate-900 block">${escapeHtml(item.nombre)}</span>
            <span class="text-[11px] text-slate-500">C.C. ${escapeHtml(item.cedula)}${item.habilito ? ' · Habilitó' : ''}</span>
          </td>
          <td class="px-4 py-2.5 text-center font-bold text-slate-900">${item.avgGrade.toFixed(2)}</td>
          <td class="px-4 py-2.5 text-center">${renderPerformanceBadge(item.avgGrade)}</td>
          <td class="px-4 py-2.5 text-center font-semibold text-[#0D9488]">${item.avgAtt !== null ? `${item.avgAtt.toFixed(1)}%` : '—'}</td>
          <td class="px-4 py-2.5 text-center text-slate-700">${item.aprobadas} / ${item.cursadas}</td>
          <td class="px-4 py-2.5 text-center">
            <button type="button" data-open-ced="${escapeHtml(item.cedula)}" class="ov-jump-btn px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-itvec-navy hover:text-white text-itvec-navy text-xs font-semibold transition">
              Ver ficha
            </button>
          </td>
        </tr>`
      )
      .join('');

    bindOverviewJumpButtons();
    renderAdminCohortTrendChart();
    renderAdminSubjectsXray();
  }

  // A3: Tendencia Institucional de la Cohorte (1° a 5° Semestre)
  function renderAdminCohortTrendChart() {
    if (typeof global.Chart === 'undefined' || !el.chartAdminCohortTrend) return;
    if (state.charts.adminCohortTrend) {
      state.charts.adminCohortTrend.destroy();
      state.charts.adminCohortTrend = null;
    }

    const grades = state.adminAllGrades || [];
    const bySem = new Map();
    for (const r of grades) {
      if (r.semestreNum > 5) continue;
      if (!(r.curso === 'SI' || typeof r.calificacion === 'number') || typeof r.calificacion !== 'number') continue;
      if (!bySem.has(r.semestreNum)) {
        bySem.set(r.semestreNum, {
          semNum: r.semestreNum,
          periodo: r.periodo,
          students: new Set(),
          grades: [],
          atts: [],
        });
      }
      const b = bySem.get(r.semestreNum);
      b.students.add(r.cedula);
      b.grades.push(r.calificacion);
      if (typeof r.asistencia === 'number') b.atts.push(r.asistencia);
    }

    const ordered = [...bySem.values()].sort((a, b) => a.semNum - b.semNum);
    if (ordered.length === 0) return;

    const labels = ordered.map((s) => `${s.semNum}° (${s.periodo})`);
    const avgGrades = ordered.map((s) => Number((s.grades.reduce((x, y) => x + y, 0) / s.grades.length).toFixed(2)));
    const avgAtts = ordered.map((s) =>
      s.atts.length ? Number((s.atts.reduce((x, y) => x + y, 0) / s.atts.length).toFixed(1)) : null
    );
    const activeCounts = ordered.map((s) => s.students.size);

    state.charts.adminCohortTrend = new global.Chart(el.chartAdminCohortTrend, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            type: 'bar',
            label: 'Estudiantes Activos',
            data: activeCounts,
            backgroundColor: 'rgba(139, 92, 246, 0.28)',
            borderColor: '#8B5CF6',
            borderWidth: 1.5,
            borderRadius: 6,
            maxBarThickness: 36,
            yAxisID: 'yCount',
          },
          {
            type: 'line',
            label: 'Promedio Curso (0-5)',
            data: avgGrades,
            borderColor: '#2563EB',
            backgroundColor: '#2563EB',
            borderWidth: 2.5,
            pointRadius: 5,
            tension: 0.25,
            yAxisID: 'yGrade',
          },
          {
            type: 'line',
            label: 'Asistencia (%)',
            data: avgAtts,
            borderColor: '#0D9488',
            backgroundColor: '#0D9488',
            borderDash: [4, 4],
            borderWidth: 2,
            pointRadius: 4,
            tension: 0.25,
            yAxisID: 'yAtt',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } } },
        },
        scales: {
          yGrade: { type: 'linear', position: 'left', min: 0, max: 5, title: { display: true, text: 'Nota', font: { size: 10 } }, grid: { color: '#f1f5f9' } },
          yAtt: { type: 'linear', position: 'right', min: 0, max: 100, ticks: { callback: (v) => `${v}%` }, grid: { drawOnChartArea: false } },
          yCount: { type: 'linear', display: false, min: 0, max: Math.max(...activeCounts) + 6 },
          x: { grid: { display: false }, ticks: { font: { size: 11 } } },
        },
      },
    });

    if (el.chartAdminCohortAnalysis) {
      const first = ordered[0];
      const last = ordered[ordered.length - 1];
      const firstG = avgGrades[0];
      const lastG = avgGrades[avgGrades.length - 1];
      const retentionPct = first.students.size > 0 ? Math.round((last.students.size / first.students.size) * 100) : 0;
      const bestIdx = avgGrades.indexOf(Math.max(...avgGrades));
      el.chartAdminCohortAnalysis.innerHTML =
        `<strong class="text-itvec-navy">Tendencia institucional:</strong> La cohorte pasó de <strong>${first.students.size} estudiantes</strong> en ${first.semNum}° Sem a <strong>${last.students.size} activos</strong> en ${last.semNum}° Sem (retención acumulada del <strong>${retentionPct}%</strong>). ` +
        `El promedio general pasó de <strong>${firstG.toFixed(2)}</strong> a <strong>${lastG.toFixed(2)}</strong> (${lastG - firstG >= 0 ? '+' : ''}${(lastG - firstG).toFixed(2)} pts); el mejor promedio histórico del grupo fue en <strong>${labels[bestIdx]}</strong> (${avgGrades[bestIdx].toFixed(2)}).`;
    }
  }

  // A1: Radiografía de las 20 Asignaturas del Pensum (ordenadas de mayor a menor exigencia)
  function renderAdminSubjectsXray() {
    if (!el.ovSubjectsXrayTbody) return;
    const grades = (state.adminAllGrades || []).filter(
      (r) => r.semestreNum <= 5 && (r.curso === 'SI' || typeof r.calificacion === 'number') && typeof r.calificacion === 'number'
    );
    const map = new Map();
    for (const r of grades) {
      const key = `${r.semestreNum}||${r.materia}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          semestreNum: r.semestreNum,
          periodo: r.periodo,
          materia: r.materia,
          grades: [],
          atts: [],
          aprob: 0,
          reprob: 0,
          hab: 0,
        });
      }
      const b = map.get(key);
      b.grades.push(r.calificacion);
      if (typeof r.asistencia === 'number') b.atts.push(r.asistencia);
      if (r.estado === 'APROBÓ') b.aprob += 1;
      else if (r.estado === 'REPROBÓ') b.reprob += 1;
      if (r.habilito === 'Sí') b.hab += 1;
    }

    const list = [...map.values()]
      .map((b) => ({
        ...b,
        count: b.grades.length,
        avg: b.grades.reduce((x, y) => x + y, 0) / b.grades.length,
        avgAtt: b.atts.length ? b.atts.reduce((x, y) => x + y, 0) / b.atts.length : null,
        passRate: b.grades.length ? Math.round((b.aprob / b.grades.length) * 100) : 0,
      }))
      .sort((a, b) => a.avg - b.avg);

    el.ovSubjectsXrayTbody.innerHTML = list
      .map((item) => {
        const passCls =
          item.passRate < 80
            ? 'bg-[#FFE4E6] text-[#BE123C]'
            : item.passRate < 95
              ? 'bg-[#FEF3C7] text-[#B45309]'
              : 'bg-[#D1FAE5] text-[#047857]';
        const extras = [];
        if (item.reprob > 0) extras.push(`<span class="px-1.5 py-0.5 rounded bg-[#FFE4E6] text-[#BE123C] text-[10px] font-bold">${item.reprob} reprob.</span>`);
        if (item.hab > 0) extras.push(`<span class="px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#B45309] text-[10px] font-bold">${item.hab} habil.</span>`);
        return `
          <tr class="hover:bg-slate-50 transition-colors">
            <td class="px-4 py-2.5 whitespace-nowrap text-xs font-semibold text-slate-600">${item.semestreNum}° (${escapeHtml(item.periodo)})</td>
            <td class="px-4 py-2.5 font-semibold text-slate-900">${escapeHtml(item.materia)}</td>
            <td class="px-4 py-2.5 text-center text-slate-700">${item.count}</td>
            <td class="px-4 py-2.5 text-center font-extrabold text-itvec-navy">${item.avg.toFixed(2)}</td>
            <td class="px-4 py-2.5 text-center"><span class="inline-block px-2 py-0.5 rounded-full text-xs font-bold ${passCls}">${item.passRate}%</span></td>
            <td class="px-4 py-2.5 text-center">${extras.length ? extras.join(' ') : '<span class="text-xs text-slate-400">Sin novedades</span>'}</td>
            <td class="px-4 py-2.5 text-center font-semibold text-[#0D9488]">${item.avgAtt !== null ? `${item.avgAtt.toFixed(1)}%` : '—'}</td>
            <td class="px-4 py-2.5 text-center">
              <button type="button" data-xray-sem="${item.semestreNum}" data-xray-key="${escapeHtml(item.key)}" class="ov-xray-btn px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-itvec-navy hover:text-white text-itvec-navy text-xs font-semibold transition">
                Ver alumnos
              </button>
            </td>
          </tr>`;
      })
      .join('');

    el.ovSubjectsXrayTbody.querySelectorAll('.ov-xray-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const semStr = btn.dataset.xraySem || 'ALL';
        state.adminStudentSemester = semStr;
        if (el.adminOverviewSemester) el.adminOverviewSemester.value = semStr;
        if (
          el.adminStudentSemester &&
          [...el.adminStudentSemester.options].some((o) => o.value === semStr)
        ) {
          el.adminStudentSemester.value = semStr;
        }
        renderAdminToolbar();
        populateAdminOverviewSubjects(false);
        if (el.adminOverviewSubject) el.adminOverviewSubject.value = btn.dataset.xrayKey;
        renderAdminOverview();
        el.adminOverviewSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  function exportAdminOverviewCsv() {
    const semVal = el.adminOverviewSemester?.value || '5';
    const subjectVal = el.adminOverviewSubject?.value || 'ALL';

    if (subjectVal !== 'ALL') {
      const data = buildSubjectStudentRows(subjectVal);
      if (data.rows.length === 0) {
        showToast('No hay registros para exportar en esta materia.', 'error');
        return;
      }
      const header = [
        'Puesto',
        'Cédula',
        'Estudiante',
        'Semestre',
        'Periodo',
        'Asignatura',
        'Calificación',
        'Desempeño',
        '% Asistencia',
        'Estado',
        'Habilitó',
      ];
      const lines = [header.join(';')];
      data.rows.forEach((r, idx) => {
        const tier = classifyGrade(r.calificacion).label;
        lines.push(
          [
            idx + 1,
            sanitizeCsvCell(r.cedula),
            sanitizeCsvCell(r.nombre),
            sanitizeCsvCell(`${r.semestreNum}° Semestre`),
            sanitizeCsvCell(r.periodo),
            sanitizeCsvCell(r.materia),
            r.calificacion.toFixed(2).replace('.', ','),
            sanitizeCsvCell(tier),
            r.asistencia !== null ? `${r.asistencia.toFixed(1).replace('.', ',')}%` : '',
            sanitizeCsvCell(r.estado),
            r.habilito ? 'Sí' : 'No',
          ].join(';')
        );
      });
      const safeMateria = data.materia
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 40);
      const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Calificaciones_ITVEC_Sem${data.semestreNum}_${safeMateria}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Calificaciones de "${data.materia}" exportadas a CSV.`, 'success');
      return;
    }

    const summaries = buildCohortSummaries(semVal);
    if (summaries.length === 0) {
      showToast('No hay registros para exportar en este semestre.', 'error');
      return;
    }
    const header = [
      'Puesto Calificación',
      'Puesto Asistencia',
      'Cédula',
      'Estudiante',
      'Promedio',
      'Desempeño',
      '% Asistencia',
      'Aprobadas',
      'Cursadas',
      'Habilitó',
      'Alertas',
    ];
    const lines = [header.join(';')];
    for (const s of summaries) {
      const tier = classifyGrade(s.avgGrade).label;
      lines.push(
        [
          s.rankGrade ?? '',
          s.rankAtt ?? '',
          sanitizeCsvCell(s.cedula),
          sanitizeCsvCell(s.nombre),
          s.avgGrade.toFixed(2).replace('.', ','),
          sanitizeCsvCell(tier),
          s.avgAtt !== null ? `${s.avgAtt.toFixed(1).replace('.', ',')}%` : '',
          s.aprobadas,
          s.cursadas,
          s.habilito ? 'Sí' : 'No',
          sanitizeCsvCell(s.alertReasons.join(', ')),
        ].join(';')
      );
    }
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      semVal === 'ALL'
        ? 'Resumen_Curso_ITVEC_Consolidado_1_al_5.csv'
        : `Resumen_Curso_ITVEC_Semestre_${semVal}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(
      semVal === 'ALL'
        ? 'Resumen consolidado (1° a 5° Semestre) exportado a CSV.'
        : `Resumen del ${semVal}° Semestre exportado a CSV.`,
      'success'
    );
  }

  function showLoginView() {
    el.dashboardView.classList.add('hidden');
    el.passwordChangeView.classList.add('hidden');
    el.loginView.classList.remove('hidden');
  }

  function showPasswordChangeView(isMandatory) {
    el.loginView.classList.add('hidden');
    el.dashboardView.classList.add('hidden');
    el.passwordChangeView.classList.remove('hidden');
    disablePrivacyGuard();

    const account = state.authAccount || state.student;
    el.pwdStudentName.textContent = account?.nombreCompleto || '';
    el.pwdChangeForm.reset();
    hidePwdError();
    [el.ruleLength, el.ruleAlphanum, el.ruleNotCedula, el.ruleMatch].forEach((li) =>
      setRuleState(li, false)
    );

    if (isMandatory) {
      el.pwdChangeTitle.textContent = 'Primer ingreso: crea tu contraseña';
      el.pwdChangeSubtitle.innerHTML = `Hola <strong class="text-slate-700">${escapeHtml(
        account?.nombreCompleto || ''
      )}</strong>. Por tu seguridad, debes reemplazar tu contraseña inicial antes de continuar.`;
      el.btnSavePassword.textContent = 'Guardar nueva contraseña y entrar';
      el.btnCancelPasswordChange.classList.add('hidden');
      el.btnSaveOnlyEmail?.classList.add('hidden');
    } else {
      el.pwdChangeTitle.textContent = 'Cambiar clave o correo de recuperación';
      el.pwdChangeSubtitle.innerHTML = `Actualiza tu contraseña personal o tu correo de recuperación para <strong class="text-slate-700">${escapeHtml(
        account?.nombreCompleto || ''
      )}</strong>.`;
      el.btnSavePassword.textContent = 'Actualizar contraseña y correo';
      el.btnCancelPasswordChange.classList.remove('hidden');
      el.btnSaveOnlyEmail?.classList.remove('hidden');
    }

    if (el.inputRecoveryEmail) {
      el.inputRecoveryEmail.value = state.recoveryEmail || '';
      if (!state.recoveryEmail && account?.cedula) {
        fetchRecoveryEmail(account.cedula).then((saved) => {
          if (saved) {
            state.recoveryEmail = saved;
            if (!el.inputRecoveryEmail.value) el.inputRecoveryEmail.value = saved;
          }
        });
      }
    }

    el.inputNewPassword.focus();
  }

  async function ensureRecoveryEmailBanner() {
    if (!el.recoveryEmailBanner) return;
    if (state.recoveryEmailBannerDismissed) {
      el.recoveryEmailBanner.classList.add('hidden');
      return;
    }
    const account = state.authAccount || state.student;
    if (!account?.cedula) return;
    if (!state.recoveryEmailChecked) {
      state.recoveryEmailChecked = true;
      state.recoveryEmail = await fetchRecoveryEmail(account.cedula);
    }
    if (state.recoveryEmail) {
      el.recoveryEmailBanner.classList.add('hidden');
    } else {
      el.recoveryEmailBanner.classList.remove('hidden');
    }
  }

  function showDashboardOnly() {
    el.loginView.classList.add('hidden');
    el.passwordChangeView.classList.add('hidden');
    el.dashboardView.classList.remove('hidden');
    enablePrivacyGuard();
  }

  async function ensureCohortAveragesLoaded() {
    if (state.cohortAveragesLoaded) return;
    state.cohortAveragesLoaded = true;
    try {
      const list = await fetchCohortSubjectAverages();
      const map = new Map();
      for (const item of list || []) {
        map.set(`${item.semestreNum}||${String(item.materia).toUpperCase().trim()}`, item);
      }
      state.cohortAveragesMap = map;
      if (state.student && !state.isTeacher) {
        renderTable();
      }
    } catch {
      // Silencioso si el RPC aún no está desplegado
    }
  }

  function enterDashboard({ student, records, ranking }) {
    state.student = student;
    state.allRecords = records;
    if (ranking) {
      state.studentRanking = ranking;
    }
    state.filters = { semester: 'ALL', period: 'ALL', status: 'ALL', search: '' };
    state.sort = { key: 'semestreNum', dir: 'asc' };

    renderAdminToolbar();
    populateFilterOptions();
    if (
      state.isAdmin &&
      state.adminStudentSemester !== 'ALL' &&
      records.some((r) => String(r.semestreNum) === String(state.adminStudentSemester))
    ) {
      state.filters.semester = String(state.adminStudentSemester);
      if (el.filterSemester) el.filterSemester.value = String(state.adminStudentSemester);
    }
    renderStudentProfile();
    renderPensumProgress();
    updateSortIndicators();
    applyFiltersAndRender();
    ensureCohortAveragesLoaded();
    if (state.isAdmin && !state.adminAllGrades) {
      ensureAdminAllGradesLoaded().catch(() => {});
    }

    const audit = getNormalizationAudit();
    if (audit && APP_CONFIG.MODE === 'demo') {
      el.footerModeNote.textContent =
        `Instituto Teológico VEC · Portal Académico (Normalizador activo: ${audit.duplicatesRemoved} duplicado(s) omitido(s), ` +
        `${audit.namesUnified.length} nombre(s) unificado(s), ${audit.gradesStandardized} nota(s) estandarizada(s), ` +
        `${audit.sensitiveFieldsStripped} campo(s) sensible(s) ocultado(s))`;
    } else if (APP_CONFIG.MODE === 'supabase') {
      el.footerModeNote.textContent =
        'Instituto Teológico VEC · Portal Académico Oficial · Sesión privada protegida con Supabase RLS';
    }

    showDashboardOnly();
    loadPrintSignatures();
    enablePrivacyGuard();
    ensureRecoveryEmailBanner();
  }

  function setRuleState(liElement, passed) {
    const dot = liElement.querySelector('.rule-dot');
    if (passed) {
      liElement.classList.remove('text-slate-500');
      liElement.classList.add('text-emerald-700', 'font-semibold');
      dot.classList.remove('bg-slate-300');
      dot.classList.add('bg-emerald-500');
    } else {
      liElement.classList.remove('text-emerald-700', 'font-semibold');
      liElement.classList.add('text-slate-500');
      dot.classList.remove('bg-emerald-500');
      dot.classList.add('bg-slate-300');
    }
  }

  function populateFilterOptions() {
    const semMap = new Map();
    const periodMap = new Map();

    for (const r of state.allRecords) {
      if (!semMap.has(r.semestreNum)) {
        semMap.set(r.semestreNum, { num: r.semestreNum, label: r.semestreLabel, periodo: r.periodo });
      }
      if (!periodMap.has(r.periodo)) {
        periodMap.set(r.periodo, { periodo: r.periodo, num: r.semestreNum, label: r.semestreLabel });
      }
    }

    const semesters = [...semMap.values()].sort((a, b) => a.num - b.num);
    const periods = [...periodMap.values()].sort((a, b) => a.num - b.num);

    el.filterSemester.innerHTML =
      '<option value="ALL">Todos los semestres</option>' +
      semesters
        .map((s) => `<option value="${escapeHtml(s.num)}">${escapeHtml(s.label)} (${escapeHtml(s.periodo)})</option>`)
        .join('');

    el.filterPeriod.innerHTML =
      '<option value="ALL">Todos los periodos</option>' +
      periods
        .map((p) => `<option value="${escapeHtml(p.periodo)}">${escapeHtml(p.periodo)} — ${escapeHtml(p.label)}</option>`)
        .join('');

    el.filterStatus.value = 'ALL';
    el.filterSearch.value = '';
  }

  function renderStudentProfile() {
    const { student, allRecords } = state;
    const globalKpis = computeKpis(allRecords);

    const initials = student.nombreCompleto
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');

    el.studentAvatar.textContent = initials || 'IT';
    el.studentAvatar.classList.remove('hidden');
    if (el.studentPhoto) {
      const requestedCedula = String(student.cedula);
      el.studentPhoto.dataset.expectedCedula = requestedCedula;
      el.studentPhoto.classList.add('hidden');
      el.studentPhoto.removeAttribute('src');
      el.studentPhoto.onload = () => {
        if (el.studentPhoto.dataset.expectedCedula !== requestedCedula) return;
        el.studentPhoto.classList.remove('hidden');
        el.studentAvatar.classList.add('hidden');
      };
      el.studentPhoto.onerror = () => {
        el.studentPhoto.classList.add('hidden');
        el.studentAvatar.classList.remove('hidden');
      };
      el.studentPhoto.alt = `Fotografía de ${student.nombreCompleto}`;
      fetchPrivatePhoto(requestedCedula).then((dataUrl) => {
        if (!dataUrl || el.studentPhoto.dataset.expectedCedula !== requestedCedula) return;
        el.studentPhoto.src = dataUrl;
      });
    }
    el.studentName.textContent = student.nombreCompleto;
    el.studentCedula.textContent = formatCedula(student.cedula);
    el.studentSemester.textContent = student.semestreActualLabel;
    el.studentPeriod.textContent = student.periodoActual;

    const badgeColors =
      globalKpis.estadoAcademico === 'En Seguimiento'
        ? 'bg-amber-400/20 text-amber-200 border-amber-300/40'
        : 'bg-emerald-400/20 text-emerald-200 border-emerald-300/30';

    const dotColor =
      globalKpis.estadoAcademico === 'En Seguimiento' ? 'bg-amber-400' : 'bg-emerald-400';

    el.studentStatusBadge.className = `inline-flex items-center gap-1.5 mt-1 px-3 py-1 rounded-full text-xs font-bold border ${badgeColors}`;
    el.studentStatusBadge.innerHTML = `<span class="w-2 h-2 rounded-full ${dotColor}"></span><span>Activo · ${escapeHtml(globalKpis.estadoAcademico)}</span>`;
  }

  /**
   * B: Tarjeta de Avance del Pensum Académico (24 asignaturas) y materias pendientes
   */
  function renderPensumProgress() {
    if (!el.pensumCard) return;
    const totalPensum = Math.max(24, state.allRecords.length);
    const aprobadas = state.allRecords.filter((r) => r.estado === 'APROBÓ').length;
    const reprobadas = state.allRecords.filter((r) => r.estado === 'REPROBÓ');
    const pendingPast = state.allRecords.filter(
      (r) => r.estado === 'NO CURSÓ' && r.semestreNum <= 5
    );
    const pendingSixth = state.allRecords.filter(
      (r) => r.estado === 'NO CURSÓ' && r.semestreNum === 6
    );
    const hasSixthInDb = state.allRecords.some((r) => r.semestreNum === 6);
    const defaultSixthSubjects = [
      'APOCALÍPSIS Y DANIEL',
      'MATRIMONIO Y FAMILIA',
      'TEOLOGÍA II (CRISTOLOGÍA Y NEUMATOLOGÍA)',
      'TEOLOGÍA III (ANTROPOLOGÍA Y HAMARTIOLOGÍA, ECLESIOLOGÍA)',
    ];
    const sixthToDisplay = hasSixthInDb
      ? pendingSixth.map((r) => r.materia)
      : defaultSixthSubjects;

    const pct = Math.min(100, Math.round((aprobadas / totalPensum) * 100));

    el.pensumPctBadge.textContent = `${pct}% completado`;
    el.pensumProgressBar.style.width = `${pct}%`;
    el.pensumSummaryText.textContent =
      `${aprobadas} de ${totalPensum} asignaturas aprobadas · ` +
      `${reprobadas.length} por repetir · ${pendingPast.length + sixthToDisplay.length} pendiente(s) por cursar`;

    const blocks = [];
    if (reprobadas.length > 0) {
      blocks.push(`
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-bold text-[#BE123C] mr-1">Por repetir / habilitar (${reprobadas.length}):</span>
          ${reprobadas
            .map(
              (r) =>
                `<span class="px-2 py-0.5 rounded-full bg-[#FFE4E6] text-[#BE123C] font-semibold">${escapeHtml(r.materia)} (${r.semestreNum}° · ${r.calificacion !== null ? r.calificacion.toFixed(2) : '—'})</span>`
            )
            .join('')}
        </div>
      `);
    }
    if (pendingPast.length > 0) {
      blocks.push(`
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-bold text-[#B45309] mr-1">Pendientes de semestres 1°–5° (${pendingPast.length}):</span>
          ${pendingPast
            .map(
              (r) =>
                `<span class="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] font-semibold">${escapeHtml(r.materia)} (${r.semestreNum}°)</span>`
            )
            .join('')}
        </div>
      `);
    }
    if (sixthToDisplay.length > 0) {
      blocks.push(`
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-bold text-itvec-navy mr-1">A cursar en 6° Semestre 2027-1 (${sixthToDisplay.length}):</span>
          ${sixthToDisplay
            .map(
              (materia) =>
                `<span class="px-2 py-0.5 rounded-full bg-indigo-50 text-itvec-navy border border-indigo-200 font-semibold">${escapeHtml(materia)}</span>`
            )
            .join('')}
        </div>
      `);
    }
    if (reprobadas.length === 0 && pendingPast.length === 0) {
      blocks.unshift(
        '<div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#D1FAE5] text-[#047857] font-semibold">✓ Al día en todas las asignaturas de los semestres cursados.</div>'
      );
    }

    el.pensumPendingDetails.innerHTML = blocks.join('');
  }

  function applyFiltersAndRender() {
    const { semester, period, status, search } = state.filters;
    const query = search.trim().toLowerCase();

    state.filteredRecords = state.allRecords.filter((r) => {
      if (semester !== 'ALL' && String(r.semestreNum) !== semester) return false;
      if (period !== 'ALL' && r.periodo !== period) return false;
      if (status !== 'ALL' && r.estado !== status) return false;
      if (query && !r.materia.toLowerCase().includes(query)) return false;
      return true;
    });

    renderKpis();
    renderEvolutionChart();
    renderSubjectsChart();
    renderStudentRankingChart();
    renderStudentHabitsAndProjection();
    renderTable();
    updatePdfButtonLabel();
    updatePrintMetadata();
  }

  function resolvePdfSemesterNumber() {
    if (state.filters.semester !== 'ALL') {
      return Number(state.filters.semester);
    }
    if (state.filters.period !== 'ALL') {
      const match = state.allRecords.find((r) => r.periodo === state.filters.period);
      if (match) return match.semestreNum;
    }
    const withGrades = state.allRecords.filter((r) => typeof r.calificacion === 'number');
    if (withGrades.length > 0) {
      return Math.max(...withGrades.map((r) => r.semestreNum));
    }
    return null;
  }

  function updatePdfButtonLabel() {
    const semNum = resolvePdfSemesterNumber();
    if (el.btnDownloadPdfLabel) {
      el.btnDownloadPdfLabel.textContent = semNum
        ? `Descargar PDF (${semNum}° Sem)`
        : 'Descargar Informe PDF';
    }
    if (el.btnDownloadPdfLabelSm) {
      el.btnDownloadPdfLabelSm.textContent = semNum ? `PDF ${semNum}°` : 'PDF';
    }
  }

  function renderKpis() {
    const kpis = computeKpis(state.filteredRecords);
    const isFiltered =
      state.filters.semester !== 'ALL' ||
      state.filters.period !== 'ALL' ||
      state.filters.status !== 'ALL' ||
      state.filters.search.trim() !== '';

    el.kpiGradeLabel.textContent = isFiltered ? 'Promedio Filtrado' : 'Promedio Acumulado';
    el.kpiGradeValue.textContent = kpis.avgGrade !== null ? kpis.avgGrade.toFixed(2) : '—';
    el.kpiGradeSub.textContent =
      kpis.avgGrade !== null
        ? `Escala 0.00 a 5.00 · ${kpis.cursadas} materia(s) evaluada(s)`
        : 'Sin calificaciones evaluables';

    // E4: Meta rápida en KPI Promedio
    if (el.kpiGradeGoal) {
      if (kpis.avgGrade === null) {
        el.kpiGradeGoal.textContent = '';
      } else if (kpis.avgGrade >= 4.6) {
        el.kpiGradeGoal.textContent = '★ Nivel Superior alcanzado (mantén >= 4.60)';
        el.kpiGradeGoal.className = 'text-[11px] font-bold text-[#047857] mt-1.5';
      } else {
        const targets = [
          { min: 4.6, name: 'Superior' },
          { min: 4.0, name: 'Alto' },
          { min: 3.5, name: 'Básico' },
          { min: 3.0, name: 'Aprobado (Bajo)' },
        ];
        const next = targets.reverse().find((t) => kpis.avgGrade < t.min);
        if (next) {
          const gap = Math.max(0.01, next.min - kpis.avgGrade);
          el.kpiGradeGoal.textContent = `Meta: a solo ${gap.toFixed(2)} pts de nivel ${next.name}`;
          el.kpiGradeGoal.className = 'text-[11px] font-semibold text-itvec-indigo mt-1.5';
        }
      }
    }

    const attText = kpis.avgAttendance !== null ? `${kpis.avgAttendance.toFixed(1)}%` : '—';
    el.kpiAttendanceValue.textContent = attText;
    el.kpiAttendanceBar.style.width =
      kpis.avgAttendance !== null ? `${Math.min(100, kpis.avgAttendance)}%` : '0%';

    el.kpiSubjectsValue.textContent = `${kpis.aprobadas} / ${kpis.cursadas}`;
    const passRate = kpis.cursadas > 0 ? Math.round((kpis.aprobadas / kpis.cursadas) * 100) : 0;
    const extras = [];
    if (kpis.reprobadas > 0) extras.push(`${kpis.reprobadas} reprobada(s)`);
    if (kpis.noCursadas > 0) extras.push(`${kpis.noCursadas} no cursada(s)`);
    el.kpiSubjectsSub.textContent =
      extras.length > 0 ? `${passRate}% aprobación · ${extras.join(', ')}` : `${passRate}% de aprobación`;

    el.kpiRankingValue.textContent = kpis.ranking !== null ? `#${kpis.ranking}` : 'N/A';
    el.kpiRankingSub.textContent = kpis.rankingContext;

    if (el.studentPerformanceBox) {
      renderBannerPerformanceBox(
        el.studentPerformanceBox,
        kpis.avgGrade,
        isFiltered ? 'Desempeño Filtrado' : 'Desempeño General'
      );
    }
    if (el.studentRankingBox) {
      renderStudentRankingBox(kpis);
    }
  }

  function renderEvolutionChart() {
    if (typeof global.Chart === 'undefined') return;

    const bySem = new Map();
    for (const r of state.allRecords) {
      if (!bySem.has(r.semestreNum)) {
        bySem.set(r.semestreNum, {
          num: r.semestreNum,
          label: `${r.semestreNum}° (${r.periodo})`,
          grades: [],
          attendances: [],
        });
      }
      const bucket = bySem.get(r.semestreNum);
      if (!(r.curso === 'NO' && r.calificacion === null) && typeof r.calificacion === 'number') {
        bucket.grades.push(r.calificacion);
      }
      if (typeof r.asistencia === 'number') {
        bucket.attendances.push(r.asistencia);
      }
    }

    const ordered = [...bySem.values()].sort((a, b) => a.num - b.num);
    const labels = ordered.map((s) => s.label);
    const avgGrades = ordered.map((s) =>
      s.grades.length ? Number((s.grades.reduce((a, b) => a + b, 0) / s.grades.length).toFixed(2)) : null
    );
    const avgAtt = ordered.map((s) =>
      s.attendances.length
        ? Number((s.attendances.reduce((a, b) => a + b, 0) / s.attendances.length).toFixed(1))
        : null
    );

    const selectedSem = state.filters.semester !== 'ALL' ? Number(state.filters.semester) : null;
    const latestWithGrade = ordered.reduce((acc, s, i) => (s.grades.length > 0 ? i : acc), -1);
    const barColors = ordered.map((s, idx) => {
      if (selectedSem !== null) {
        return selectedSem === s.num ? '#2563EB' : 'rgba(139, 92, 246, 0.30)';
      }
      return idx === latestWithGrade ? '#2563EB' : '#8B5CF6';
    });

    if (state.charts.evolution) {
      state.charts.evolution.destroy();
    }

    state.charts.evolution = new global.Chart(el.chartEvolutionCanvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            type: 'bar',
            label: 'Promedio (0.0 - 5.0)',
            data: avgGrades,
            backgroundColor: barColors,
            borderRadius: 8,
            maxBarThickness: 40,
            yAxisID: 'yGrade',
          },
          {
            type: 'line',
            label: 'Asistencia (%)',
            data: avgAtt,
            borderColor: '#0D9488',
            backgroundColor: 'rgba(13, 148, 136, 0.16)',
            pointBackgroundColor: '#0D9488',
            pointBorderColor: '#ffffff',
            pointBorderWidth: 2,
            pointRadius: 5,
            tension: 0.3,
            fill: false,
            yAxisID: 'yAttendance',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } },
          },
          tooltip: {
            callbacks: {
              label(ctx) {
                if (ctx.parsed.y === null) return `${ctx.dataset.label}: N/A`;
                return ctx.dataset.yAxisID === 'yAttendance'
                  ? `Asistencia: ${ctx.parsed.y}%`
                  : `Promedio: ${ctx.parsed.y.toFixed(2)}`;
              },
            },
          },
        },
        scales: {
          yGrade: {
            type: 'linear',
            position: 'left',
            min: 0,
            max: 5,
            ticks: { stepSize: 1 },
            title: { display: true, text: 'Nota', font: { size: 11 } },
            grid: { color: '#f1f5f9' },
          },
          yAttendance: {
            type: 'linear',
            position: 'right',
            min: 0,
            max: 100,
            ticks: { callback: (v) => `${v}%` },
            title: { display: true, text: 'Asistencia', font: { size: 11 } },
            grid: { drawOnChartArea: false },
          },
          x: {
            grid: { display: false },
            ticks: { font: { size: 11 } },
          },
        },
      },
    });

    // Análisis automático del Gráfico 1 Estudiantil (Evolución Semestral)
    if (el.chartEvolutionAnalysis) {
      const gradedSems = ordered
        .map((s, idx) => ({ num: s.num, label: s.label, avg: avgGrades[idx], att: avgAtt[idx] }))
        .filter((s) => typeof s.avg === 'number');

      if (gradedSems.length === 0) {
        el.chartEvolutionAnalysis.innerHTML =
          '<strong class="text-itvec-navy">Análisis evolutivo:</strong> Aún no existen semestres con calificaciones consolidadas para analizar tu tendencia.';
      } else if (gradedSems.length === 1) {
        const only = gradedSems[0];
        const attTxt =
          typeof only.att === 'number' ? ` con una asistencia del <strong>${only.att.toFixed(1)}%</strong>` : '';
        el.chartEvolutionAnalysis.innerHTML =
          `<strong class="text-itvec-navy">Análisis evolutivo:</strong> Registra 1 semestre evaluado (<strong>${escapeHtml(only.label)}</strong>) con promedio de <strong>${only.avg.toFixed(2)}</strong> (${classifyGrade(only.avg).label})${attTxt}. A medida que avances en nuevos semestres aquí verás tu curva de crecimiento.`;
      } else {
        const latest = gradedSems[gradedSems.length - 1];
        const priors = gradedSems.slice(0, -1);
        const priorAvg = priors.reduce((s, p) => s + p.avg, 0) / priors.length;
        const delta = latest.avg - priorAvg;
        const bestSem = [...gradedSems].sort((a, b) => b.avg - a.avg)[0];
        const attVals = gradedSems.filter((s) => typeof s.att === 'number');
        const meanAtt = attVals.length
          ? attVals.reduce((s, x) => s + x.att, 0) / attVals.length
          : null;

        let trendSentence;
        if (delta >= 0.1) {
          trendSentence = `logró una mejora de <strong>+${delta.toFixed(2)} pts</strong> frente al promedio de sus ${priors.length} semestre(s) previos (${priorAvg.toFixed(2)}), mostrando una tendencia ascendente`;
        } else if (delta <= -0.1) {
          trendSentence = `estuvo <strong>${delta.toFixed(2)} pts</strong> por debajo de su promedio histórico previo (${priorAvg.toFixed(2)}), abriendo una oportunidad para retomar sus mejores hábitos de estudio`;
        } else {
          trendSentence = `mantiene un rendimiento muy estable frente a sus semestres anteriores (${priorAvg.toFixed(2)})`;
        }

        const attSentence =
          meanAtt !== null
            ? ` Su asistencia histórica promedia <strong>${meanAtt.toFixed(1)}%</strong>${meanAtt >= 85 ? ' (constancia sólida).' : ' (fortalecer la asistencia potenciará aún más tus notas).'}`
            : '';

        el.chartEvolutionAnalysis.innerHTML =
          `<strong class="text-itvec-navy">Análisis evolutivo:</strong> En <strong>${escapeHtml(latest.label)}</strong> obtuvo <strong>${latest.avg.toFixed(2)}</strong> (${classifyGrade(latest.avg).label}) y ${trendSentence}. ` +
          `Su mejor periodo histórico fue <strong>${escapeHtml(bestSem.label)}</strong> (${bestSem.avg.toFixed(2)}).${attSentence}`;
      }
    }
  }

  function renderSubjectsChart() {
    if (typeof global.Chart === 'undefined') return;

    let source = state.filteredRecords.filter((r) => typeof r.calificacion === 'number');
    let subtitle = `Mostrando ${source.length} asignatura(s) del filtro actual`;

    if (
      state.filters.semester === 'ALL' &&
      state.filters.period === 'ALL' &&
      !state.filters.search.trim() &&
      source.length > 8
    ) {
      const latestSem = Math.max(...source.map((r) => r.semestreNum));
      const latestRecs = source.filter((r) => r.semestreNum === latestSem);
      source = latestRecs;
      subtitle = `Último semestre cursado (${latestRecs[0]?.semestreLabel || ''}) — filtra un semestre para comparar otros`;
    }

    el.chartSubjectsSubtitle.textContent = subtitle;

    const labels = source.map((r) =>
      r.materia.length > 26 ? `${r.materia.slice(0, 25)}…` : r.materia
    );
    const fullNames = source.map((r) => `${r.materia} (${r.semestreLabel})`);
    const dataValues = source.map((r) => r.calificacion);
    const colors = source.map((r) => {
      if (r.calificacion >= 4.6) return '#047857';
      if (r.calificacion >= 4.0) return '#0369A1';
      if (r.calificacion >= 3.5) return '#B45309';
      if (r.calificacion >= 3.0) return '#C2410C';
      return '#BE123C';
    });

    if (state.charts.subjects) {
      state.charts.subjects.destroy();
    }

    state.charts.subjects = new global.Chart(el.chartSubjectsCanvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Calificación',
            data: dataValues,
            backgroundColor: colors,
            borderRadius: 6,
            maxBarThickness: 26,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title(items) {
                const idx = items[0]?.dataIndex ?? 0;
                return fullNames[idx] || '';
              },
              label(ctx) {
                return `Calificación: ${Number(ctx.parsed.x).toFixed(2)} / 5.00`;
              },
            },
          },
        },
        scales: {
          x: {
            min: 0,
            max: 5,
            ticks: { stepSize: 1 },
            grid: { color: '#f1f5f9' },
          },
          y: {
            grid: { display: false },
            ticks: { font: { size: 11 } },
          },
        },
      },
    });

    // Análisis automático del Gráfico 2 Estudiantil (Rendimiento por Asignatura)
    if (el.chartSubjectsAnalysis) {
      if (source.length === 0) {
        el.chartSubjectsAnalysis.innerHTML =
          '<strong class="text-[#0F766E]">Interpretación:</strong> No hay asignaturas con calificación numérica dentro del filtro seleccionado.';
      } else {
        const sortedS = [...source].sort((a, b) => b.calificacion - a.calificacion);
        const best = sortedS[0];
        const worst = sortedS[sortedS.length - 1];
        const supCount = source.filter((r) => r.calificacion >= 4.6).length;
        const failCount = source.filter((r) => r.calificacion < 3.0).length;
        const avgShown = source.reduce((s, r) => s + r.calificacion, 0) / source.length;

        const supTxt = supCount > 0 ? ` Alcanzó desempeño <strong>Superior</strong> en <strong>${supCount}</strong> materia(s).` : '';
        const tailTxt =
          failCount > 0
            ? ` Requiere atención prioritaria en <strong>${failCount} asignatura(s) no aprobada(s)</strong>, iniciando por <strong>${escapeHtml(worst.materia)}</strong> (${worst.calificacion.toFixed(2)}).`
            : source.length > 1
              ? ` Aprobó el 100% de las materias mostradas; la principal oportunidad de mejora se concentra en <strong>${escapeHtml(worst.materia)}</strong> (${worst.calificacion.toFixed(2)}).`
              : ` Asignatura aprobada en nivel <strong>${classifyGrade(best.calificacion).label}</strong>.`;

        el.chartSubjectsAnalysis.innerHTML =
          `<strong class="text-[#0F766E]">Interpretación:</strong> De <strong>${source.length} asignatura(s)</strong> (promedio <strong>${avgShown.toFixed(2)}</strong>), sobresale <strong>${escapeHtml(best.materia)}</strong> con <strong>${best.calificacion.toFixed(2)}</strong> (${classifyGrade(best.calificacion).label}).${supTxt}${tailTxt}`;
      }
    }
  }

  // E2: Curva de Evolución en el Ranking Semestre a Semestre (1° a 5°)
  function renderStudentRankingChart() {
    if (typeof global.Chart === 'undefined' || !el.chartStudentRanking) return;
    if (state.charts.studentRanking) {
      state.charts.studentRanking.destroy();
      state.charts.studentRanking = null;
    }

    const bySem = new Map();
    for (const r of state.allRecords) {
      if (r.semestreNum > 5) continue;
      if (typeof r.rankingSemestre === 'number' || typeof r.rankingAsistencia === 'number') {
        if (!bySem.has(r.semestreNum)) {
          bySem.set(r.semestreNum, {
            num: r.semestreNum,
            label: `${r.semestreNum}° (${r.periodo})`,
            rankGrade: typeof r.rankingSemestre === 'number' ? r.rankingSemestre : null,
            rankAtt: typeof r.rankingAsistencia === 'number' ? r.rankingAsistencia : null,
          });
        }
      }
    }

    const ordered = [...bySem.values()].sort((a, b) => a.num - b.num);
    if (ordered.length === 0) {
      if (el.chartRankingAnalysis) {
        el.chartRankingAnalysis.innerHTML =
          '<strong class="text-itvec-navy">Evolución de ranking:</strong> Aún no hay posiciones comparativas registradas en tu historial.';
      }
      return;
    }

    const labels = ordered.map((s) => s.label);
    const gradeRanks = ordered.map((s) => s.rankGrade);
    const attRanks = ordered.map((s) => s.rankAtt);
    const maxRank = Math.max(
      10,
      ...gradeRanks.filter((v) => v !== null),
      ...attRanks.filter((v) => v !== null)
    );

    state.charts.studentRanking = new global.Chart(el.chartStudentRanking, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Puesto Calificación',
            data: gradeRanks,
            borderColor: '#2563EB',
            backgroundColor: '#2563EB',
            borderWidth: 2.5,
            pointRadius: 5,
            tension: 0.25,
          },
          {
            label: 'Puesto Asistencia',
            data: attRanks,
            borderColor: '#0D9488',
            backgroundColor: '#0D9488',
            borderDash: [4, 4],
            borderWidth: 2.2,
            pointRadius: 4.5,
            tension: 0.25,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label(ctx) {
                return ctx.parsed.y !== null ? `${ctx.dataset.label}: Puesto #${ctx.parsed.y}` : `${ctx.dataset.label}: N/A`;
              },
            },
          },
        },
        scales: {
          y: {
            reverse: true,
            min: 1,
            max: maxRank + 1,
            ticks: { stepSize: 2, callback: (v) => `#${v}` },
            title: { display: true, text: 'Puesto (#1 mejor)', font: { size: 10 } },
            grid: { color: '#f1f5f9' },
          },
          x: { grid: { display: false }, ticks: { font: { size: 11 } } },
        },
      },
    });

    if (el.chartRankingAnalysis) {
      const validG = ordered.filter((s) => s.rankGrade !== null);
      if (validG.length === 1) {
        el.chartRankingAnalysis.innerHTML =
          `<strong class="text-itvec-navy">Posición histórica:</strong> En <strong>${escapeHtml(validG[0].label)}</strong> ocupaste el puesto <strong>#${validG[0].rankGrade}</strong> en calificación` +
          (validG[0].rankAtt !== null ? ` y <strong>#${validG[0].rankAtt}</strong> en asistencia.` : '.');
      } else if (validG.length >= 2) {
        const first = validG[0];
        const last = validG[validG.length - 1];
        const best = [...validG].sort((a, b) => a.rankGrade - b.rankGrade)[0];
        const climbed = first.rankGrade - last.rankGrade;
        const moveTxt =
          climbed > 0
            ? `escalaste <strong>+${climbed} puesto(s)</strong> (del #${first.rankGrade} al #${last.rankGrade})`
            : climbed < 0
              ? `pasaste del puesto #${first.rankGrade} al #${last.rankGrade} (con oportunidad de recuperar posiciones en 6° Sem)`
              : `te mantuviste firme en el puesto <strong>#${last.rankGrade}</strong>`;
        el.chartRankingAnalysis.innerHTML =
          `<strong class="text-itvec-navy">Trayectoria en el grupo:</strong> Entre ${escapeHtml(first.label)} y ${escapeHtml(last.label)}, ${moveTxt}. Tu mejor posición histórica en calificación ha sido <strong>#${best.rankGrade}</strong> (${escapeHtml(best.label)}).`;
      }
    }
  }

  // E3 + E4: Relación Asistencia vs. Calificación + Simulador de Proyección hacia Graduación
  function renderStudentHabitsAndProjection() {
    const graded = state.allRecords.filter((r) => typeof r.calificacion === 'number');

    // E3: Asistencia vs. Calificación
    if (el.studentAttCorrBox) {
      const withBoth = graded.filter((r) => typeof r.asistencia === 'number');
      if (withBoth.length === 0) {
        el.studentAttCorrBox.innerHTML =
          '<p class="font-bold text-[#0F766E]">Relación Asistencia vs. Calificación</p><p>Sin registros suficientes de asistencia y nota para analizar.</p>';
      } else {
        const highAtt = withBoth.filter((r) => r.asistencia >= 88);
        const lowAtt = withBoth.filter((r) => r.asistencia < 88);
        const avgHigh = highAtt.length
          ? highAtt.reduce((s, r) => s + r.calificacion, 0) / highAtt.length
          : null;
        const avgLow = lowAtt.length
          ? lowAtt.reduce((s, r) => s + r.calificacion, 0) / lowAtt.length
          : null;

        if (avgHigh !== null && avgLow !== null) {
          const diff = avgHigh - avgLow;
          el.studentAttCorrBox.innerHTML = `
            <p class="font-bold text-[#0F766E]">Relación Asistencia vs. Calificación</p>
            <div class="grid grid-cols-2 gap-2.5 pt-1">
              <div class="rounded-lg bg-white border border-teal-200 p-2.5 text-center">
                <span class="block text-[10px] font-bold uppercase text-slate-500">Asistencia >= 88%</span>
                <span class="text-lg font-extrabold text-[#047857]">${avgHigh.toFixed(2)}</span>
                <span class="block text-[10px] text-slate-500">${highAtt.length} materia(s)</span>
              </div>
              <div class="rounded-lg bg-white border border-amber-200 p-2.5 text-center">
                <span class="block text-[10px] font-bold uppercase text-slate-500">Asistencia < 88%</span>
                <span class="text-lg font-extrabold text-[#B45309]">${avgLow.toFixed(2)}</span>
                <span class="block text-[10px] text-slate-500">${lowAtt.length} materia(s)</span>
              </div>
            </div>
            <p class="leading-relaxed">${
              diff >= 0.15
                ? `Tus datos confirman que cuando asistes >= 88% tu nota promedio sube <strong>+${diff.toFixed(2)} puntos</strong>. ¡La puntualidad multiplica tu rendimiento!`
                : 'Mantienes un desempeño consistente incluso en periodos con mayor inasistencia; sostener asistencia >= 88% te ayudará a consolidar excelencia.'
            }</p>`;
        } else if (avgHigh !== null) {
          el.studentAttCorrBox.innerHTML = `
            <p class="font-bold text-[#0F766E]">Relación Asistencia vs. Calificación</p>
            <p class="leading-relaxed">¡Constancia ejemplar! En las <strong>${highAtt.length} materia(s)</strong> con registro mantuviste asistencia <strong>>= 88%</strong>, logrando un promedio consolidado de <strong>${avgHigh.toFixed(2)}</strong> (${classifyGrade(avgHigh).label}).</p>`;
        } else {
          el.studentAttCorrBox.innerHTML = `
            <p class="font-bold text-[#0F766E]">Relación Asistencia vs. Calificación</p>
            <p class="leading-relaxed">En tus <strong>${lowAtt.length} materia(s)</strong> con asistencia menor al 88%, tu promedio es <strong>${avgLow.toFixed(2)}</strong>. Elevar tu asistencia por encima del 88% en el próximo semestre será clave para impulsar tus notas.</p>`;
        }
      }
    }

    // E4: Proyección hacia 6° Semestre y Graduación
    if (el.studentGradeSimBox) {
      if (graded.length === 0) {
        el.studentGradeSimBox.innerHTML =
          '<p class="font-bold text-itvec-navy">Proyección hacia Graduación (6° Semestre)</p><p>Aún no hay calificaciones para proyectar tu promedio final.</p>';
        return;
      }
      const sumCurr = graded.reduce((s, r) => s + r.calificacion, 0);
      const currAvg = sumCurr / graded.length;
      const nRemaining = 4; // 4 asignaturas de 6° Semestre 2027-1
      const totalFinal = graded.length + nRemaining;

      const calcNeeded = (targetAvg) => (targetAvg * totalFinal - sumCurr) / nRemaining;
      const needSuperior = calcNeeded(4.6);
      const needAlto = calcNeeded(4.0);

      let lines = [];
      if (needSuperior <= 5.0) {
        const req = Math.max(3.0, needSuperior);
        lines.push(
          currAvg >= 4.6
            ? `• Para <strong>graduarte en nivel Superior (>= 4.60)</strong> necesitas promediar al menos <strong>${req.toFixed(2)}</strong> en tus 4 materias de 6° Semestre.`
            : `• ¡Puedes alcanzar <strong>nivel Superior al graduarte</strong>! Solo necesitas promediar <strong>${req.toFixed(2)}</strong> en 6° Semestre.`
        );
      } else if (needAlto <= 5.0) {
        const req = Math.max(3.0, needAlto);
        lines.push(
          currAvg >= 4.0
            ? `• Para <strong>mantener nivel Alto (>= 4.00)</strong> al graduarte necesitas promediar al menos <strong>${req.toFixed(2)}</strong> en 6° Semestre.`
            : `• Puedes subir a <strong>nivel Alto (>= 4.00)</strong> al graduarte promediando <strong>${req.toFixed(2)}</strong> en tus 4 materias de 6° Semestre.`
        );
      } else {
        const maxPossible = (sumCurr + 5.0 * nRemaining) / totalFinal;
        lines.push(
          `• Con un 6° Semestre sobresaliente (5.00) puedes impulsar tu promedio acumulado hasta <strong>${maxPossible.toFixed(2)}</strong> (${classifyGrade(maxPossible).label}).`
        );
      }

      el.studentGradeSimBox.innerHTML = `
        <p class="font-bold text-itvec-navy">Simulador de Meta y Proyección (6° Semestre)</p>
        <p>Promedio acumulado actual: <strong>${currAvg.toFixed(2)} (${classifyGrade(currAvg).label})</strong> en ${graded.length} asignatura(s) evaluada(s).</p>
        <div class="space-y-1 pt-0.5">${lines.map((l) => `<p>${l}</p>`).join('')}</div>`;
    }
  }

  function destroyCharts() {
    if (state.charts.evolution) {
      state.charts.evolution.destroy();
      state.charts.evolution = null;
    }
    if (state.charts.subjects) {
      state.charts.subjects.destroy();
      state.charts.subjects = null;
    }
    if (state.charts.studentRanking) {
      state.charts.studentRanking.destroy();
      state.charts.studentRanking = null;
    }
    if (state.charts.teacherDimensions) {
      state.charts.teacherDimensions.destroy();
      state.charts.teacherDimensions = null;
    }
    if (state.charts.teacherQuestions) {
      state.charts.teacherQuestions.destroy();
      state.charts.teacherQuestions = null;
    }
    if (state.charts.teacherRadar) {
      state.charts.teacherRadar.destroy();
      state.charts.teacherRadar = null;
    }
    if (state.charts.adminCohortTrend) {
      state.charts.adminCohortTrend.destroy();
      state.charts.adminCohortTrend = null;
    }
  }

  function getSortedRecords(records) {
    const { key, dir } = state.sort;
    const factor = dir === 'asc' ? 1 : -1;

    return [...records].sort((a, b) => {
      const va = a[key];
      const vb = b[key];

      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;

      if (typeof va === 'number' && typeof vb === 'number') {
        if (va !== vb) return (va - vb) * factor;
      } else {
        const cmp = String(va).localeCompare(String(vb), 'es', { numeric: true });
        if (cmp !== 0) return cmp * factor;
      }
      return a.semestreNum - b.semestreNum || a.materia.localeCompare(b.materia, 'es');
    });
  }

  function updateSortIndicators() {
    document.querySelectorAll('th.sortable').forEach((th) => {
      const key = th.dataset.sortKey;
      const indicator = th.querySelector('.sort-indicator');
      if (key === state.sort.key) {
        th.dataset.sortDir = state.sort.dir;
        indicator.textContent = state.sort.dir === 'asc' ? '▲' : '▼';
      } else {
        delete th.dataset.sortDir;
        indicator.textContent = '⇅';
      }
    });
  }

  function renderTable() {
    const sorted = getSortedRecords(state.filteredRecords);
    el.tableCountInfo.textContent = `Mostrando ${sorted.length} de ${state.allRecords.length} asignatura(s)`;

    if (sorted.length === 0) {
      el.gradesTbody.innerHTML = '';
      el.gradesTfoot.innerHTML = '';
      el.tableEmptyState.classList.remove('hidden');
      return;
    }

    el.tableEmptyState.classList.add('hidden');

    el.gradesTbody.innerHTML = sorted
      .map((r) => {
        const gradeStr = r.calificacion !== null ? r.calificacion.toFixed(2) : '—';
        const attStr = r.asistencia !== null ? `${r.asistencia.toFixed(0)}%` : '—';
        const gradeColor =
          r.calificacion === null
            ? 'text-slate-400'
            : r.calificacion >= 4.6
              ? 'text-[#047857] font-bold'
              : r.calificacion >= 4.0
                ? 'text-[#0369A1] font-bold'
                : r.calificacion >= 3.5
                  ? 'text-[#B45309] font-semibold'
                  : r.calificacion >= 3.0
                    ? 'text-[#C2410C] font-semibold'
                    : 'text-[#BE123C] font-bold';

        const habBadge =
          r.habilito === 'Sí'
            ? '<span class="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-itvec-indigo border border-indigo-200">Habilitó</span>'
            : '';

        // E1: Comparativo contra promedio anónimo de la cohorte en esa materia
        const grpKey = `${r.semestreNum}||${String(r.materia).toUpperCase().trim()}`;
        const grpInfo = state.cohortAveragesMap?.get(grpKey);
        const grpAvgStr =
          grpInfo && typeof grpInfo.promedioGrupo === 'number'
            ? grpInfo.promedioGrupo.toFixed(2)
            : '—';
        let vsGrpHtml = '<span class="text-xs text-slate-400">—</span>';
        if (r.calificacion !== null && grpInfo && typeof grpInfo.promedioGrupo === 'number') {
          const diff = r.calificacion - grpInfo.promedioGrupo;
          const sign = diff > 0 ? '+' : '';
          const cls =
            diff >= 0.1
              ? 'bg-[#D1FAE5] text-[#047857]'
              : diff <= -0.1
                ? 'bg-[#FFE4E6] text-[#BE123C]'
                : 'bg-slate-100 text-slate-600';
          vsGrpHtml = `<span class="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${cls}">${sign}${diff.toFixed(2)}</span>`;
        }

        return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          <td class="px-4 py-3 whitespace-nowrap font-medium text-slate-800">${escapeHtml(r.semestreLabel)}</td>
          <td class="px-4 py-3 whitespace-nowrap text-slate-600">${escapeHtml(r.periodo)}</td>
          <td class="px-4 py-3 font-medium text-slate-900">${escapeHtml(r.materia)}${habBadge}</td>
          <td class="px-4 py-3 text-center whitespace-nowrap">
            <span class="inline-block px-2 py-0.5 rounded-md text-xs font-semibold ${
              r.curso === 'SI' ? 'bg-slate-100 text-slate-700' : 'bg-slate-100 text-slate-400'
            }">${r.curso === 'SI' ? 'SÍ' : 'NO'}</span>
          </td>
          <td class="px-4 py-3 text-center whitespace-nowrap ${gradeColor}">${gradeStr}</td>
          <td class="px-4 py-3 text-center whitespace-nowrap text-xs font-semibold text-slate-500">${grpAvgStr}</td>
          <td class="px-4 py-3 text-center whitespace-nowrap">${vsGrpHtml}</td>
          <td class="px-4 py-3 text-center whitespace-nowrap">${renderPerformanceBadge(r.calificacion)}</td>
          <td class="px-4 py-3 text-center whitespace-nowrap text-slate-700">${attStr}</td>
          <td class="px-4 py-3 text-center whitespace-nowrap">${renderStatusBadge(r.estado)}</td>
        </tr>
      `;
      })
      .join('');

    const kpis = computeKpis(sorted);
    const subtotalGrade = kpis.avgGrade !== null ? kpis.avgGrade.toFixed(2) : '—';
    const subtotalAtt = kpis.avgAttendance !== null ? `${kpis.avgAttendance.toFixed(1)}%` : '—';

    el.gradesTfoot.innerHTML = `
      <tr>
        <td colspan="3" class="px-4 py-3.5 text-slate-700">
          Resumen del filtro (${sorted.length} registro${sorted.length === 1 ? '' : 's'})
        </td>
        <td class="px-4 py-3.5 text-center text-slate-700">${kpis.cursadas} cursada(s)</td>
        <td class="px-4 py-3.5 text-center text-itvec-navy">${subtotalGrade}</td>
        <td colspan="2" class="px-4 py-3.5 text-center text-[11px] font-medium text-slate-500">Ref. cohorte anónima</td>
        <td class="px-4 py-3.5 text-center">${renderPerformanceBadge(kpis.avgGrade)}</td>
        <td class="px-4 py-3.5 text-center text-[#0D9488]">${subtotalAtt}</td>
        <td class="px-4 py-3.5 text-center text-xs text-slate-600">${kpis.aprobadas} aprob. / ${kpis.reprobadas} reprob.</td>
      </tr>
    `;
  }

  function renderBannerPerformanceBox(container, score, caption = 'Nivel de Desempeño') {
    if (!container) return;
    if (score === null || score === undefined || !Number.isFinite(score)) {
      container.className =
        'flex flex-col justify-center rounded-2xl px-4 py-2.5 border-2 border-slate-200 bg-white/95 text-slate-700 shadow-lg ring-2 ring-white/30 min-w-[205px]';
      container.innerHTML = `
        <span class="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500">${escapeHtml(caption)}</span>
        <div class="flex items-center justify-between gap-2 mt-0.5">
          <span class="text-base font-black text-slate-600">Sin calificar</span>
          <span class="px-2 py-0.5 rounded-lg text-xs font-extrabold bg-slate-200 text-slate-700">—</span>
        </div>`;
      return;
    }

    let palette;
    if (score >= 4.6) {
      palette = {
        label: 'Superior',
        box: 'bg-[#D1FAE5] border-[#10B981] text-[#065F46]',
        dot: 'bg-[#059669]',
        pill: 'bg-[#047857] text-white',
      };
    } else if (score >= 4.0) {
      palette = {
        label: 'Alto',
        box: 'bg-[#E0F2FE] border-[#0284C7] text-[#075985]',
        dot: 'bg-[#0284C7]',
        pill: 'bg-[#0369A1] text-white',
      };
    } else if (score >= 3.5) {
      palette = {
        label: 'Básico',
        box: 'bg-[#FEF3C7] border-[#F59E0B] text-[#92400E]',
        dot: 'bg-[#D97706]',
        pill: 'bg-[#B45309] text-white',
      };
    } else if (score >= 3.0) {
      palette = {
        label: 'Bajo',
        box: 'bg-[#FFEDD5] border-[#F97316] text-[#9A3412]',
        dot: 'bg-[#EA580C]',
        pill: 'bg-[#C2410C] text-white',
      };
    } else {
      palette = {
        label: 'No Aprobado',
        box: 'bg-[#FFE4E6] border-[#F43F5E] text-[#9F1239]',
        dot: 'bg-[#E11D48]',
        pill: 'bg-[#BE123C] text-white',
      };
    }

    container.className = `flex flex-col justify-center rounded-2xl px-4 py-2.5 border-2 shadow-lg ring-2 ring-white/40 min-w-[215px] transition-all ${palette.box}`;
    container.innerHTML = `
      <span class="block text-[10px] font-extrabold uppercase tracking-wider opacity-80">${escapeHtml(caption)}</span>
      <div class="flex items-center justify-between gap-3 mt-0.5">
        <span class="inline-flex items-center gap-1.5 text-base sm:text-lg font-black tracking-tight">
          <span class="w-2.5 h-2.5 rounded-full ${palette.dot}"></span>
          <span>${palette.label}</span>
        </span>
        <span class="px-2.5 py-0.5 rounded-lg text-xs sm:text-sm font-extrabold shadow-sm ${palette.pill}">
          ${score.toFixed(2)} / 5.00
        </span>
      </div>`;
  }

  function renderBannerRankingBox(container, { caption, rank, total, unitLabel, subline }) {
    if (!container) return;
    if (rank === null || rank === undefined || !Number.isFinite(Number(rank))) {
      container.className =
        'flex flex-col justify-center rounded-2xl px-4 py-2.5 border-2 border-white/30 bg-white/15 text-white shadow-lg min-w-[175px]';
      container.innerHTML = `
        <span class="block text-[10px] font-extrabold uppercase tracking-wider text-indigo-100">${escapeHtml(caption)}</span>
        <div class="mt-0.5 text-sm font-bold text-white/90">Sin ranking</div>`;
      return;
    }

    const rNum = Number(rank);
    const isTop3 = rNum >= 1 && rNum <= 3;
    const boxCls = isTop3
      ? 'bg-gradient-to-br from-[#FEF3C7] via-[#FDE68A] to-[#FCD34D] border-[#D97706] text-[#78350F] ring-amber-200/75'
      : 'bg-gradient-to-br from-amber-50 via-white to-amber-50/95 border-amber-400 text-[#1E3A8A] ring-white/45';
    const iconColor = isTop3 ? 'text-[#B45309]' : 'text-[#D97706]';
    const captionColor = isTop3 ? 'text-[#92400E]' : 'text-[#B45309]';
    const subColor = isTop3 ? 'text-[#78350F]/90' : 'text-slate-600';
    const topBadge = isTop3
      ? '<span class="px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-[#B45309] text-white shadow-sm">Top 3</span>'
      : '';
    const denomHtml =
      total && Number.isFinite(Number(total))
        ? `<span class="text-xs font-extrabold opacity-80">de ${Number(total)} ${escapeHtml(unitLabel || '')}</span>`
        : '';

    container.className = `flex flex-col justify-center rounded-2xl px-4 py-2 border-2 shadow-lg ring-2 min-w-[185px] transition-all ${boxCls}`;
    container.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <span class="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider ${captionColor}">
          <svg class="w-3.5 h-3.5 shrink-0 ${iconColor}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M5 3h14v2h2a1 1 0 011 1v2a5 5 0 01-4.5 4.97A6.01 6.01 0 0113 15.92V19h4v2H7v-2h4v-3.08A6.01 6.01 0 016.5 12.97 5 5 0 012 8V6a1 1 0 011-1h2V3zm-1 4v1a3 3 0 002.1 2.86A5.99 5.99 0 016 9V7H4zm14 0v2c0 .65-.1 1.28-.28 1.86A3 3 0 0020 8V7h-2z"/>
          </svg>
          <span>${escapeHtml(caption)}</span>
        </span>
        ${topBadge}
      </div>
      <div class="flex items-baseline gap-1.5 mt-0.5">
        <span class="text-xl sm:text-2xl font-black tracking-tight leading-none">#${rNum}</span>
        ${denomHtml}
      </div>
      ${subline ? `<div class="text-[10px] font-bold mt-0.5 leading-tight ${subColor}">${escapeHtml(subline)}</div>` : ''}`;
  }

  function renderStudentRankingBox(kpis) {
    if (!el.studentRankingBox) return;
    const sr = state.studentRanking || { global: null, bySemester: {} };
    const semFilter = state.filters.semester;
    const periodFilter = state.filters.period;

    let activeSemNum = null;
    if (semFilter !== 'ALL') {
      activeSemNum = Number(semFilter);
    } else if (periodFilter !== 'ALL') {
      const match = state.allRecords.find((r) => r.periodo === periodFilter);
      if (match) activeSemNum = match.semestreNum;
    }

    const semKeys = Object.keys(sr.bySemester || {})
      .map(Number)
      .filter((n) => !Number.isNaN(n))
      .sort((a, b) => b - a);
    const latestSemNum = semKeys[0] ?? null;

    if (activeSemNum !== null) {
      const semInfo = sr.bySemester?.[activeSemNum] || null;
      const rankGrade = semInfo?.rankGrade ?? kpis?.ranking ?? null;
      const total = semInfo?.total ?? null;
      const rankAtt =
        semInfo?.rankAtt ??
        state.allRecords.find((r) => r.semestreNum === activeSemNum && typeof r.rankingAsistencia === 'number')
          ?.rankingAsistencia ??
        null;
      const parts = [];
      if (rankAtt !== null) parts.push(`Asist. #${rankAtt}`);
      if (sr.global?.rankGrade) parts.push(`General: #${sr.global.rankGrade} de ${sr.global.total}`);
      renderBannerRankingBox(el.studentRankingBox, {
        caption: `Ranking ${activeSemNum}° Sem`,
        rank: rankGrade,
        total,
        unitLabel: 'est.',
        subline: parts.join(' · '),
      });
      return;
    }

    // Vista general ("Todos los semestres"): priorizar Ranking General Acumulado + sub-referencia del último semestre
    if (sr.global && sr.global.rankGrade !== null) {
      const parts = [];
      if (latestSemNum !== null && sr.bySemester[latestSemNum]?.rankGrade) {
        const lInfo = sr.bySemester[latestSemNum];
        parts.push(`${latestSemNum}° Sem: #${lInfo.rankGrade} de ${lInfo.total}`);
      } else if (sr.global.rankAtt) {
        parts.push(`Asist. #${sr.global.rankAtt}`);
      }
      renderBannerRankingBox(el.studentRankingBox, {
        caption: 'Ranking General',
        rank: sr.global.rankGrade,
        total: sr.global.total,
        unitLabel: 'est.',
        subline: parts.join(' · '),
      });
      return;
    }

    // Respaldo con ranking del último semestre disponible en calificaciones
    const fallbackRec = [...state.allRecords]
      .filter((r) => typeof r.rankingSemestre === 'number')
      .sort((a, b) => b.semestreNum - a.semestreNum)[0];
    renderBannerRankingBox(el.studentRankingBox, {
      caption: fallbackRec ? `Ranking ${fallbackRec.semestreNum}° Sem` : 'Ranking en Curso',
      rank: fallbackRec?.rankingSemestre ?? kpis?.ranking ?? null,
      total: fallbackRec ? sr.bySemester?.[fallbackRec.semestreNum]?.total ?? null : null,
      unitLabel: 'est.',
      subline: fallbackRec?.rankingAsistencia ? `Asist. #${fallbackRec.rankingAsistencia}` : '',
    });
  }

  function renderTeacherRankingBox(courseFilter) {
    if (!el.teacherRankingBox) return;
    const tr = state.teacherRanking || { global: null, bySemester: {} };
    let activeSemNum = null;
    if (courseFilter && courseFilter !== 'ALL') {
      const parsed = Number(String(courseFilter).split('||')[0]);
      if (!Number.isNaN(parsed) && parsed > 0) activeSemNum = parsed;
    }

    const semKeys = Object.keys(tr.bySemester || {})
      .map(Number)
      .filter((n) => !Number.isNaN(n))
      .sort((a, b) => b - a);
    const latestSemNum = semKeys[0] ?? null;

    if (activeSemNum !== null && tr.bySemester?.[activeSemNum]) {
      const sInfo = tr.bySemester[activeSemNum];
      renderBannerRankingBox(el.teacherRankingBox, {
        caption: `Ranking ${activeSemNum}° Sem`,
        rank: sInfo.rank,
        total: sInfo.total,
        unitLabel: 'prof.',
        subline: tr.global ? `Global ITVEC: #${tr.global.rank} de ${tr.global.total}` : 'Evaluación docente',
      });
      return;
    }

    if (tr.global) {
      const subline =
        latestSemNum !== null && tr.bySemester[latestSemNum]
          ? `${latestSemNum}° Sem: #${tr.bySemester[latestSemNum].rank} de ${tr.bySemester[latestSemNum].total}`
          : 'Escalafón institucional ITVEC';
      renderBannerRankingBox(el.teacherRankingBox, {
        caption: 'Ranking Docente',
        rank: tr.global.rank,
        total: tr.global.total,
        unitLabel: 'prof.',
        subline,
      });
      return;
    }

    renderBannerRankingBox(el.teacherRankingBox, {
      caption: 'Ranking Docente',
      rank: null,
      total: null,
      unitLabel: 'prof.',
      subline: '',
    });
  }

  function renderPerformanceBadge(score) {
    if (score === null || score === undefined || !Number.isFinite(score)) {
      return '<span class="text-xs text-slate-400">—</span>';
    }
    if (score >= 4.6) {
      return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#D1FAE5] text-[#047857]">Superior</span>';
    }
    if (score >= 4.0) {
      return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E0F2FE] text-[#0369A1]">Alto</span>';
    }
    if (score >= 3.5) {
      return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FEF3C7] text-[#B45309]">Básico</span>';
    }
    if (score >= 3.0) {
      return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFEDD5] text-[#C2410C]">Bajo</span>';
    }
    return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFE4E6] text-[#BE123C]">No Aprobado</span>';
  }

  function renderStatusBadge(status) {
    if (status === 'APROBÓ') {
      return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#D1FAE5] text-[#047857] border border-[#047857]/25">APROBÓ</span>';
    }
    if (status === 'REPROBÓ') {
      return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFE4E6] text-[#BE123C] border border-[#BE123C]/25">REPROBÓ</span>';
    }
    return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-[#475569] border border-[#E2E8F0]">NO CURSÓ</span>';
  }

  function getActiveScopeLabel() {
    if (state.filters.semester !== 'ALL') {
      const rec = state.allRecords.find((r) => String(r.semestreNum) === state.filters.semester);
      if (rec) return `${rec.semestreLabel} (${rec.periodo})`;
    }
    if (state.filters.period !== 'ALL') {
      const rec = state.allRecords.find((r) => r.periodo === state.filters.period);
      if (rec) return `${rec.semestreLabel} (${rec.periodo})`;
    }
    return 'Historial Académico Completo (1° a 6° Semestre)';
  }

  function updatePrintMetadata() {
    const nowStr = new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'long',
      timeStyle: 'short',
    }).format(new Date());

    if (state.isTeacher || state.adminTeacherDetailActive) {
      el.printSubtitle.textContent = `Evaluación Docente — ${state.teacher?.nombreCompleto || 'ITVEC'}`;
    } else {
      el.printSubtitle.textContent = getActiveScopeLabel();
    }
    el.printDate.textContent = `Emitido: ${nowStr}`;
    el.printFooterDate.textContent = `Generado el ${nowStr}`;
  }

  function formatCedula(cedula) {
    return String(cedula).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function escapeHtml(text) {
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Neutraliza inyección de fórmulas en Excel/Sheets (OWASP CSV Injection)
   * anteponiendo apóstrofo cuando una celda inicia por =, +, -, @, TAB o CR.
   */
  function sanitizeCsvCell(value) {
    let str = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(str.trimStart())) {
      str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
  }

  function showLoginError(message) {
    el.loginError.textContent = message;
    el.loginError.classList.remove('hidden');
  }

  function hideLoginError() {
    el.loginError.classList.add('hidden');
  }

  function showPwdError(message) {
    el.pwdChangeError.textContent = message;
    el.pwdChangeError.classList.remove('hidden');
  }

  function hidePwdError() {
    el.pwdChangeError.classList.add('hidden');
  }

  function showToast(message, type = 'info') {
    const colors = {
      success: 'bg-emerald-700 text-white',
      error: 'bg-red-700 text-white',
      info: 'bg-itvec-navy text-white',
    };
    const toast = document.createElement('div');
    toast.className = `fade-in px-4 py-2.5 rounded-xl shadow-lg text-xs sm:text-sm font-medium ${colors[type] || colors.info}`;
    toast.textContent = message;
    el.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  init();
})(window);
