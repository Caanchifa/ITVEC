/**
 * Generador Oficial de Informe Académico Estudiantil — Instituto Teológico VEC (ITVEC)
 *
 * Cumple integralmente los 12 requerimientos de ESPECIFICACIONES PARA CREAR INFORME ESTUDIANTIL:
 *  1. Título oficial institucional + logo ITVEC
 *  2. Marco de foto/avatar, nombre completo unificado y número de identificación (cédula)
 *  3. Escala de desempeño resaltada por colores:
 *       - Superior    : 4.60 a 5.00 (por encima de 4.6)
 *       - Alto        : 4.00 a 4.59
 *       - Básico      : 3.50 a 3.99
 *       - Bajo        : 3.00 a 3.49
 *       - No Aprobado : 0.00 a 2.99
 *  4. Cuadro 1 + gráfico + interpretación: Materias, calificación, desempeño y % asistencia
 *  5. Cuadro 2 + gráfico + interpretación: Promedio general de calificación y asistencia
 *  6. Cuadro 3 + gráfico + interpretación: Posición por calificación y posición por asistencia
 *  7. Cuadro 4 + gráfico + interpretación: Promedio general de inasistencia
 *  8. Cuadro 5 + gráfico + interpretación: Comparativo de semestres anteriores vs. último semestre
 *  9. Evaluación enfocada en el último semestre cursado (6° semestre cuando tenga notas, o 5° actual)
 * 10. Palabra bíblica de ánimo personalizada al final
 * 11. Mínimo 2 páginas estructuradas por estudiante
 * 12. Formato Carta listo para imprimir individualmente por persona
 */
(function (global) {
  'use strict';

  const ITVEC = (global.ITVEC = global.ITVEC || {});

  // Paleta Oficial de Marca y Visualización (Paleta de colores para Dashboard.txt)
  const NAVY = [30, 58, 138];          // #1E3A8A Azul Marino Profundo (Primario)
  const NAVY_SOFT = [37, 72, 162];     // Encabezados de tabla
  const INDIGO = [79, 70, 229];        // #4F46E5 Índigo Vibrante (Secundario / Acento)
  const INDIGO_BG = [238, 242, 255];   // Fondo suave índigo
  const SLATE_DARK = [15, 23, 42];     // #0F172A Texto Principal
  const SLATE_MUTED = [71, 85, 105];   // #475569 Texto Secundario
  const BORDER = [226, 232, 240];      // #E2E8F0 Bordes y Divisores
  const LIGHT_BG = [248, 250, 252];    // #F8FAFC Fondo Principal

  // Series para gráficos (Sección 3 de la Paleta)
  const SERIES_CURRENT = [37, 99, 235];   // #2563EB Azul Real (Calificaciones / Semestre Actual)
  const SERIES_ATTEND = [13, 148, 136];   // #0D9488 Verde Azulado / Teal (Asistencia)
  const SERIES_ABSENCE = [244, 63, 94];   // #F43F5E Coral Intenso (Inasistencia / Alertas)
  const SERIES_HISTORY = [139, 92, 246];  // #8B5CF6 Violeta Suave (Semestres Anteriores)

  const COHORT_SIZE_BY_SEMESTER = {
    1: 23,
    2: 19,
    3: 17,
    4: 14,
    5: 15,
    6: 15,
  };
  const COHORT_SIZE_DEFAULT = 15;

  /**
   * Clasificación oficial de desempeño (Sección 2 de Paleta + Punto 3 Especificaciones)
   */
  function classifyGrade(score) {
    if (score === null || score === undefined || !Number.isFinite(score)) {
      return {
        label: 'Sin Nota',
        text: SLATE_MUTED,
        fill: [241, 245, 249],
        bar: [148, 163, 184],
      };
    }
    if (score >= 4.6) {
      return {
        label: 'Superior',
        text: [4, 120, 87],       // #047857 Esmeralda
        fill: [209, 250, 229],    // #D1FAE5 Menta claro
        bar: [4, 120, 87],
      };
    }
    if (score >= 4.0) {
      return {
        label: 'Alto',
        text: [3, 105, 161],      // #0369A1 Azul Cielo Profundo
        fill: [224, 242, 254],    // #E0F2FE Celeste suave
        bar: [3, 105, 161],
      };
    }
    if (score >= 3.5) {
      return {
        label: 'Básico',
        text: [180, 83, 9],       // #B45309 Ámbar Tostado
        fill: [254, 243, 199],    // #FEF3C7 Crema cálido
        bar: [180, 83, 9],
      };
    }
    if (score >= 3.0) {
      return {
        label: 'Bajo',
        text: [194, 65, 12],      // #C2410C Naranja Terracota
        fill: [255, 237, 213],    // #FFEDD5 Durazno suave
        bar: [194, 65, 12],
      };
    }
    return {
      label: 'No Aprobado',
      text: [190, 18, 60],        // #BE123C Carmesí
      fill: [255, 228, 230],      // #FFE4E6 Rosa pálido
      bar: [190, 18, 60],
    };
  }

  /**
   * Carga bajo demanda únicamente la fotografía privada del usuario actual
   * desde la RPC protegida de Supabase (nunca expuesta públicamente).
   */
  async function loadStudentPhotoDataUrl(cedula) {
    if (!cedula) return null;
    try {
      const ds = global.ITVEC?.dataService;
      if (ds && typeof ds.fetchPrivatePhoto === 'function') {
        const mediaUrl = await ds.fetchPrivatePhoto(cedula);
        if (!mediaUrl) return null;
        if (mediaUrl.startsWith('data:')) return mediaUrl;
        const resp = await fetch(mediaUrl);
        if (!resp.ok) return null;
        const blob = await resp.blob();
        return await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        });
      }
      return null;
    } catch {
      return null;
    }
  }

  function formatCedula(cedula) {
    return String(cedula).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function mean(values) {
    if (!values || values.length === 0) return null;
    return values.reduce((a, b) => a + b, 0) / values.length;
  }

  function getInitials(name) {
    return (
      String(name || '')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('') || 'IT'
    );
  }

  /**
   * Selecciona el semestre principal del informe:
   * - Si el usuario filtró un semestre específico que tiene registros evaluados, usa ese.
   * - De lo contrario, toma el último semestre con calificaciones (6° semestre en cuanto tenga notas, o 5° actual).
   */
  function resolveTargetSemester(allRecords, filteredRecords, selectedSemester) {
    const base = allRecords && allRecords.length > 0 ? allRecords : filteredRecords;
    const withGrades = base.filter((r) => typeof r.calificacion === 'number');

    if (selectedSemester) {
      const semRecs = base.filter((r) => r.semestreNum === selectedSemester);
      if (semRecs.length > 0) {
        return {
          semNum: selectedSemester,
          semLabel: semRecs[0].semestreLabel,
          periodo: semRecs[0].periodo,
          records: semRecs,
        };
      }
    }

    if (withGrades.length > 0) {
      const latestNum = Math.max(...withGrades.map((r) => r.semestreNum));
      const semRecs = base.filter((r) => r.semestreNum === latestNum);
      return {
        semNum: latestNum,
        semLabel: semRecs[0].semestreLabel,
        periodo: semRecs[0].periodo,
        records: semRecs,
      };
    }

    const fallbackNum = base[0]?.semestreNum || 5;
    const fallbackRecs = base.filter((r) => r.semestreNum === fallbackNum);
    return {
      semNum: fallbackNum,
      semLabel: fallbackRecs[0]?.semestreLabel || 'Semestre Actual',
      periodo: fallbackRecs[0]?.periodo || '—',
      records: fallbackRecs,
    };
  }

  /**
   * Agrupa todos los semestres cursados por el estudiante para el Cuadro Comparativo (Puntos 8 y 9).
   */
  function buildSemesterHistory(allRecords, targetSemNum) {
    const map = new Map();
    for (const r of allRecords) {
      if (r.semestreNum > targetSemNum) continue;
      if (typeof r.calificacion !== 'number') continue;
      if (!map.has(r.semestreNum)) {
        map.set(r.semestreNum, {
          semNum: r.semestreNum,
          semLabel: r.semestreLabel,
          periodo: r.periodo,
          grades: [],
          aprobadas: 0,
          reprobadas: 0,
        });
      }
      const b = map.get(r.semestreNum);
      b.grades.push(r.calificacion);
      if (r.calificacion >= 3.0) b.aprobadas += 1;
      else b.reprobadas += 1;
    }

    return [...map.values()]
      .sort((a, b) => a.semNum - b.semNum)
      .map((s) => ({
        ...s,
        avg: mean(s.grades),
        count: s.grades.length,
        tier: classifyGrade(mean(s.grades)),
      }));
  }

  function pickBiblicalWord(avgGrade) {
    if (avgGrade !== null && avgGrade >= 4.6) {
      return {
        verse:
          '«Y todo lo que hagáis, hacedlo de corazón, como para el Señor y no para los hombres; sabiendo que del Señor recibiréis la recompensa de la herencia, porque a Cristo el Señor servís.»',
        ref: 'Colosenses 3:23-24 (RVR1960)',
        note: 'Tu excelencia académica y dedicación honran a Dios. Sigue adelante impactando vidas con sabiduría y constancia.',
      };
    }
    if (avgGrade !== null && avgGrade >= 4.0) {
      return {
        verse:
          '«Estando persuadido de esto, que el que comenzó en vosotros la buena obra, la perfeccionará hasta el día de Jesucristo.»',
        ref: 'Filipenses 1:6 (RVR1960)',
        note: 'Has demostrado un alto compromiso en tu formación teológica. Persevera con gozo porque lo mejor aún está por venir.',
      };
    }
    if (avgGrade !== null && avgGrade >= 3.5) {
      return {
        verse:
          '«Mas la senda de los justos es como la luz de la aurora, que va en aumento hasta que el día es perfecto.»',
        ref: 'Proverbios 4:18 (RVR1960)',
        note: 'Vas avanzando con paso firme. Con un poco más de disciplina diaria alcanzarás niveles aún mayores de excelencia.',
      };
    }
    if (avgGrade !== null && avgGrade >= 3.0) {
      return {
        verse:
          '«No nos cansemos, pues, de hacer bien; porque a su tiempo segaremos, si no desmayamos.»',
        ref: 'Gálatas 6:9 (RVR1960)',
        note: 'Has superado este reto; te animamos a fortalecer tus hábitos de estudio y aprovechar cada clase para crecer aún más.',
      };
    }
    return {
      verse:
        '«Mira que te mando que te esfuerces y seas valiente; no temas ni desmayes, porque Jehová tu Dios estará contigo en dondequiera que vayas.»',
      ref: 'Josué 1:9 (RVR1960)',
      note: 'Cada dificultad es una oportunidad para levantarse más fuerte. El equipo de ITVEC te acompaña para retomar con ánimo y victoria.',
    };
  }

  function drawSectionHeader(doc, marginX, y, width, title, compact = false) {
    const h = compact ? 6.0 : 6.8;
    doc.setFillColor(...NAVY);
    doc.roundedRect(marginX, y, width, h, 1.2, 1.2, 'F');
    doc.setFillColor(...INDIGO);
    doc.rect(marginX, y, 2.4, h, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(compact ? 7.9 : 8.3);
    doc.setTextColor(255, 255, 255);
    doc.text(title, marginX + 4.6, y + (compact ? 4.1 : 4.6));
    return y + (compact ? 7.2 : 8.5);
  }

  function drawInterpretationBox(doc, marginX, y, width, text, compact = false) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(compact ? 7.4 : 7.8);
    const wrapped = doc.splitTextToSize(`Interpretación: ${text}`, width - 8);
    const lineH = compact ? 3.15 : 3.5;
    const boxH = compact
      ? Math.max(8.0, wrapped.length * lineH + 3.2)
      : Math.max(9.5, wrapped.length * lineH + 4);

    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.2);
    doc.roundedRect(marginX, y, width, boxH, 1.5, 1.5, 'FD');

    doc.setFillColor(...INDIGO);
    doc.rect(marginX, y, 1.6, boxH, 'F');

    doc.setTextColor(...SLATE_DARK);
    doc.text(wrapped, marginX + 4.2, y + (compact ? 3.8 : 4.3));
    return y + boxH + (compact ? 1.6 : 2.3);
  }

  /**
   * Bloque oficial de firmas institucionales (Director ITVEC + Coordinación Académica ITVEC)
   */
  function drawSignaturesBlock(doc, marginX, y, contentW, pageHeight, sigsOverride) {
    const blockH = 19.5;
    let startY = y + 3.2;
    if (startY + blockH > pageHeight - 13.5) {
      doc.addPage();
      startY = 26;
    }

    const sigs = sigsOverride || {};
    const items = [
      sigs.director || { name: 'Camilo A. Chinchilla F.', title: 'DIRECTOR ITVEC' },
      sigs.coord || { name: 'Camila Yepes H.', title: 'COORDINACIÓN ACADÉMICA ITVEC' },
    ];

    const lineW = 68;
    const centers = [marginX + contentW * 0.25, marginX + contentW * 0.75];
    const lineY = startY + 10.6;

    items.forEach((sig, idx) => {
      const cx = centers[idx];

      if (sig.dataUrl && sig.width && sig.height) {
        const ratio = sig.width / sig.height;
        const maxW = 54;
        const maxH = 8.8;
        let drawW = maxW;
        let drawH = drawW / ratio;
        if (drawH > maxH) {
          drawH = maxH;
          drawW = drawH * ratio;
        }
        doc.addImage(
          sig.dataUrl,
          'PNG',
          cx - drawW / 2,
          lineY - drawH - 1.1,
          drawW,
          drawH,
          `itvec_sig_${idx}`,
          'FAST'
        );
      }

      // Línea vectorial institucional
      doc.setDrawColor(...NAVY);
      doc.setLineWidth(0.35);
      doc.line(cx - lineW / 2, lineY, cx + lineW / 2, lineY);

      // Nombre y cargo
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.1);
      doc.setTextColor(...SLATE_DARK);
      doc.text(sig.name, cx, lineY + 4.0, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.0);
      doc.setTextColor(...NAVY);
      doc.text(sig.title, cx, lineY + 7.5, { align: 'center' });
    });

    return startY + blockH;
  }

  /**
   * Gráfico 1: Barras horizontales de calificación por materia (coloreadas por escala oficial)
   */
  function drawSubjectsBarChart(doc, marginX, y, width, records) {
    const items = records.filter((r) => typeof r.calificacion === 'number');
    const rowH = 6.2;
    const chartH = Math.max(18, items.length * rowH + 10);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, y, width, chartH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.3);
    doc.setTextColor(...SLATE_MUTED);
    doc.text('GRÁFICO: CALIFICACIÓN POR ASIGNATURA (ESCALA 0.00 A 5.00)', marginX + 4, y + 4.5);

    if (items.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8);
      doc.text('Sin calificaciones numéricas registradas en este periodo.', marginX + 4, y + 12);
      return y + chartH + 2;
    }

    const labelW = 66;
    const rightMetaW = 29;
    const barStartX = marginX + labelW + 4;
    const barMaxW = width - labelW - rightMetaW - 8;
    const topY = y + 7.5;

    // Líneas guía 3.0 y 4.6
    const x30 = barStartX + (3.0 / 5.0) * barMaxW;
    const x46 = barStartX + (4.6 / 5.0) * barMaxW;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(x30, topY - 1, x30, topY + items.length * rowH - 1);
    doc.setDrawColor(167, 243, 208);
    doc.line(x46, topY - 1, x46, topY + items.length * rowH - 1);

    items.forEach((r, idx) => {
      const cy = topY + idx * rowH;
      const tier = classifyGrade(r.calificacion);
      const shortName = r.materia.length > 36 ? `${r.materia.slice(0, 35)}…` : r.materia;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(...SLATE_DARK);
      doc.text(shortName, marginX + 4, cy + 3.4);

      // Fondo barra
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(barStartX, cy + 0.6, barMaxW, 3.8, 1, 1, 'F');

      // Barra de nota
      const fillW = Math.max(1.5, (r.calificacion / 5.0) * barMaxW);
      doc.setFillColor(...tier.bar);
      doc.roundedRect(barStartX, cy + 0.6, fillW, 3.8, 1, 1, 'F');

      // Valor numérico + asistencia
      const attTxt = typeof r.asistencia === 'number' ? ` · ${r.asistencia.toFixed(0)}%` : '';
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(...tier.text);
      doc.text(`${r.calificacion.toFixed(2)}${attTxt}`, barStartX + barMaxW + 2.5, cy + 3.4);
    });

    return y + chartH + 2;
  }

  /**
   * Gráfico 2: Barras de progreso comparativas (Promedio Calificación vs. % Asistencia)
   */
  function drawGeneralAveragesChart(doc, marginX, y, width, avgGrade, avgAtt) {
    const chartH = 22;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, y, width, chartH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.3);
    doc.setTextColor(...SLATE_MUTED);
    doc.text('GRÁFICO: CONSOLIDADO DE PROMEDIO GENERAL Y ASISTENCIA', marginX + 4, y + 4.5);

    const barX = marginX + 44;
    const barW = width - 74;

    // Barra 1: Promedio calificación (Serie 1 Azul Real o color de nivel)
    const gradeTier = classifyGrade(avgGrade);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...SLATE_DARK);
    doc.text('Calificación (0-5)', marginX + 4, y + 11.2);
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(barX, y + 8, barW, 4.4, 1.2, 1.2, 'F');
    if (avgGrade !== null) {
      doc.setFillColor(...SERIES_CURRENT);
      doc.roundedRect(barX, y + 8, Math.max(2, (avgGrade / 5.0) * barW), 4.4, 1.2, 1.2, 'F');
    }
    doc.setTextColor(...gradeTier.text);
    doc.text(avgGrade !== null ? `${avgGrade.toFixed(2)} / 5.00` : 'N/A', barX + barW + 3, y + 11.2);

    // Barra 2: Asistencia (Serie 2 Verde Azulado Teal #0D9488)
    doc.setTextColor(...SLATE_DARK);
    doc.text('Asistencia (0-100%)', marginX + 4, y + 18.2);
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(barX, y + 15, barW, 4.4, 1.2, 1.2, 'F');
    if (avgAtt !== null) {
      doc.setFillColor(...SERIES_ATTEND);
      doc.roundedRect(barX, y + 15, Math.max(2, (avgAtt / 100) * barW), 4.4, 1.2, 1.2, 'F');
    }
    doc.setTextColor(...SERIES_ATTEND);
    doc.text(avgAtt !== null ? `${avgAtt.toFixed(1)}%` : 'Sin registro', barX + barW + 3, y + 18.2);

    return y + chartH + 2;
  }

  /**
   * Gráfico 3: Posición por Calificación vs. Posición por Asistencia dentro del grupo
   */
  function drawRankingChart(doc, marginX, y, width, rankGrade, rankAtt, cohortSize) {
    const chartH = 17.2;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, y, width, chartH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.0);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(
      `GRÁFICO: UBICACIÓN EN EL CURSO (COHORTE DE ${cohortSize} ESTUDIANTES — MÁS LARGO = MÁS CERCA AL PUESTO #1)`,
      marginX + 4,
      y + 3.8
    );

    const barX = marginX + 44;
    const barW = width - 74;

    const toPct = (rank) => {
      if (!rank || rank < 1) return 0;
      const clamped = Math.min(cohortSize, rank);
      return Math.max(0.12, (cohortSize - clamped + 1) / cohortSize);
    };

    // Ranking calificación (Serie 1 Azul Real #2563EB)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...SLATE_DARK);
    doc.text('Posición Calificación', marginX + 4, y + 9.0);
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(barX, y + 6.2, barW, 3.6, 1.0, 1.0, 'F');
    if (rankGrade !== null) {
      doc.setFillColor(...SERIES_CURRENT);
      doc.roundedRect(barX, y + 6.2, toPct(rankGrade) * barW, 3.6, 1.0, 1.0, 'F');
    }
    doc.setTextColor(...NAVY);
    doc.text(rankGrade !== null ? `Puesto #${rankGrade} de ${cohortSize}` : 'No aplica', barX + barW + 3, y + 9.0);

    // Ranking asistencia (Serie 2 Verde Azulado Teal #0D9488)
    doc.setTextColor(...SLATE_DARK);
    doc.text('Posición Asistencia', marginX + 4, y + 14.5);
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(barX, y + 11.7, barW, 3.6, 1.0, 1.0, 'F');
    if (rankAtt !== null) {
      doc.setFillColor(...SERIES_ATTEND);
      doc.roundedRect(barX, y + 11.7, toPct(rankAtt) * barW, 3.6, 1.0, 1.0, 'F');
    }
    doc.setTextColor(...SERIES_ATTEND);
    doc.text(rankAtt !== null ? `Puesto #${rankAtt} de ${cohortSize}` : 'No aplica', barX + barW + 3, y + 14.5);

    return y + chartH + 1.5;
  }

  /**
   * Gráfico 4: Barra proporcional 100% Asistencia vs. Inasistencia
   */
  function drawAbsenceChart(doc, marginX, y, width, avgAtt) {
    const chartH = 14.2;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, y, width, chartH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.0);
    doc.setTextColor(...SLATE_MUTED);
    doc.text('GRÁFICO: PROPORCIÓN DE ASISTENCIA VS. INASISTENCIA GENERAL', marginX + 4, y + 3.7);

    const barX = marginX + 4;
    const barW = width - 8;
    const barY = y + 5.5;
    const barH = 4.6;

    if (avgAtt === null) {
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(barX, barY, barW, barH, 1.2, 1.2, 'F');
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.3);
      doc.setTextColor(...SLATE_MUTED);
      doc.text('Sin registro de asistencia / inasistencia en este semestre.', barX + 3, barY + 3.3);
      return y + chartH + 1.5;
    }

    const attPct = Math.min(100, Math.max(0, avgAtt));
    const absPct = Math.max(0, 100 - attPct);
    const attW = (attPct / 100) * barW;
    const absW = barW - attW;

    if (attW > 0) {
      doc.setFillColor(...SERIES_ATTEND);
      doc.roundedRect(barX, barY, attW, barH, 1.1, 1.1, 'F');
    }
    if (absW > 0.5) {
      doc.setFillColor(...SERIES_ABSENCE);
      doc.rect(barX + attW, barY, absW, barH, 'F');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.0);
    if (attW > 26) {
      doc.setTextColor(255, 255, 255);
      doc.text(`Asistencia: ${attPct.toFixed(1)}%`, barX + 3, barY + 3.3);
    }
    if (absW > 28) {
      doc.setTextColor(255, 255, 255);
      doc.text(`Inasistencia: ${absPct.toFixed(1)}%`, barX + attW + 2.5, barY + 3.3);
    }

    // Leyenda compacta inferior
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.7);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(
      `Verde azulado: Asistencia efectiva (${attPct.toFixed(1)}%)   |   Coral: Inasistencia general (${absPct.toFixed(1)}%)`,
      barX,
      y + 12.8
    );

    return y + chartH + 1.5;
  }

  /**
   * Gráfico 5: Evolución comparativa de semestres anteriores vs. último semestre
   */
  function drawComparativeHistoryChart(doc, marginX, y, width, history, targetSemNum) {
    const chartH = 22.8;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, y, width, chartH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.0);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(
      'GRÁFICO: EVOLUCIÓN DEL PROMEDIO FINAL (AZUL REAL = SEMESTRE EVALUADO · VIOLETA = ANTERIORES)',
      marginX + 4,
      y + 3.8
    );

    if (!history || history.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.8);
      doc.text('Sin historial de semestres previos registrado.', marginX + 4, y + 13);
      return y + chartH + 1.5;
    }

    const plotLeft = marginX + 12;
    const plotRight = marginX + width - 6;
    const plotTop = y + 6.8;
    const plotBottom = y + 17.8;
    const plotH = plotBottom - plotTop;
    const plotW = plotRight - plotLeft;

    // Líneas guía 0, 3.0, 5.0
    [0, 3, 5].forEach((val) => {
      const ly = plotBottom - (val / 5) * plotH;
      doc.setDrawColor(val === 3 ? 252 : 226, val === 3 ? 165 : 232, val === 3 ? 165 : 240);
      doc.setLineWidth(0.2);
      doc.line(plotLeft, ly, plotRight, ly);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.3);
      doc.setTextColor(...SLATE_MUTED);
      doc.text(val.toFixed(1), marginX + 4, ly + 1);
    });

    const slotW = plotW / history.length;
    const barW = Math.min(20, slotW * 0.55);

    history.forEach((item, idx) => {
      const cx = plotLeft + idx * slotW + slotW / 2;
      const bx = cx - barW / 2;
      const bh = Math.max(1.5, ((item.avg || 0) / 5.0) * plotH);
      const by = plotBottom - bh;
      const isTarget = item.semNum === targetSemNum;

      doc.setFillColor(...(isTarget ? SERIES_CURRENT : SERIES_HISTORY));
      doc.roundedRect(bx, by, barW, bh, 1.1, 1.1, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(...(isTarget ? NAVY : [109, 40, 217]));
      doc.text((item.avg || 0).toFixed(2), cx, by - 0.9, { align: 'center' });

      doc.setFont('helvetica', isTarget ? 'bold' : 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(...SLATE_DARK);
      doc.text(`${item.semNum}° (${item.periodo})`, cx, plotBottom + 3.3, { align: 'center' });
    });

    return y + chartH + 1.5;
  }

  /**
   * Tarjeta notoria de Ranking (dorada/ámbar) dentro de la ficha de perfil del PDF
   */
  function drawPdfRankingCard(doc, x, y, w, h, { title, rank, total, unitLabel, subline }) {
    const hasRank = rank !== null && rank !== undefined && Number.isFinite(Number(rank));
    const rNum = hasRank ? Number(rank) : null;
    const isTop3 = hasRank && rNum >= 1 && rNum <= 3;

    const fill = !hasRank ? [248, 250, 252] : isTop3 ? [254, 243, 199] : [255, 251, 235];
    const border = !hasRank ? BORDER : isTop3 ? [217, 119, 6] : [245, 158, 11];
    const accent = !hasRank ? SLATE_MUTED : isTop3 ? [180, 83, 9] : [217, 119, 6];
    const numColor = !hasRank ? SLATE_MUTED : isTop3 ? [120, 53, 15] : NAVY;

    doc.setFillColor(...fill);
    doc.setDrawColor(...border);
    doc.setLineWidth(isTop3 ? 0.7 : 0.55);
    doc.roundedRect(x, y, w, h, 2.0, 2.0, 'FD');

    // Franja superior dorada de acento
    doc.setFillColor(...border);
    doc.roundedRect(x, y, w, 2.0, 1.0, 1.0, 'F');
    doc.rect(x, y + 1.0, w, 1.0, 'F');

    // Título superior + insignia TOP 3 si aplica (sin superposición)
    const upperTitle = String(title || 'RANKING').toUpperCase();
    if (isTop3) {
      const badgeW = 9.8;
      const badgeX = x + w - badgeW - 1.5;
      const badgeY = y + 2.7;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.5);
      doc.setTextColor(...accent);
      const shortTitle = upperTitle.length > 14 ? `${upperTitle.slice(0, 13)}.` : upperTitle;
      doc.text(shortTitle, x + 2.0, y + 5.1, { align: 'left' });

      doc.setFillColor(180, 83, 9);
      doc.roundedRect(badgeX, badgeY, badgeW, 3.2, 0.8, 0.8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(4.8);
      doc.setTextColor(255, 255, 255);
      doc.text('TOP 3', badgeX + badgeW / 2, badgeY + 2.35, { align: 'center' });
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.0);
      doc.setTextColor(...accent);
      doc.text(upperTitle, x + w / 2, y + 5.2, { align: 'center' });
    }

    if (!hasRank) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...SLATE_MUTED);
      doc.text('N/A', x + w / 2, y + h * 0.62, { align: 'center' });
      return;
    }

    // Número de ranking grande y notorio
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14.5);
    doc.setTextColor(...numColor);
    const rankMain = `#${rNum}`;
    const denom = total && Number.isFinite(Number(total)) ? ` / ${Number(total)}` : '';
    const mainWidth = doc.getTextWidth(rankMain);
    doc.setFontSize(7.6);
    const denomWidth = denom ? doc.getTextWidth(denom) : 0;
    const startX = x + (w - (mainWidth + denomWidth)) / 2;

    doc.setFontSize(14.5);
    doc.setTextColor(...numColor);
    doc.text(rankMain, startX, y + 12.6);

    if (denom) {
      doc.setFontSize(7.6);
      doc.setTextColor(...accent);
      doc.text(denom, startX + mainWidth, y + 12.2);
    }

    // Subtítulo contextual (unidad / asistencia / global)
    const subParts = [];
    if (unitLabel && denom) subParts.push(unitLabel);
    if (subline) subParts.push(subline);
    const subText = subParts.join(' · ');
    if (subText) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.9);
      doc.setTextColor(...(isTop3 ? [120, 53, 15] : SLATE_DARK));
      const trimmed = subText.length > 26 ? `${subText.slice(0, 25)}…` : subText;
      doc.text(trimmed, x + w / 2, y + h - 2.3, { align: 'center' });
    }
  }

  /**
   * Función principal exportada (asíncrona para cargar la foto oficial del estudiante bajo demanda)
   */
  async function generateAcademicPdf({
    student,
    records,
    allRecords,
    selectedSemester,
    cohortAveragesMap,
    studentRanking,
  }) {
    if (!global.jspdf || !global.jspdf.jsPDF) {
      throw new Error('La librería jsPDF no está disponible.');
    }

    const fotoDataUrl = student.fotoDataUrl || (await loadStudentPhotoDataUrl(student.cedula));

    const { jsPDF } = global.jspdf;
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 14;
    const contentW = pageWidth - marginX * 2;

    const fullHistoryRecords = allRecords && allRecords.length > 0 ? allRecords : records;
    const target = resolveTargetSemester(fullHistoryRecords, records, selectedSemester);
    const targetRecs = target.records;
    const history = buildSemesterHistory(fullHistoryRecords, target.semNum);

    const gradedTarget = targetRecs.filter((r) => typeof r.calificacion === 'number');
    if (gradedTarget.length === 0) {
      throw new Error(
        `No hay asignaturas cursadas con calificación en ${target.semLabel} (${target.periodo}) para generar el informe.`
      );
    }
    const semRankInfo = studentRanking?.bySemester?.[target.semNum] || null;
    const cohortSize = semRankInfo?.total || COHORT_SIZE_BY_SEMESTER[target.semNum] || COHORT_SIZE_DEFAULT;
    const avgGrade = mean(gradedTarget.map((r) => r.calificacion));
    const gradeTier = classifyGrade(avgGrade);

    const attValues = targetRecs
      .filter((r) => typeof r.asistencia === 'number')
      .map((r) => r.asistencia);
    const avgAtt = mean(attValues);
    const avgAbsence = avgAtt !== null ? Math.max(0, 100 - avgAtt) : null;

    const rankGradeRec = targetRecs.find((r) => typeof r.rankingSemestre === 'number');
    const rankGrade = rankGradeRec ? rankGradeRec.rankingSemestre : semRankInfo?.rankGrade ?? null;

    const rankAttRec = targetRecs.find((r) => typeof r.rankingAsistencia === 'number');
    const rankAtt = rankAttRec ? rankAttRec.rankingAsistencia : semRankInfo?.rankAtt ?? null;

    const now = new Date();
    const emissionDate = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long' }).format(now);
    const emissionStamp = new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(now);

    // =========================================================================
    // PÁGINA 1: ENCABEZADO + FICHA ALUMNO + ESCALA + CUADRO 1 + CUADRO 2
    // =========================================================================
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, pageWidth, 33, 'F');
    doc.setFillColor(...INDIGO);
    doc.rect(0, 33, pageWidth, 1.6, 'F');

    const logo = global.ITVEC?.logoAsset;
    if (logo && logo.dataUrl) {
      const boxW = 28;
      const boxH = 19.5;
      doc.setDrawColor(...INDIGO);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(marginX, 6.8, boxW, boxH, 2.2, 2.2, 'FD');
      const ratio = logo.width / logo.height;
      let imgW = boxW - 3.2;
      let imgH = imgW / ratio;
      if (imgH > boxH - 2.6) {
        imgH = boxH - 2.6;
        imgW = imgH * ratio;
      }
      doc.addImage(
        logo.dataUrl,
        'JPEG',
        marginX + (boxW - imgW) / 2,
        6.8 + (boxH - imgH) / 2,
        imgW,
        imgH
      );
    }

    const titleX = marginX + 33;
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('INFORME ACADÉMICO ESTUDIANTIL', titleX, 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(226, 232, 240);
    doc.text('Instituto Teológico VEC — Capacitando vidas que impacten al mundo', titleX, 20);

    doc.setFontSize(8.2);
    doc.setTextColor(199, 210, 254);
    doc.text(`Periodo evaluado: ${target.semLabel} (${target.periodo})`, titleX, 26);

    doc.setTextColor(226, 232, 240);
    doc.setFontSize(7.8);
    doc.text('Fecha de emisión:', pageWidth - marginX, 13.5, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(255, 255, 255);
    doc.text(emissionDate, pageWidth - marginX, 18.8, { align: 'right' });

    // 2. Ficha del Estudiante (Foto / Avatar + Nombre + Identificación)
    let y = 38.5;
    const cardH = 26;
    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, y, contentW, cardH, 2.2, 2.2, 'FD');

    // Marco para fotografía del estudiante
    const photoX = marginX + 3.5;
    const photoY = y + 2.8;
    const photoW = 19;
    const photoH = 20.4;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...NAVY);
    doc.setLineWidth(0.3);
    doc.roundedRect(photoX, photoY, photoW, photoH, 1.8, 1.8, 'FD');

    if (fotoDataUrl) {
      doc.addImage(fotoDataUrl, 'JPEG', photoX + 0.6, photoY + 0.6, photoW - 1.2, photoH - 1.2);
    } else {
      doc.setFillColor(...NAVY);
      doc.circle(photoX + photoW / 2, photoY + 8.5, 5.2, 'F');
      doc.setTextColor(199, 210, 254);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text(getInitials(student.nombreCompleto), photoX + photoW / 2, photoY + 9.8, {
        align: 'center',
      });
      doc.setTextColor(...SLATE_MUTED);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.5);
      doc.text('Fotografía', photoX + photoW / 2, photoY + 17.8, { align: 'center' });
    }

    const infoX = photoX + photoW + 4.5;
    const maxNameW = 72;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.0);
    doc.setTextColor(...SLATE_MUTED);
    doc.text('ESTUDIANTE', infoX, y + 6.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.8);
    doc.setTextColor(...SLATE_DARK);
    const stuNameLines = doc.splitTextToSize(student.nombreCompleto, maxNameW);
    doc.text(stuNameLines[0], infoX, y + 11.4);
    if (stuNameLines.length > 1) {
      doc.setFontSize(9.2);
      doc.text(stuNameLines[1], infoX, y + 15.4);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.0);
    doc.setTextColor(...NAVY);
    doc.text(`C.C. ${formatCedula(student.cedula)}`, infoX, y + (stuNameLines.length > 1 ? 19.6 : 16.4));

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(
      `${target.semLabel} (${target.periodo})`,
      infoX,
      y + (stuNameLines.length > 1 ? 23.2 : 21.0)
    );

    // Tarjeta destacada de Nivel de Desempeño + Tarjeta dorada de RANKING a la derecha (alineadas)
    const perfBoxX = infoX + 75.5;
    const perfBoxW = 41.5;
    doc.setFillColor(...gradeTier.fill);
    doc.setDrawColor(...gradeTier.bar);
    doc.setLineWidth(0.6);
    doc.roundedRect(perfBoxX, y + 2.8, perfBoxW, 20.4, 2.0, 2.0, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...gradeTier.text);
    doc.text('DESEMPEÑO GENERAL', perfBoxX + perfBoxW / 2, y + 7.2, { align: 'center' });
    doc.setFontSize(10.8);
    doc.text(gradeTier.label, perfBoxX + perfBoxW / 2, y + 13.6, { align: 'center' });
    doc.setFontSize(8.5);
    doc.text(
      avgGrade !== null ? `${avgGrade.toFixed(2)} / 5.00` : 'Sin nota',
      perfBoxX + perfBoxW / 2,
      y + 19.6,
      { align: 'center' }
    );

    const rankBoxX = perfBoxX + perfBoxW + 2.8;
    const rankBoxW = marginX + contentW - rankBoxX - 3.0;
    const rankSub = rankAtt !== null ? `Asist. #${rankAtt}` : studentRanking?.global?.rankGrade ? `Gral #${studentRanking.global.rankGrade}/${studentRanking.global.total}` : 'En el curso';
    drawPdfRankingCard(doc, rankBoxX, y + 2.8, rankBoxW, 20.4, {
      title: `RANKING ${target.semNum}° SEM`,
      rank: rankGrade,
      total: cohortSize,
      unitLabel: 'est.',
      subline: rankSub,
    });

    // 3. Leyenda oficial de escala de desempeño (Paleta Semántica exacta)
    y += cardH + 3.5;
    const tiers = [
      { label: 'Superior (4.6-5.0)', fill: [209, 250, 229], text: [4, 120, 87] },
      { label: 'Alto (4.0-4.5)', fill: [224, 242, 254], text: [3, 105, 161] },
      { label: 'Básico (3.5-3.9)', fill: [254, 243, 199], text: [180, 83, 9] },
      { label: 'Bajo (3.0-3.4)', fill: [255, 237, 213], text: [194, 65, 12] },
      { label: 'No Aprobado (0-2.9)', fill: [255, 228, 230], text: [190, 18, 60] },
    ];
    const pillGap = 2.2;
    const pillW = (contentW - pillGap * 4) / 5;
    tiers.forEach((t, i) => {
      const px = marginX + i * (pillW + pillGap);
      doc.setFillColor(...t.fill);
      doc.roundedRect(px, y, pillW, 6.2, 1.2, 1.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(...t.text);
      doc.text(t.label, px + pillW / 2, y + 4.2, { align: 'center' });
    });

    // 4. SECCIÓN 1 — Cuadro de Materias, Calificación, Desempeño y % Asistencia (Punto 4)
    y += 9.5;
    y = drawSectionHeader(
      doc,
      marginX,
      y,
      contentW,
      `1. ASIGNATURAS, CALIFICACIÓN Y ASISTENCIA — ${target.semLabel.toUpperCase()} (${target.periodo})`
    );

    const hasCohortMap = cohortAveragesMap && cohortAveragesMap.size > 0;
    const subjRows = targetRecs.map((r) => {
      const tier = classifyGrade(r.calificacion);
      const habSuffix = r.habilito === 'Sí' ? ' [Habilitó]' : '';
      if (hasCohortMap) {
        const gKey = `${r.semestreNum}||${String(r.materia).toUpperCase().trim()}`;
        const gInfo = cohortAveragesMap.get(gKey);
        let grpTxt = '—';
        if (gInfo && typeof gInfo.promedioGrupo === 'number') {
          if (typeof r.calificacion === 'number') {
            const d = r.calificacion - gInfo.promedioGrupo;
            grpTxt = `${gInfo.promedioGrupo.toFixed(2)} (${d >= 0 ? '+' : ''}${d.toFixed(2)})`;
          } else {
            grpTxt = gInfo.promedioGrupo.toFixed(2);
          }
        }
        return [
          `${r.materia}${habSuffix}`,
          r.calificacion !== null ? r.calificacion.toFixed(2) : '—',
          grpTxt,
          r.calificacion !== null ? tier.label : r.estado,
          typeof r.asistencia === 'number' ? `${r.asistencia.toFixed(0)}%` : '—',
        ];
      }
      return [
        `${r.materia}${habSuffix}`,
        r.calificacion !== null ? r.calificacion.toFixed(2) : '—',
        r.calificacion !== null ? tier.label : r.estado,
        typeof r.asistencia === 'number' ? `${r.asistencia.toFixed(0)}%` : '—',
      ];
    });

    const subjTierCol = hasCohortMap ? 3 : 2;
    doc.autoTable({
      startY: y,
      margin: { left: marginX, right: marginX },
      rowPageBreak: 'avoid',
      head: [
        hasCohortMap
          ? ['Asignatura', 'Nota', 'Prom. Grupo (Dif.)', 'Desempeño', 'Asist.']
          : ['Asignatura', 'Calificación', 'Nivel de Desempeño', '% Asistencia'],
      ],
      body: subjRows,
      theme: 'grid',
      headStyles: {
        fillColor: NAVY_SOFT,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: hasCohortMap ? 7.6 : 8,
        cellPadding: 2.2,
      },
      bodyStyles: {
        fontSize: hasCohortMap ? 7.5 : 7.8,
        textColor: SLATE_DARK,
        cellPadding: 2.1,
        lineColor: BORDER,
        lineWidth: 0.2,
      },
      columnStyles: hasCohortMap
        ? {
            0: { cellWidth: 'auto', fontStyle: 'bold' },
            1: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
            2: { cellWidth: 31, halign: 'center', textColor: SLATE_MUTED },
            3: { cellWidth: 27, halign: 'center', fontStyle: 'bold' },
            4: { cellWidth: 16, halign: 'center' },
          }
        : {
            0: { cellWidth: 'auto', fontStyle: 'bold' },
            1: { cellWidth: 24, halign: 'center', fontStyle: 'bold' },
            2: { cellWidth: 34, halign: 'center', fontStyle: 'bold' },
            3: { cellWidth: 26, halign: 'center' },
          },
      didParseCell(data) {
        if (data.section === 'head' && data.column.index >= 1) {
          data.cell.styles.halign = 'center';
        }
        if (data.section === 'body' && (data.column.index === 1 || data.column.index === subjTierCol)) {
          const rec = targetRecs[data.row.index];
          if (rec && typeof rec.calificacion === 'number') {
            const tier = classifyGrade(rec.calificacion);
            data.cell.styles.textColor = tier.text;
            if (data.column.index === subjTierCol) {
              data.cell.styles.fillColor = tier.fill;
            }
          }
        }
      },
    });

    y = doc.lastAutoTable.finalY + 2.5;
    y = drawSubjectsBarChart(doc, marginX, y, contentW, targetRecs);

    // Interpretación personalizada Cuadro 1
    let interp1 = 'No se registran calificaciones numéricas para interpretar en este semestre.';
    if (gradedTarget.length > 0) {
      const sortedByGrade = [...gradedTarget].sort((a, b) => b.calificacion - a.calificacion);
      const best = sortedByGrade[0];
      const worst = sortedByGrade[sortedByGrade.length - 1];
      const supCount = gradedTarget.filter((r) => r.calificacion >= 4.6).length;
      const failCount = gradedTarget.filter((r) => r.calificacion < 3.0).length;
      interp1 =
        `De ${gradedTarget.length} asignatura(s) evaluada(s), sobresale "${best.materia}" (${best.calificacion.toFixed(2)}, ${classifyGrade(best.calificacion).label}). ` +
        (supCount > 0 ? `Obtuvo desempeño Superior en ${supCount} materia(s). ` : '') +
        (failCount > 0
          ? `Se requiere plan de refuerzo en ${failCount} asignatura(s) no aprobada(s), especialmente "${worst.materia}" (${worst.calificacion.toFixed(2)}).`
          : `Aprobó la totalidad de las asignaturas del periodo; la oportunidad de mejora se concentra en "${worst.materia}" (${worst.calificacion.toFixed(2)}).`);
    }
    y = drawInterpretationBox(doc, marginX, y, contentW, interp1);

    // 5. SECCIÓN 2 — Cuadro de Promedio General de Calificación y Asistencia (Punto 5)
    if (y > 205) {
      doc.addPage();
      y = 22;
    }
    y = drawSectionHeader(doc, marginX, y, contentW, '2. PROMEDIO GENERAL DE CALIFICACIÓN Y ASISTENCIA');

    const attEval =
      avgAtt === null
        ? 'Sin registro en este semestre'
        : avgAtt >= 90
          ? 'Excelente constancia'
          : avgAtt >= 80
            ? 'Buena asistencia'
            : 'Requiere mayor regularidad';

    doc.autoTable({
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [['Indicador General', 'Valor Obtenido', 'Escala / Meta', 'Valoración']],
      body: [
        [
          'Promedio General de Calificación',
          avgGrade !== null ? avgGrade.toFixed(2) : '—',
          '0.00 a 5.00 (Mín. 3.00)',
          gradeTier.label,
        ],
        [
          'Promedio General de Asistencia',
          avgAtt !== null ? `${avgAtt.toFixed(2)}%` : '—',
          '0% a 100% (Meta >= 85%)',
          attEval,
        ],
      ],
      theme: 'grid',
      headStyles: {
        fillColor: NAVY_SOFT,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
        cellPadding: 2.2,
      },
      bodyStyles: {
        fontSize: 7.9,
        textColor: SLATE_DARK,
        cellPadding: 2.2,
        lineColor: BORDER,
        lineWidth: 0.2,
      },
      columnStyles: {
        0: { cellWidth: 'auto', fontStyle: 'bold' },
        1: { cellWidth: 30, halign: 'center', fontStyle: 'bold' },
        2: { cellWidth: 42, halign: 'center' },
        3: { cellWidth: 42, halign: 'center', fontStyle: 'bold' },
      },
      didParseCell(data) {
        if (data.section === 'head' && data.column.index >= 1) {
          data.cell.styles.halign = 'center';
        }
        if (data.section === 'body' && data.row.index === 0 && data.column.index === 3) {
          data.cell.styles.fillColor = gradeTier.fill;
          data.cell.styles.textColor = gradeTier.text;
        }
      },
    });

    y = doc.lastAutoTable.finalY + 2.5;
    y = drawGeneralAveragesChart(doc, marginX, y, contentW, avgGrade, avgAtt);

    const interp2 =
      avgGrade !== null
        ? `El promedio general del periodo fue ${avgGrade.toFixed(2)} (nivel ${gradeTier.label})` +
          (avgAtt !== null
            ? `, acompañado de una asistencia general de ${avgAtt.toFixed(1)}% (${attEval.toLowerCase()}).`
            : '. No hay registro consolidado de asistencia para este semestre.')
        : 'Aún no existen calificaciones consolidadas para calcular el promedio general.';
    drawInterpretationBox(doc, marginX, y, contentW, interp2);

    // =========================================================================
    // PÁGINA 2 (GARANTIZADA — PUNTO 11): CUADRO 3 + CUADRO 4 + CUADRO 5 + PALABRA BÍBLICA
    // =========================================================================
    doc.addPage();

    // Encabezado compacto de continuación
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, pageWidth, 13.0, 'F');
    doc.setFillColor(...INDIGO);
    doc.rect(0, 13.0, pageWidth, 1.0, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(255, 255, 255);
    doc.text('INSTITUTO TEOLÓGICO VEC — INFORME ACADÉMICO', marginX, 8.6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.0);
    doc.setTextColor(199, 210, 254);
    doc.text(`${student.nombreCompleto} · C.C. ${formatCedula(student.cedula)}`, pageWidth - marginX, 8.6, {
      align: 'right',
    });

    y = 17.0;

    // 6. SECCIÓN 3 — Posición por Calificación y Posición por Asistencia (Punto 6)
    y = drawSectionHeader(doc, marginX, y, contentW, '3. POSICIÓN POR CALIFICACIÓN Y POSICIÓN POR ASISTENCIA', true);

    const rankGradeStatus =
      rankGrade === null
        ? 'No registrado en este periodo'
        : rankGrade <= 3
          ? 'Cuadro de Honor (Top 3)'
          : rankGrade <= 7
            ? 'Mitad superior del curso'
            : 'Oportunidad de ascenso';

    const rankAttStatus =
      rankAtt === null
        ? 'No registrado en este periodo'
        : rankAtt <= 3
          ? 'Asistencia ejemplar (Top 3)'
          : rankAtt <= 7
            ? 'Compromiso constante'
            : 'Fortalecer puntualidad';

    doc.autoTable({
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [['Criterio de Clasificación', 'Posición Obtenida', 'Cohorte Evaluada', 'Ubicación Relativa']],
      body: [
        [
          'Posición por Calificación',
          rankGrade !== null ? `Puesto #${rankGrade}` : 'N/A',
          rankGrade !== null ? `${cohortSize} estudiantes` : '—',
          rankGradeStatus,
        ],
        [
          'Posición por Asistencia',
          rankAtt !== null ? `Puesto #${rankAtt}` : 'N/A',
          rankAtt !== null ? `${cohortSize} estudiantes` : '—',
          rankAttStatus,
        ],
      ],
      theme: 'grid',
      headStyles: {
        fillColor: NAVY_SOFT,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.6,
        cellPadding: 1.55,
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: SLATE_DARK,
        cellPadding: 1.5,
        lineColor: BORDER,
        lineWidth: 0.2,
      },
      columnStyles: {
        0: { cellWidth: 'auto', fontStyle: 'bold' },
        1: { cellWidth: 32, halign: 'center', fontStyle: 'bold', textColor: NAVY },
        2: { cellWidth: 34, halign: 'center' },
        3: { cellWidth: 48, halign: 'center' },
      },
      didParseCell(data) {
        if (data.section === 'head' && data.column.index >= 1) {
          data.cell.styles.halign = 'center';
        }
      },
    });

    y = doc.lastAutoTable.finalY + 1.6;
    y = drawRankingChart(doc, marginX, y, contentW, rankGrade, rankAtt, cohortSize);

    const interp3 =
      rankGrade !== null || rankAtt !== null
        ? `Dentro de la cohorte evaluada de ${cohortSize} estudiantes, ocupa el puesto #${rankGrade ?? 'N/A'} en calificación y el puesto #${rankAtt ?? 'N/A'} en asistencia. ` +
          (rankGrade !== null && rankGrade <= 5
            ? 'Destaca entre los primeros promedios del grupo, reflejando constancia y aprovechamiento.'
            : 'Mantener regularidad en trabajos y asistencia le permitirá escalar posiciones en el siguiente periodo.')
        : 'Este periodo aún no cuenta con tabla comparativa de posiciones por calificación o asistencia.';
    y = drawInterpretationBox(doc, marginX, y, contentW, interp3, true);

    // 7. SECCIÓN 4 — Promedio General de Inasistencia (Punto 7)
    y = drawSectionHeader(doc, marginX, y, contentW, '4. PROMEDIO GENERAL DE INASISTENCIA', true);

    const absenceStatus =
      avgAbsence === null
        ? 'Sin registro'
        : avgAbsence <= 5
          ? 'Óptima (inasistencia mínima)'
          : avgAbsence <= 15
            ? 'Aceptable (bajo control)'
            : 'Alerta (inasistencia elevada)';

    doc.autoTable({
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [['Asistencia Efectiva', 'Promedio General de Inasistencia', 'Evaluación de Permanencia']],
      body: [
        [
          avgAtt !== null ? `${avgAtt.toFixed(2)}%` : '—',
          avgAbsence !== null ? `${avgAbsence.toFixed(2)}%` : '—',
          absenceStatus,
        ],
      ],
      theme: 'grid',
      headStyles: {
        fillColor: NAVY_SOFT,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.6,
        cellPadding: 1.55,
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: SLATE_DARK,
        cellPadding: 1.5,
        lineColor: BORDER,
        lineWidth: 0.2,
      },
      columnStyles: {
        0: { cellWidth: 46, halign: 'center', fontStyle: 'bold', textColor: SERIES_ATTEND },
        1: { cellWidth: 66, halign: 'center', fontStyle: 'bold', textColor: SERIES_ABSENCE },
        2: { cellWidth: 'auto', halign: 'center', fontStyle: 'bold' },
      },
      didParseCell(data) {
        if (data.section === 'head') {
          data.cell.styles.halign = 'center';
        }
      },
    });

    y = doc.lastAutoTable.finalY + 1.6;
    y = drawAbsenceChart(doc, marginX, y, contentW, avgAtt);

    const interp4 =
      avgAbsence !== null
        ? avgAbsence === 0
          ? 'Registra 0.0% de inasistencia: asistencia perfecta durante todo el semestre, ejemplo de disciplina y compromiso.'
          : avgAbsence <= 10
            ? `Presenta un promedio de inasistencia bajo (${avgAbsence.toFixed(1)}%), lo que favorece la continuidad del aprendizaje en clase.`
            : `Presenta una inasistencia acumulada de ${avgAbsence.toFixed(1)}%. Reducir las ausencias ayudará directamente a consolidar mejores calificaciones.`
        : 'No existen registros de inasistencia para este semestre en la base de datos.';
    y = drawInterpretationBox(doc, marginX, y, contentW, interp4, true);

    // 8. SECCIÓN 5 — Comparativo de Semestres Anteriores en Razón del Último Semestre (Puntos 8 y 9)
    y = drawSectionHeader(
      doc,
      marginX,
      y,
      contentW,
      `5. COMPARATIVO DE SEMESTRES ANTERIORES EN RAZÓN DEL ${target.semLabel.toUpperCase()}`,
      true
    );

    const targetHistItem = history.find((h) => h.semNum === target.semNum);
    const targetAvg = targetHistItem ? targetHistItem.avg : avgGrade;
    const priorSemesters = history.filter((h) => h.semNum < target.semNum);

    const compRows =
      history.length > 0
        ? history.map((h) => {
            const isTarget = h.semNum === target.semNum;
            let diffText = 'Semestre evaluado';
            if (!isTarget && targetAvg !== null && h.avg !== null) {
              const diff = targetAvg - h.avg;
              const sign = diff > 0 ? '+' : '';
              diffText =
                Math.abs(diff) < 0.01
                  ? 'Sin variación (0.00)'
                  : `${sign}${diff.toFixed(2)} en ${target.semNum}° sem`;
            }
            return [
              isTarget ? `${h.semLabel} (Actual)` : h.semLabel,
              h.periodo,
              `${h.aprobadas}/${h.count}`,
              h.avg !== null ? h.avg.toFixed(2) : '—',
              h.tier.label,
              diffText,
            ];
          })
        : [['Sin historial', '—', '—', '—', '—', 'Primer semestre registrado']];

    const compCellPad = compRows.length >= 4 ? 1.25 : 1.5;
    doc.autoTable({
      startY: y,
      margin: { left: marginX, right: marginX },
      rowPageBreak: 'avoid',
      head: [['Semestre', 'Periodo', 'Aprob.', 'Prom. Final', 'Desempeño', `Vs. ${target.semLabel}`]],
      body: compRows,
      theme: 'grid',
      headStyles: {
        fillColor: NAVY_SOFT,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.4,
        cellPadding: compCellPad + 0.15,
      },
      bodyStyles: {
        fontSize: 7.2,
        textColor: SLATE_DARK,
        cellPadding: compCellPad,
        lineColor: BORDER,
        lineWidth: 0.2,
      },
      columnStyles: {
        0: { cellWidth: 34, fontStyle: 'bold' },
        1: { cellWidth: 18, halign: 'center' },
        2: { cellWidth: 16, halign: 'center' },
        3: { cellWidth: 21, halign: 'center', fontStyle: 'bold' },
        4: { cellWidth: 28, halign: 'center', fontStyle: 'bold' },
        5: { cellWidth: 'auto', halign: 'center' },
      },
      didParseCell(data) {
        if (data.section === 'head' && data.column.index >= 1) {
          data.cell.styles.halign = 'center';
        }
        if (data.section === 'body' && history[data.row.index]) {
          const h = history[data.row.index];
          if (h.semNum === target.semNum) {
            data.cell.styles.fillColor = INDIGO_BG;
          }
          if (data.column.index === 4) {
            data.cell.styles.fillColor = h.tier.fill;
            data.cell.styles.textColor = h.tier.text;
          }
        }
      },
    });

    y = doc.lastAutoTable.finalY + 1.6;
    if (y + 46 > pageHeight - 16) {
      doc.addPage();
      y = 18;
    }

    y = drawComparativeHistoryChart(doc, marginX, y, contentW, history, target.semNum);

    let interp5 = `Este es el primer semestre registrado con calificaciones (${target.semLabel}) para este estudiante en la base de datos.`;
    if (priorSemesters.length > 0 && targetAvg !== null) {
      const priorAvg = mean(priorSemesters.map((p) => p.avg));
      const delta = targetAvg - priorAvg;
      if (delta >= 0.1) {
        interp5 = `Frente al promedio histórico de sus ${priorSemesters.length} semestre(s) anterior(es) (${priorAvg.toFixed(2)}), en ${target.semLabel} logró una mejora de +${delta.toFixed(2)} puntos (${targetAvg.toFixed(2)}), evidenciando una evolución positiva.`;
      } else if (delta <= -0.1) {
        interp5 = `El promedio de ${target.semLabel} (${targetAvg.toFixed(2)}) estuvo ${Math.abs(delta).toFixed(2)} puntos por debajo del promedio de semestres anteriores (${priorAvg.toFixed(2)}). Es buen momento para retomar sus mejores estrategias de estudio.`;
      } else {
        interp5 = `Mantiene un rendimiento muy estable en ${target.semLabel} (${targetAvg.toFixed(2)}) en comparación con el promedio de sus ${priorSemesters.length} semestre(s) previos (${priorAvg.toFixed(2)}).`;
      }
    }
    y = drawInterpretationBox(doc, marginX, y, contentW, interp5, true);

    // 9. PALABRA BÍBLICA DE ÁNIMO AL FINAL (Punto 10)
    const biblical = pickBiblicalWord(avgGrade);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.9);
    const verseLines = doc.splitTextToSize(biblical.verse, contentW - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    const noteLines = doc.splitTextToSize(biblical.note, contentW - 12);
    const bibBoxH = 11.4 + verseLines.length * 3.4 + noteLines.length * 3.1;

    if (y + bibBoxH > pageHeight - 16) {
      doc.addPage();
      y = 20;
    }

    doc.setFillColor(...INDIGO_BG);
    doc.setDrawColor(...INDIGO);
    doc.setLineWidth(0.4);
    doc.roundedRect(marginX, y, contentW, bibBoxH, 2.0, 2.0, 'FD');

    doc.setFillColor(...INDIGO);
    doc.rect(marginX, y, 2.4, bibBoxH, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.7);
    doc.setTextColor(...NAVY);
    doc.text('PALABRA BÍBLICA DE ÁNIMO — INSTITUTO TEOLÓGICO VEC', marginX + 6, y + 4.7);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.9);
    doc.setTextColor(...SLATE_DARK);
    doc.text(verseLines, marginX + 6, y + 8.8);

    const refY = y + 8.8 + verseLines.length * 3.4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...INDIGO);
    doc.text(`— ${biblical.ref}`, marginX + 6, refY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(noteLines, marginX + 6, refY + 3.5);

    // 10. FIRMAS INSTITUCIONALES OFICIALES (Director + Coordinación Académica)
    const privateSigs = (await global.ITVEC?.dataService?.fetchPrivateSignatures?.()) || null;
    drawSignaturesBlock(doc, marginX, y + bibBoxH, contentW, pageHeight, privateSigs);

    // =========================================================================
    // PIE DE PÁGINA INSTITUCIONAL EN TODAS LAS PÁGINAS
    // =========================================================================
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p += 1) {
      doc.setPage(p);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.2);
      doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.3);
      doc.setTextColor(...SLATE_MUTED);
      doc.text(
        `Instituto Teológico VEC · Informe generado electrónicamente el ${emissionStamp}`,
        marginX,
        pageHeight - 8.5
      );
      doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 8.5, {
        align: 'right',
      });
    }

    const safeSlug = student.nombreCompleto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '');

    doc.save(`Informe_ITVEC_${safeSlug}_Sem${target.semNum}_${student.cedula}.pdf`);
  }

  /**
   * Generador de Sábana / Historial Académico Completo (1° a 6° Semestre + Avance de Pensum — G)
   */
  async function generateFullHistoryPdf({ student, allRecords, studentRanking }) {
    if (!global.jspdf || !global.jspdf.jsPDF) {
      throw new Error('La librería jsPDF no está disponible.');
    }

    const fotoDataUrl = student.fotoDataUrl || (await loadStudentPhotoDataUrl(student.cedula));
    const { jsPDF } = global.jspdf;
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 14;
    const contentW = pageWidth - marginX * 2;

    const sortedAll = [...(allRecords || [])].sort(
      (a, b) => a.semestreNum - b.semestreNum || a.materia.localeCompare(b.materia, 'es')
    );
    const graded = sortedAll.filter((r) => typeof r.calificacion === 'number');
    const avgAll = mean(graded.map((r) => r.calificacion));
    const overallTier = classifyGrade(avgAll);
    const attAll = mean(
      sortedAll.filter((r) => typeof r.asistencia === 'number').map((r) => r.asistencia)
    );
    const aprobadas = sortedAll.filter((r) => r.estado === 'APROBÓ').length;
    const reprobadas = sortedAll.filter((r) => r.estado === 'REPROBÓ');
    const totalPensum = Math.max(24, sortedAll.length);
    const pensumPct = Math.round((aprobadas / totalPensum) * 100);

    const now = new Date();
    const emissionDate = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long' }).format(now);
    const emissionStamp = new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(now);

    // Encabezado institucional
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, pageWidth, 33, 'F');
    doc.setFillColor(...INDIGO);
    doc.rect(0, 33, pageWidth, 1.6, 'F');

    const logo = global.ITVEC?.logoAsset;
    if (logo && logo.dataUrl) {
      const boxW = 28;
      const boxH = 19.5;
      doc.setDrawColor(...INDIGO);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(marginX, 6.8, boxW, boxH, 2.2, 2.2, 'FD');
      const ratio = logo.width / logo.height;
      let imgW = boxW - 3.2;
      let imgH = imgW / ratio;
      if (imgH > boxH - 2.6) {
        imgH = boxH - 2.6;
        imgW = imgH * ratio;
      }
      doc.addImage(
        logo.dataUrl,
        'JPEG',
        marginX + (boxW - imgW) / 2,
        6.8 + (boxH - imgH) / 2,
        imgW,
        imgH
      );
    }

    const titleX = marginX + 33;
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.text('HISTORIAL ACADÉMICO CONSOLIDADO', titleX, 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(226, 232, 240);
    doc.text('Instituto Teológico VEC — Sábana de Calificaciones (1° a 6° Semestre)', titleX, 20);
    doc.setFontSize(8.2);
    doc.setTextColor(199, 210, 254);
    doc.text(`Avance de pensum: ${aprobadas} de ${totalPensum} asignaturas aprobadas (${pensumPct}%)`, titleX, 26);

    doc.setTextColor(226, 232, 240);
    doc.setFontSize(7.8);
    doc.text('Fecha de emisión:', pageWidth - marginX, 13.5, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(255, 255, 255);
    doc.text(emissionDate, pageWidth - marginX, 18.8, { align: 'right' });

    // Ficha del estudiante con fotografía
    let y = 38.5;
    const cardH = 25;
    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, y, contentW, cardH, 2.2, 2.2, 'FD');

    const photoX = marginX + 3.5;
    const photoY = y + 2.3;
    const photoW = 18.5;
    const photoH = 20;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...NAVY);
    doc.roundedRect(photoX, photoY, photoW, photoH, 1.8, 1.8, 'FD');
    if (fotoDataUrl) {
      doc.addImage(fotoDataUrl, 'JPEG', photoX + 0.5, photoY + 0.5, photoW - 1, photoH - 1);
    } else {
      doc.setFillColor(...NAVY);
      doc.circle(photoX + photoW / 2, photoY + 9.5, 5, 'F');
      doc.setTextColor(199, 210, 254);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text(getInitials(student.nombreCompleto), photoX + photoW / 2, photoY + 10.8, {
        align: 'center',
      });
    }

    const infoX = photoX + photoW + 4.5;
    const maxNameW = 72;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.0);
    doc.setTextColor(...SLATE_MUTED);
    doc.text('ESTUDIANTE', infoX, y + 5.8);

    doc.setFontSize(10.5);
    doc.setTextColor(...SLATE_DARK);
    const hNameLines = doc.splitTextToSize(student.nombreCompleto, maxNameW);
    doc.text(hNameLines[0], infoX, y + 10.8);
    if (hNameLines.length > 1) {
      doc.setFontSize(9.0);
      doc.text(hNameLines[1], infoX, y + 14.5);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...NAVY);
    doc.text(
      `C.C. ${formatCedula(student.cedula)}  ·  ${student.semestreActualLabel}`,
      infoX,
      y + (hNameLines.length > 1 ? 18.4 : 15.6)
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(
      `Asistencia: ${attAll !== null ? `${attAll.toFixed(1)}%` : '—'}  ·  Aprobadas: ${aprobadas}/${totalPensum}`,
      infoX,
      y + (hNameLines.length > 1 ? 22.0 : 20.2)
    );

    // Tarjeta notoria de Ranking en el Historial Completo
    const histSemKeys = Object.keys(studentRanking?.bySemester || {})
      .map(Number)
      .filter((n) => !Number.isNaN(n))
      .sort((a, b) => b - a);
    const latestHistSem = histSemKeys[0] ?? null;
    const latestRecRank = [...sortedAll]
      .filter((r) => typeof r.rankingSemestre === 'number')
      .sort((a, b) => b.semestreNum - a.semestreNum)[0];

    const hRankTitle = studentRanking?.global?.rankGrade
      ? 'RANKING GENERAL'
      : latestRecRank
        ? `RANKING ${latestRecRank.semestreNum}° SEM`
        : 'RANKING';
    const hRankNum = studentRanking?.global?.rankGrade ?? latestRecRank?.rankingSemestre ?? null;
    const hRankTotal =
      studentRanking?.global?.total ??
      (latestRecRank ? COHORT_SIZE_BY_SEMESTER[latestRecRank.semestreNum] || COHORT_SIZE_DEFAULT : null);
    const hRankSub =
      studentRanking?.global?.rankGrade && latestHistSem && studentRanking?.bySemester?.[latestHistSem]?.rankGrade
        ? `${latestHistSem}° Sem: #${studentRanking.bySemester[latestHistSem].rankGrade}/${studentRanking.bySemester[latestHistSem].total}`
        : latestRecRank?.rankingAsistencia
          ? `Asist. #${latestRecRank.rankingAsistencia}`
          : '';

    // Tarjeta de Promedio Acumulado + Tarjeta dorada de Ranking a la derecha (alineadas)
    const hPerfX = infoX + 75.5;
    const hPerfW = 41.5;
    doc.setFillColor(...overallTier.fill);
    doc.setDrawColor(...overallTier.bar);
    doc.setLineWidth(0.6);
    doc.roundedRect(hPerfX, y + 2.3, hPerfW, 20.0, 2.0, 2.0, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.1);
    doc.setTextColor(...overallTier.text);
    doc.text('PROM. ACUMULADO', hPerfX + hPerfW / 2, y + 6.7, { align: 'center' });
    doc.setFontSize(11.2);
    doc.text(avgAll !== null ? `${avgAll.toFixed(2)} / 5.00` : '—', hPerfX + hPerfW / 2, y + 13.2, {
      align: 'center',
    });
    doc.setFontSize(8.2);
    doc.text(overallTier.label, hPerfX + hPerfW / 2, y + 18.8, { align: 'center' });

    const hRankX = hPerfX + hPerfW + 2.8;
    const hRankW = marginX + contentW - hRankX - 3.0;
    drawPdfRankingCard(doc, hRankX, y + 2.3, hRankW, 20.0, {
      title: hRankTitle,
      rank: hRankNum,
      total: hRankTotal,
      unitLabel: 'est.',
      subline: hRankSub,
    });

    // Tabla consolidada completa
    y += cardH + 5;
    const rows = sortedAll.map((r) => {
      const tier = classifyGrade(r.calificacion);
      const habTag = r.habilito === 'Sí' ? ' [Hab.]' : '';
      return [
        r.semestreLabel,
        r.periodo,
        `${r.materia}${habTag}`,
        r.calificacion !== null ? r.calificacion.toFixed(2) : '—',
        r.calificacion !== null ? tier.label : '—',
        typeof r.asistencia === 'number' ? `${r.asistencia.toFixed(0)}%` : '—',
        r.estado,
      ];
    });

    doc.autoTable({
      startY: y,
      margin: { left: marginX, right: marginX, bottom: 20 },
      rowPageBreak: 'avoid',
      head: [['Semestre', 'Periodo', 'Asignatura', 'Nota', 'Desempeño', 'Asist.', 'Estado']],
      body: rows,
      theme: 'grid',
      headStyles: {
        fillColor: NAVY,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.8,
        cellPadding: 2.2,
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: SLATE_DARK,
        cellPadding: 2,
        lineColor: BORDER,
        lineWidth: 0.2,
      },
      columnStyles: {
        0: { cellWidth: 21 },
        1: { cellWidth: 16, halign: 'center' },
        2: { cellWidth: 'auto', fontStyle: 'bold' },
        3: { cellWidth: 15, halign: 'center', fontStyle: 'bold' },
        4: { cellWidth: 24, halign: 'center', fontStyle: 'bold' },
        5: { cellWidth: 15, halign: 'center' },
        6: { cellWidth: 21, halign: 'center', fontStyle: 'bold' },
      },
      didParseCell(data) {
        if (data.section === 'head' && (data.column.index === 1 || data.column.index >= 3)) {
          data.cell.styles.halign = 'center';
        }
        if (data.section === 'body') {
          const rec = sortedAll[data.row.index];
          if (rec && typeof rec.calificacion === 'number' && (data.column.index === 3 || data.column.index === 4)) {
            const t = classifyGrade(rec.calificacion);
            data.cell.styles.textColor = t.text;
            if (data.column.index === 4) data.cell.styles.fillColor = t.fill;
          }
          if (data.column.index === 6 && rec) {
            if (rec.estado === 'APROBÓ') {
              data.cell.styles.textColor = [4, 120, 87];
              data.cell.styles.fillColor = [209, 250, 229];
            } else if (rec.estado === 'REPROBÓ') {
              data.cell.styles.textColor = [190, 18, 60];
              data.cell.styles.fillColor = [255, 228, 230];
            } else {
              data.cell.styles.textColor = SLATE_MUTED;
              data.cell.styles.fillColor = [241, 245, 249];
            }
          }
        }
      },
    });

    // Resumen de materias pendientes para grado + palabra bíblica
    let endY = doc.lastAutoTable.finalY + 6;
    const pendingPast = sortedAll.filter((r) => r.estado === 'NO CURSÓ' && r.semestreNum <= 5);
    const pendingSixth = sortedAll.filter((r) => r.estado === 'NO CURSÓ' && r.semestreNum === 6);
    const sixthNames =
      pendingSixth.length > 0
        ? pendingSixth.map((r) => r.materia)
        : sortedAll.some((r) => r.semestreNum === 6)
          ? []
          : [
              'APOCALÍPSIS Y DANIEL',
              'MATRIMONIO Y FAMILIA',
              'TEOLOGÍA II (CRISTOLOGÍA Y NEUMATOLOGÍA)',
              'TEOLOGÍA III (ANTROPOLOGÍA Y HAMARTIOLOGÍA, ECLESIOLOGÍA)',
            ];
    const pendingSummary =
      `Avance de Pensum: ${aprobadas} de ${totalPensum} aprobadas (${pensumPct}%). ` +
      (reprobadas.length > 0
        ? `Por repetir/habilitar (${reprobadas.length}): ${reprobadas.map((r) => `${r.materia} (${r.semestreNum}°)`).join(', ')}. `
        : 'Sin materias reprobadas. ') +
      (pendingPast.length > 0
        ? `Pendientes de semestres 1°-5° (${pendingPast.length}): ${pendingPast.map((r) => `${r.materia} (${r.semestreNum}°)`).join(', ')}. `
        : 'Al día en semestres 1°-5°. ') +
      (sixthNames.length > 0
        ? `A cursar en 6° Semestre 2027-1 (${sixthNames.length}): ${sixthNames.join(', ')}.`
        : '');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    const pendLines = doc.splitTextToSize(pendingSummary, contentW - 10);
    const pendBoxH = Math.max(12, pendLines.length * 3.5 + 8);
    if (endY + pendBoxH + 22 > pageHeight - 15) {
      doc.addPage();
      endY = 18;
    }

    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(...NAVY);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, endY, contentW, pendBoxH, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...NAVY);
    doc.text('RESUMEN DE AVANCE HACIA GRADUACIÓN', marginX + 4.5, endY + 5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...SLATE_DARK);
    doc.text(pendLines, marginX + 4.5, endY + 9.2);

    const biblical = pickBiblicalWord(avgAll);
    const bibY = endY + pendBoxH + 4;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    const vLines = doc.splitTextToSize(biblical.verse, contentW - 10);
    const bH = 11 + vLines.length * 3.6;
    doc.setFillColor(...INDIGO_BG);
    doc.setDrawColor(...INDIGO);
    doc.roundedRect(marginX, bibY, contentW, bH, 2, 2, 'FD');
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(...SLATE_DARK);
    doc.text(vLines, marginX + 5, bibY + 5.2);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...INDIGO);
    doc.text(`— ${biblical.ref} · Instituto Teológico VEC`, marginX + 5, bibY + 5.8 + vLines.length * 3.6);

    // Firmas institucionales oficiales
    const privateSigs = (await global.ITVEC?.dataService?.fetchPrivateSignatures?.()) || null;
    drawSignaturesBlock(doc, marginX, bibY + bH + 2, contentW, pageHeight, privateSigs);

    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p += 1) {
      doc.setPage(p);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.2);
      doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.3);
      doc.setTextColor(...SLATE_MUTED);
      doc.text(
        `Instituto Teológico VEC · Historial consolidado generado el ${emissionStamp}`,
        marginX,
        pageHeight - 8.5
      );
      doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 8.5, {
        align: 'right',
      });
    }

    const safeSlug = student.nombreCompleto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '');

    doc.save(`Historial_Completo_ITVEC_${safeSlug}_${student.cedula}.pdf`);
  }

  /**
   * Palabra bíblica personalizada para docentes
   */
  function pickTeacherBiblicalWord(avg) {
    if (avg !== null && avg >= 4.6) {
      return {
        verse:
          '«Lo que has oído de mí ante muchos testigos, esto encarga a hombres fieles que sean idóneos para enseñar también a otros.»',
        ref: '2 Timoteo 2:2 (RVR1960)',
        note: 'Tu vocación docente, claridad y excelencia inspiran y forman obreros aprobados para el Reino. ¡Gracias por tu entrega en ITVEC!',
      };
    }
    if (avg !== null && avg >= 4.0) {
      return {
        verse:
          '«Y todo lo que hagáis, hacedlo de corazón, como para el Señor y no para los hombres; sabiendo que del Señor recibiréis la recompensa de la herencia, porque a Cristo el Señor servís.»',
        ref: 'Colosenses 3:23-24 (RVR1960)',
        note: 'Tu labor de enseñanza produce frutos valiosos en la vida de los estudiantes. Sigue fortaleciendo cada recurso pedagógico con pasión.',
      };
    }
    return {
      verse:
        '«Da al sabio, y será más sabio; enseña al justo, y aumentará su saber.»',
      ref: 'Proverbios 9:9 (RVR1960)',
      note: 'Cada evaluación estudiantil es una semilla para perfeccionar el ministerio de la enseñanza. Dirección y Coordinación te acompañan en este crecimiento.',
    };
  }

  /**
   * Gráfico docente: Comparativo de dimensiones (Docente vs. Referencia Institucional Anónima)
   */
  function drawTeacherDimensionsChart(doc, marginX, y, width, dimStats, benchmarks) {
    const rowH = 9.2;
    const chartH = Math.max(24, dimStats.length * rowH + 12.5);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, y, width, chartH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(
      'GRÁFICO: EVALUACIÓN POR DIMENSIÓN (AZUL = DOCENTE · VIOLETA = PROMEDIO INSTITUCIONAL ANÓNIMO ITVEC)',
      marginX + 4,
      y + 4.3
    );

    const labelW = 42;
    const rightMetaW = 30;
    const barStartX = marginX + labelW + 4;
    const barMaxW = width - labelW - rightMetaW - 8;
    const topY = y + 7.8;

    dimStats.forEach((d, idx) => {
      const cy = topY + idx * rowH;
      const bench = benchmarks?.byTipo?.[d.tipo] ?? null;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.1);
      doc.setTextColor(...SLATE_DARK);
      doc.text(d.tipo, marginX + 4, cy + 4.2);

      // Barra docente (Azul Real)
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(barStartX, cy + 0.5, barMaxW, 3.2, 0.9, 0.9, 'F');
      doc.setFillColor(...SERIES_CURRENT);
      doc.roundedRect(barStartX, cy + 0.5, Math.max(2, (d.avg / 5.0) * barMaxW), 3.2, 0.9, 0.9, 'F');

      // Barra institucional (Violeta)
      if (bench !== null) {
        doc.setFillColor(241, 245, 249);
        doc.roundedRect(barStartX, cy + 4.2, barMaxW, 2.4, 0.8, 0.8, 'F');
        doc.setFillColor(...SERIES_HISTORY);
        doc.roundedRect(barStartX, cy + 4.2, Math.max(2, (bench / 5.0) * barMaxW), 2.4, 0.8, 0.8, 'F');
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.1);
      doc.setTextColor(...NAVY);
      doc.text(
        bench !== null ? `${d.avg.toFixed(2)}  (Ref ${bench.toFixed(2)})` : d.avg.toFixed(2),
        barStartX + barMaxW + 2.5,
        cy + 4.4
      );
    });

    return y + chartH + 2.2;
  }

  /**
   * Informe Oficial de Evaluación Docente ITVEC (2 páginas con gráficas, diagnóstico y firmas)
   */
  async function generateTeacherPdf({
    teacher,
    evaluations,
    benchmarks,
    questionBenchmarks,
    courseImpacts,
    comments,
    ranking,
    selectedCourseKey,
  }) {
    if (!global.jspdf || !global.jspdf.jsPDF) {
      throw new Error('La librería jsPDF no está disponible.');
    }
    if (!evaluations || evaluations.length === 0) {
      throw new Error('No existen evaluaciones docentes registradas para generar el informe.');
    }

    const activeEvals =
      selectedCourseKey && selectedCourseKey !== 'ALL'
        ? evaluations.filter((e) => `${e.semestreNum}||${e.materia}` === selectedCourseKey)
        : evaluations;

    if (activeEvals.length === 0) {
      throw new Error('No hay preguntas evaluadas para el curso seleccionado.');
    }

    const { jsPDF } = global.jspdf;
    const teacherFotoDataUrl = await loadStudentPhotoDataUrl(teacher.codigoAcceso);
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 14;
    const contentW = pageWidth - marginX * 2;

    const avgOverall = mean(activeEvals.map((e) => e.promedio));
    const overallTier = classifyGrade(avgOverall);
    const benchGlobal = benchmarks?.global ?? null;

    // Agrupar por dimensión en orden institucional
    const dimOrder = ['GENERAL', 'CONTENIDO', 'IMPARTICIÓN', 'RECURSOS DIDÁCTICOS'];
    const dimBuckets = new Map();
    for (const e of activeEvals) {
      if (!dimBuckets.has(e.tipo)) dimBuckets.set(e.tipo, []);
      dimBuckets.get(e.tipo).push(e.promedio);
    }
    const dimStats = [...dimBuckets.entries()]
      .map(([tipo, vals]) => ({ tipo, count: vals.length, avg: mean(vals) }))
      .sort((a, b) => {
        const ia = dimOrder.indexOf(a.tipo);
        const ib = dimOrder.indexOf(b.tipo);
        if (ia !== -1 && ib !== -1) return ia - ib;
        return a.tipo.localeCompare(b.tipo, 'es');
      });

    const distinctCourses = [...new Set(activeEvals.map((e) => `${e.materia} (${e.semestreLabel} · ${e.periodo})`))];
    const courseLabelText =
      distinctCourses.length === 1
        ? distinctCourses[0]
        : `${distinctCourses.length} asignaturas evaluadas`;

    // Impacto agregado del grupo correspondiente
    const activeCourseKeys = new Set(activeEvals.map((e) => `${e.semestreNum}||${e.materia}`));
    const matchingImpacts = (courseImpacts || []).filter((imp) =>
      activeCourseKeys.has(`${imp.semestreNum}||${imp.materia}`)
    );

    const now = new Date();
    const emissionDate = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long' }).format(now);
    const emissionStamp = new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(now);

    // =========================================================================
    // PÁGINA 1: ENCABEZADO + FICHA DOCENTE + ESCALA + DIMENSIONES + IMPACTO
    // =========================================================================
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, pageWidth, 33, 'F');
    doc.setFillColor(...INDIGO);
    doc.rect(0, 33, pageWidth, 1.6, 'F');

    const logo = global.ITVEC?.logoAsset;
    if (logo && logo.dataUrl) {
      const boxW = 28;
      const boxH = 19.5;
      doc.setDrawColor(...INDIGO);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(marginX, 6.8, boxW, boxH, 2.2, 2.2, 'FD');
      const ratio = logo.width / logo.height;
      let imgW = boxW - 3.2;
      let imgH = imgW / ratio;
      if (imgH > boxH - 2.6) {
        imgH = boxH - 2.6;
        imgW = imgH * ratio;
      }
      doc.addImage(logo.dataUrl, 'JPEG', marginX + (boxW - imgW) / 2, 6.8 + (boxH - imgH) / 2, imgW, imgH, 'itvec_logo_t', 'FAST');
    }

    const titleX = marginX + 33;
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.text('INFORME DE EVALUACIÓN DOCENTE', titleX, 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(226, 232, 240);
    doc.text('Instituto Teológico VEC — Capacitando vidas que impacten al mundo', titleX, 20);

    doc.setFontSize(8.0);
    doc.setTextColor(199, 210, 254);
    doc.text(`Curso evaluado: ${courseLabelText}`, titleX, 26);

    doc.setTextColor(226, 232, 240);
    doc.setFontSize(7.8);
    doc.text('Fecha de emisión:', pageWidth - marginX, 13.5, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(255, 255, 255);
    doc.text(emissionDate, pageWidth - marginX, 18.8, { align: 'right' });

    // Ficha del docente (con fotografía oficial cuando está disponible)
    let y = 38.5;
    const cardH = 26;
    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, y, contentW, cardH, 2.2, 2.2, 'FD');

    const photoX = marginX + 3.8;
    const photoY = y + 2.7;
    const photoW = 19;
    const photoH = 20.6;
    if (teacherFotoDataUrl) {
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...NAVY);
      doc.setLineWidth(0.35);
      doc.roundedRect(photoX, photoY, photoW, photoH, 1.8, 1.8, 'FD');
      doc.addImage(teacherFotoDataUrl, 'JPEG', photoX + 0.6, photoY + 0.6, photoW - 1.2, photoH - 1.2, 'teacher_photo', 'FAST');
    } else {
      doc.setFillColor(...NAVY);
      doc.roundedRect(photoX, photoY + 1.4, 17.5, 17.5, 2.2, 2.2, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(getInitials(teacher.nombreCompleto), photoX + 8.75, photoY + 11.8, { align: 'center' });
    }

    const infoX = photoX + photoW + 4.5;
    const maxTeacherNameW = 72;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.0);
    doc.setTextColor(...SLATE_MUTED);
    doc.text('DOCENTE EVALUADO', infoX, y + 6.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.8);
    doc.setTextColor(...SLATE_DARK);
    const tNameLines = doc.splitTextToSize(teacher.nombreCompleto, maxTeacherNameW);
    doc.text(tNameLines[0], infoX, y + 11.4);
    if (tNameLines.length > 1) {
      doc.setFontSize(9.2);
      doc.text(tNameLines[1], infoX, y + 15.3);
    }

    const idSubText = teacher.esCodigoTemporal
      ? teacher.titulo
      : `C.C. ${formatCedula(teacher.codigoAcceso)} · ${teacher.titulo}`;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(...NAVY);
    doc.text(
      doc.splitTextToSize(idSubText, maxTeacherNameW)[0],
      infoX,
      y + (tNameLines.length > 1 ? 19.4 : 16.4)
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(
      doc.splitTextToSize(courseLabelText, maxTeacherNameW)[0],
      infoX,
      y + (tNameLines.length > 1 ? 23.0 : 20.8)
    );

    // Tarjeta notoria de RANKING DOCENTE en la ficha del profesor
    const tSelectedSem =
      selectedCourseKey && selectedCourseKey !== 'ALL'
        ? Number(String(selectedCourseKey).split('||')[0])
        : null;
    const tSemKeys = Object.keys(ranking?.bySemester || {})
      .map(Number)
      .filter((n) => !Number.isNaN(n))
      .sort((a, b) => b - a);
    const tLatestSem = tSemKeys[0] ?? null;

    let tRankTitle = 'RANKING DOCENTE';
    let tRankNum = ranking?.global?.rank ?? null;
    let tRankTotal = ranking?.global?.total ?? null;
    let tRankSub =
      tLatestSem && ranking?.bySemester?.[tLatestSem]
        ? `${tLatestSem}° Sem: #${ranking.bySemester[tLatestSem].rank}/${ranking.bySemester[tLatestSem].total}`
        : 'Escalafón ITVEC';

    if (tSelectedSem && ranking?.bySemester?.[tSelectedSem]) {
      const sInfo = ranking.bySemester[tSelectedSem];
      tRankTitle = `RANKING ${tSelectedSem}° SEM`;
      tRankNum = sInfo.rank;
      tRankTotal = sInfo.total;
      tRankSub = ranking?.global ? `Global: #${ranking.global.rank}/${ranking.global.total}` : 'Docentes sem.';
    }

    // Tarjeta de Calificación Docente + Tarjeta dorada de RANKING a la derecha (alineadas)
    const tPerfX = infoX + 75.5;
    const tPerfW = 41.5;
    doc.setFillColor(...overallTier.fill);
    doc.setDrawColor(...overallTier.bar);
    doc.setLineWidth(0.6);
    doc.roundedRect(tPerfX, y + 2.7, tPerfW, 20.6, 2.0, 2.0, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...overallTier.text);
    doc.text('CALIFICACIÓN DOCENTE', tPerfX + tPerfW / 2, y + 7.1, { align: 'center' });
    doc.setFontSize(11.4);
    doc.text(`${avgOverall.toFixed(2)} / 5.00`, tPerfX + tPerfW / 2, y + 13.6, { align: 'center' });
    doc.setFontSize(8.3);
    doc.text(`Desempeño: ${overallTier.label}`, tPerfX + tPerfW / 2, y + 19.6, { align: 'center' });

    const tRankX = tPerfX + tPerfW + 2.8;
    const tRankW = marginX + contentW - tRankX - 3.0;
    drawPdfRankingCard(doc, tRankX, y + 2.7, tRankW, 20.6, {
      title: tRankTitle,
      rank: tRankNum,
      total: tRankTotal,
      unitLabel: 'prof.',
      subline: tRankSub,
    });

    // Leyenda escala oficial
    y += cardH + 3.5;
    const tiers = [
      { label: 'Superior (4.6-5.0)', fill: [209, 250, 229], text: [4, 120, 87] },
      { label: 'Alto (4.0-4.5)', fill: [224, 242, 254], text: [3, 105, 161] },
      { label: 'Básico (3.5-3.9)', fill: [254, 243, 199], text: [180, 83, 9] },
      { label: 'Bajo (3.0-3.4)', fill: [255, 237, 213], text: [194, 65, 12] },
      { label: 'No Aprobado (0-2.9)', fill: [255, 228, 230], text: [190, 18, 60] },
    ];
    const pillGap = 2.2;
    const pillW = (contentW - pillGap * 4) / 5;
    tiers.forEach((t, i) => {
      const px = marginX + i * (pillW + pillGap);
      doc.setFillColor(...t.fill);
      doc.roundedRect(px, y, pillW, 6.0, 1.2, 1.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.7);
      doc.setTextColor(...t.text);
      doc.text(t.label, px + pillW / 2, y + 4.1, { align: 'center' });
    });

    // Bloque de referencia: Guía de Rúbricas de Evaluación Docente (2x2 compacto, ANTES del Cuadro 1)
    y += 8.2;
    const rubricDefs = [
      {
        title: 'GENERAL — Experiencia Global e Impacto Formativo',
        accent: NAVY,
        desc: 'Evalúa la percepción integral del estudiante: satisfacción con los conocimientos adquiridos, pertinencia de la experiencia de aprendizaje, cumplimiento de expectativas y disposición a recomendar el curso.',
      },
      {
        title: 'CONTENIDO — Pertinencia y Profundidad Temática',
        accent: INDIGO,
        desc: 'Valora la solidez, coherencia y alcance de los temas desarrollados, contrastando el aprendizaje alcanzado frente a las expectativas académicas, bíblicas y ministeriales del estudiante.',
      },
      {
        title: 'IMPARTICIÓN — Maestría Pedagógica y Conducción',
        accent: SERIES_ATTEND,
        desc: 'Mide la excelencia en el aula: preparación previa, dominio temático, claridad didáctica, fomento de la participación, resolución de inquietudes y gestión efectiva del tiempo.',
      },
      {
        title: 'RECURSOS DIDÁCTICOS — Mediación y Tecnología',
        accent: SERIES_HISTORY,
        desc: 'Analiza la calidad y eficacia de los apoyos de aprendizaje: ilustraciones, presentaciones, material de estudio, talleres, actividades individuales/grupales y uso de plataformas como Zoom.',
      },
    ];

    const drawRubricsGrid = (startY) => {
      const rGap = 3;
      const rW = (contentW - rGap) / 2;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.35);
      const prepared = rubricDefs.map((r) => ({
        ...r,
        lines: doc.splitTextToSize(r.desc, rW - 6),
      }));
      const row1H = Math.max(prepared[0].lines.length, prepared[1].lines.length) * 2.65 + 5.8;
      const row2H = Math.max(prepared[2].lines.length, prepared[3].lines.length) * 2.65 + 5.8;
      const totalH = 5.4 + row1H + 2.0 + row2H;

      let ry = startY;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.1);
      doc.setTextColor(...NAVY);
      doc.text('REFERENCIA: DESCRIPCIÓN DE LAS RÚBRICAS DE EVALUACIÓN DOCENTE ITVEC', marginX, ry + 3.2);
      ry += 4.8;

      prepared.forEach((r, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const rx = marginX + col * (rW + rGap);
        const cy = ry + (row === 0 ? 0 : row1H + 2.0);
        const ch = row === 0 ? row1H : row2H;

        doc.setFillColor(...LIGHT_BG);
        doc.setDrawColor(...BORDER);
        doc.setLineWidth(0.2);
        doc.roundedRect(rx, cy, rW, ch, 1.3, 1.3, 'FD');
        doc.setFillColor(...r.accent);
        doc.rect(rx, cy, 1.6, ch, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.55);
        doc.setTextColor(...r.accent);
        doc.text(r.title, rx + 3.5, cy + 3.4);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.3);
        doc.setTextColor(...SLATE_DARK);
        doc.text(r.lines, rx + 3.5, cy + 6.2);
      });

      return startY + totalH + 1.8;
    };

    y = drawRubricsGrid(y);

    // SECCIÓN 1: RESUMEN POR DIMENSIÓN
    y = drawSectionHeader(doc, marginX, y, contentW, '1. RESUMEN POR DIMENSIÓN DE EVALUACIÓN DOCENTE');

    const dimTableRows = dimStats.map((d) => {
      const tier = classifyGrade(d.avg);
      const bench = benchmarks?.byTipo?.[d.tipo] ?? null;
      const diffTxt =
        bench !== null
          ? `${d.avg - bench >= 0 ? '+' : ''}${(d.avg - bench).toFixed(2)} pts`
          : '—';
      return [
        d.tipo,
        String(d.count),
        d.avg.toFixed(2),
        tier.label,
        bench !== null ? bench.toFixed(2) : '—',
        diffTxt,
      ];
    });
    dimTableRows.push([
      'PROMEDIO GENERAL DOCENTE',
      String(activeEvals.length),
      avgOverall.toFixed(2),
      overallTier.label,
      benchGlobal !== null ? benchGlobal.toFixed(2) : '—',
      benchGlobal !== null
        ? `${avgOverall - benchGlobal >= 0 ? '+' : ''}${(avgOverall - benchGlobal).toFixed(2)} pts`
        : '—',
    ]);

    doc.autoTable({
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [['Dimensión Evaluada', 'Ítems', 'Promedio', 'Nivel', 'Ref. ITVEC', 'Diferencia']],
      body: dimTableRows,
      theme: 'grid',
      headStyles: { fillColor: NAVY_SOFT, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.9, cellPadding: 2.2 },
      bodyStyles: { fontSize: 7.8, textColor: SLATE_DARK, cellPadding: 2.1, lineColor: BORDER, lineWidth: 0.2 },
      columnStyles: {
        0: { cellWidth: 'auto', fontStyle: 'bold' },
        1: { cellWidth: 16, halign: 'center' },
        2: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
        3: { cellWidth: 28, halign: 'center', fontStyle: 'bold' },
        4: { cellWidth: 23, halign: 'center' },
        5: { cellWidth: 24, halign: 'center' },
      },
      didParseCell(data) {
        if (data.section === 'head' && data.column.index >= 1) data.cell.styles.halign = 'center';
        if (data.section === 'body') {
          const isTotal = data.row.index === dimTableRows.length - 1;
          const score = isTotal ? avgOverall : dimStats[data.row.index]?.avg;
          if (isTotal) {
            data.cell.styles.fillColor = INDIGO_BG;
            data.cell.styles.fontStyle = 'bold';
          }
          if (typeof score === 'number' && (data.column.index === 2 || data.column.index === 3)) {
            const tier = classifyGrade(score);
            data.cell.styles.textColor = tier.text;
            if (data.column.index === 3) data.cell.styles.fillColor = tier.fill;
          }
        }
      },
    });

    y = doc.lastAutoTable.finalY + 2.6;
    y = drawTeacherDimensionsChart(doc, marginX, y, contentW, dimStats, benchmarks);

    const bestDim = [...dimStats].sort((a, b) => b.avg - a.avg)[0];
    const lowDim = [...dimStats].sort((a, b) => a.avg - b.avg)[0];
    const rankSentence =
      tRankNum !== null && tRankTotal
        ? ` Ocupa el puesto #${tRankNum} de ${tRankTotal} docentes evaluados (${tRankTitle.toLowerCase()}).`
        : '';
    const dimInterp =
      `El docente obtuvo un promedio global de ${avgOverall.toFixed(2)} (${overallTier.label})` +
      (benchGlobal !== null ? ` frente a la referencia institucional anónima ITVEC de ${benchGlobal.toFixed(2)}.` : '.') +
      rankSentence +
      ` Su mayor fortaleza se concentra en "${bestDim.tipo}" (${bestDim.avg.toFixed(2)}), mientras que el principal espacio de mejora se ubica en "${lowDim.tipo}" (${lowDim.avg.toFixed(2)}).`;
    y = drawInterpretationBox(doc, marginX, y, contentW, dimInterp);

    // SECCIÓN 2: IMPACTO ACADÉMICO DEL GRUPO (o Indicadores Clave si no hay cruce)
    const drawTeacherPageHeader = () => {
      doc.setFillColor(...NAVY);
      doc.rect(0, 0, pageWidth, 13.0, 'F');
      doc.setFillColor(...INDIGO);
      doc.rect(0, 13.0, pageWidth, 1.0, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(255, 255, 255);
      doc.text('INSTITUTO TEOLÓGICO VEC — INFORME DE EVALUACIÓN DOCENTE', marginX, 8.6);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.0);
      doc.setTextColor(199, 210, 254);
      doc.text(teacher.nombreCompleto, pageWidth - marginX, 8.6, { align: 'right' });
    };

    const estSec2H = matchingImpacts.length > 0 ? 30 + matchingImpacts.length * 6.8 : 34;
    let sec2MovedToPage2 = false;
    if (y + estSec2H > pageHeight - 16) {
      doc.addPage();
      drawTeacherPageHeader();
      y = 17.5;
      sec2MovedToPage2 = true;
    } else {
      y += 1.2;
    }

    if (matchingImpacts.length > 0) {
      y = drawSectionHeader(doc, marginX, y, contentW, '2. IMPACTO ACADÉMICO AGREGADO DEL GRUPO EN SU MATERIA');
      const impRows = matchingImpacts.map((imp) => {
        const passPct = imp.totalEstudiantes > 0 ? Math.round((imp.aprobados / imp.totalEstudiantes) * 100) : 0;
        return [
          `${imp.materia} (${imp.semestreNum}° · ${imp.periodo})`,
          String(imp.totalEstudiantes),
          imp.promedioGrupo !== null ? imp.promedioGrupo.toFixed(2) : '—',
          `${imp.aprobados}/${imp.totalEstudiantes} (${passPct}%)`,
          imp.asistenciaPromedio !== null ? `${imp.asistenciaPromedio.toFixed(1)}%` : '—',
        ];
      });
      doc.autoTable({
        startY: y,
        margin: { left: marginX, right: marginX },
        head: [['Asignatura Dictada', 'Alumnos', 'Prom. Grupo', 'Aprobación', 'Asistencia']],
        body: impRows,
        theme: 'grid',
        headStyles: { fillColor: NAVY_SOFT, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.8, cellPadding: 2.1 },
        bodyStyles: { fontSize: 7.7, textColor: SLATE_DARK, cellPadding: 2.0, lineColor: BORDER, lineWidth: 0.2 },
        columnStyles: {
          0: { cellWidth: 'auto', fontStyle: 'bold' },
          1: { cellWidth: 20, halign: 'center' },
          2: { cellWidth: 26, halign: 'center', fontStyle: 'bold', textColor: NAVY },
          3: { cellWidth: 32, halign: 'center', fontStyle: 'bold', textColor: [4, 120, 87] },
          4: { cellWidth: 24, halign: 'center', fontStyle: 'bold', textColor: SERIES_ATTEND },
        },
        didParseCell(data) {
          if (data.section === 'head' && data.column.index >= 1) data.cell.styles.halign = 'center';
        },
      });
      y = doc.lastAutoTable.finalY + 2.2;
      y = drawInterpretationBox(
        doc,
        marginX,
        y,
        contentW,
        'Estos datos consolidados reflejan el desempeño académico y constancia de asistencia de los estudiantes que cursaron su asignatura, manteniendo estricta confidencialidad individual.',
        true
      );
    } else {
      y = drawSectionHeader(doc, marginX, y, contentW, '2. INDICADORES CLAVE DE SATISFACCIÓN Y RECOMENDACIÓN');
      const recQ = activeEvals.find((e) => /recomiend/i.test(e.pregunta));
      const satQ = activeEvals.find((e) => /satisfacci/i.test(e.pregunta));
      const expQ = activeEvals.find((e) => /expectativ/i.test(e.pregunta));
      doc.autoTable({
        startY: y,
        margin: { left: marginX, right: marginX },
        head: [['Indicador Clave', 'Puntaje Obtenido', 'Nivel de Desempeño']],
        body: [
          ['Satisfacción con los conocimientos adquiridos', satQ ? satQ.promedio.toFixed(2) : '—', satQ ? classifyGrade(satQ.promedio).label : '—'],
          ['Cumplimiento de expectativas del curso', expQ ? expQ.promedio.toFixed(2) : '—', expQ ? classifyGrade(expQ.promedio).label : '—'],
          ['Probabilidad de recomendar el curso', recQ ? recQ.promedio.toFixed(2) : '—', recQ ? classifyGrade(recQ.promedio).label : '—'],
        ],
        theme: 'grid',
        headStyles: { fillColor: NAVY_SOFT, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.8, cellPadding: 2.1 },
        bodyStyles: { fontSize: 7.7, textColor: SLATE_DARK, cellPadding: 2.0, lineColor: BORDER, lineWidth: 0.2 },
        columnStyles: {
          0: { cellWidth: 'auto', fontStyle: 'bold' },
          1: { cellWidth: 32, halign: 'center', fontStyle: 'bold', textColor: NAVY },
          2: { cellWidth: 36, halign: 'center', fontStyle: 'bold' },
        },
        didParseCell(data) {
          if (data.section === 'head' && data.column.index >= 1) data.cell.styles.halign = 'center';
        },
      });
      y = doc.lastAutoTable.finalY + 2.5;
    }

    // =========================================================================
    // PÁGINA 2: DETALLE DE LAS PREGUNTAS + FORTALEZAS/OPORTUNIDADES + EVOLUCIÓN + FIRMAS
    // =========================================================================
    if (!sec2MovedToPage2) {
      doc.addPage();
      drawTeacherPageHeader();
      y = 17.5;
    } else {
      y += 2.0;
    }
    y = drawSectionHeader(doc, marginX, y, contentW, '3. DETALLE DE PREGUNTAS EVALUADAS (ENCUESTA ESTUDIANTIL ANÓNIMA)', true);

    const hasQBench = questionBenchmarks && Object.keys(questionBenchmarks).length > 0;
    const isMultiCourse = distinctCourses.length > 1;
    const qHead = isMultiCourse
      ? hasQBench
        ? [['#', 'Materia', 'Dimensión', 'Pregunta Evaluada', 'Nota', 'Vs. ITVEC', 'Nivel']]
        : [['#', 'Materia', 'Dimensión', 'Pregunta Evaluada', 'Nota', 'Nivel']]
      : hasQBench
        ? [['#', 'Dimensión', 'Pregunta Evaluada', 'Nota', 'Vs. ITVEC', 'Nivel']]
        : [['#', 'Dimensión', 'Pregunta Evaluada', 'Nota', 'Nivel']];

    const formatQDiff = (e) => {
      const qb = questionBenchmarks?.[String(e.pregunta).trim().toLowerCase()];
      if (typeof qb !== 'number') return '—';
      const d = e.promedio - qb;
      return `${d >= 0 ? '+' : ''}${d.toFixed(2)}`;
    };

    const qRows = activeEvals.map((e, i) => {
      const base = isMultiCourse
        ? [String(i + 1), `${e.semestreNum}° ${e.materia}`, e.tipo, e.pregunta, e.promedio.toFixed(2)]
        : [String(i + 1), e.tipo, e.pregunta, e.promedio.toFixed(2)];
      if (hasQBench) base.push(formatQDiff(e));
      base.push(classifyGrade(e.promedio).label);
      return base;
    });
    const notaColIdx = isMultiCourse ? 4 : 3;
    const nivelColIdx = notaColIdx + (hasQBench ? 2 : 1);

    doc.autoTable({
      startY: y,
      margin: { left: marginX, right: marginX, top: 17, bottom: 16 },
      rowPageBreak: 'avoid',
      head: qHead,
      body: qRows,
      theme: 'grid',
      headStyles: { fillColor: NAVY_SOFT, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.1, cellPadding: 1.45 },
      bodyStyles: { fontSize: isMultiCourse ? 6.6 : 7.0, textColor: SLATE_DARK, cellPadding: isMultiCourse ? 1.25 : 1.4, lineColor: BORDER, lineWidth: 0.2 },
      columnStyles: isMultiCourse
        ? hasQBench
          ? {
              0: { cellWidth: 7, halign: 'center', fontStyle: 'bold' },
              1: { cellWidth: 25, fontStyle: 'bold', textColor: SLATE_DARK },
              2: { cellWidth: 23, fontStyle: 'bold', textColor: NAVY },
              3: { cellWidth: 'auto' },
              4: { cellWidth: 11, halign: 'center', fontStyle: 'bold' },
              5: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
              6: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
            }
          : {
              0: { cellWidth: 7, halign: 'center', fontStyle: 'bold' },
              1: { cellWidth: 27, fontStyle: 'bold', textColor: SLATE_DARK },
              2: { cellWidth: 25, fontStyle: 'bold', textColor: NAVY },
              3: { cellWidth: 'auto' },
              4: { cellWidth: 12, halign: 'center', fontStyle: 'bold' },
              5: { cellWidth: 19, halign: 'center', fontStyle: 'bold' },
            }
        : hasQBench
          ? {
              0: { cellWidth: 7, halign: 'center', fontStyle: 'bold' },
              1: { cellWidth: 28, fontStyle: 'bold', textColor: NAVY },
              2: { cellWidth: 'auto' },
              3: { cellWidth: 12, halign: 'center', fontStyle: 'bold' },
              4: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
              5: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
            }
          : {
              0: { cellWidth: 8, halign: 'center', fontStyle: 'bold' },
              1: { cellWidth: 31, fontStyle: 'bold', textColor: NAVY },
              2: { cellWidth: 'auto' },
              3: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
              4: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
            },
      didParseCell(data) {
        if (data.section === 'head' && (data.column.index === 0 || data.column.index >= notaColIdx)) {
          data.cell.styles.halign = 'center';
        }
        if (data.section === 'body') {
          const rec = activeEvals[data.row.index];
          if (rec && (data.column.index === notaColIdx || data.column.index === nivelColIdx)) {
            const tier = classifyGrade(rec.promedio);
            data.cell.styles.textColor = tier.text;
            if (data.column.index === nivelColIdx) data.cell.styles.fillColor = tier.fill;
          }
          if (hasQBench && rec && data.column.index === notaColIdx + 1) {
            const qb = questionBenchmarks?.[String(rec.pregunta).trim().toLowerCase()];
            if (typeof qb === 'number') {
              const d = rec.promedio - qb;
              data.cell.styles.textColor = d >= 0.05 ? [4, 120, 87] : d <= -0.05 ? [180, 83, 9] : SLATE_MUTED;
            }
          }
        }
      },
    });

    y = doc.lastAutoTable.finalY + 3.5;

    // SECCIÓN 4: FORTALEZAS (TOP 3) Y OPORTUNIDADES DE MEJORA (TOP 3 MENORES)
    const sortedDesc = [...activeEvals].sort((a, b) => b.promedio - a.promedio);
    const topStrengths = sortedDesc.slice(0, 3);
    const topOpps = [...activeEvals].sort((a, b) => a.promedio - b.promedio).slice(0, 3);

    const colGap = 4;
    const colW = (contentW - colGap) / 2;

    const buildCardLines = (items) =>
      items.map((it) => {
        const shortQ = it.pregunta.length > 74 ? `${it.pregunta.slice(0, 73)}...` : it.pregunta;
        return { score: it.promedio.toFixed(2), dim: it.tipo, lines: doc.splitTextToSize(shortQ, colW - 18) };
      });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    const leftItems = buildCardLines(topStrengths);
    const rightItems = buildCardLines(topOpps);
    const calcBoxH = (items) => 9.5 + items.reduce((s, it) => s + Math.max(7.2, it.lines.length * 3.1 + 3.2), 0);
    const diagH = Math.max(calcBoxH(leftItems), calcBoxH(rightItems));

    if (y + 10 + diagH > pageHeight - 16) {
      doc.addPage();
      doc.setFillColor(...NAVY);
      doc.rect(0, 0, pageWidth, 13.0, 'F');
      doc.setFillColor(...INDIGO);
      doc.rect(0, 13.0, pageWidth, 1.0, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(255, 255, 255);
      doc.text('INSTITUTO TEOLÓGICO VEC — INFORME DE EVALUACIÓN DOCENTE', marginX, 8.6);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.0);
      doc.setTextColor(199, 210, 254);
      doc.text(teacher.nombreCompleto, pageWidth - marginX, 8.6, { align: 'right' });
      y = 18;
    }

    y = drawSectionHeader(doc, marginX, y, contentW, '4. DIAGNÓSTICO DE FORTALEZAS Y OPORTUNIDADES DE CRECIMIENTO', true);

    // Caja Izquierda: Fortalezas
    doc.setFillColor(240, 253, 244);
    doc.setDrawColor(16, 185, 129);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, y, colW, diagH, 1.8, 1.8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(4, 120, 87);
    doc.text('PRINCIPALES FORTALEZAS (TOP 3)', marginX + 4, y + 5.0);

    let ly = y + 9.2;
    leftItems.forEach((it) => {
      doc.setFillColor(209, 250, 229);
      doc.roundedRect(marginX + 3.5, ly - 2.6, 10.5, 4.6, 1.0, 1.0, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.0);
      doc.setTextColor(4, 120, 87);
      doc.text(it.score, marginX + 8.75, ly + 0.5, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.0);
      doc.setTextColor(...SLATE_DARK);
      doc.text(it.lines, marginX + 15.5, ly + 0.3);
      ly += Math.max(7.2, it.lines.length * 3.1 + 3.2);
    });

    // Caja Derecha: Oportunidades de crecimiento
    const rx = marginX + colW + colGap;
    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(217, 119, 6);
    doc.setLineWidth(0.3);
    doc.roundedRect(rx, y, colW, diagH, 1.8, 1.8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(180, 83, 9);
    doc.text('OPORTUNIDADES DE CRECIMIENTO', rx + 4, y + 5.0);

    let ry = y + 9.2;
    rightItems.forEach((it) => {
      doc.setFillColor(254, 243, 199);
      doc.roundedRect(rx + 3.5, ry - 2.6, 10.5, 4.6, 1.0, 1.0, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.0);
      doc.setTextColor(180, 83, 9);
      doc.text(it.score, rx + 8.75, ry + 0.5, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.0);
      doc.setTextColor(...SLATE_DARK);
      doc.text(it.lines, rx + 15.5, ry + 0.3);
      ry += Math.max(7.2, it.lines.length * 3.1 + 3.2);
    });

    y += diagH + 4.0;

    // Helper encabezado de continuación para páginas adicionales (si hay P1 histórico o P4 comentarios)
    const addTeacherContPage = () => {
      doc.addPage();
      doc.setFillColor(...NAVY);
      doc.rect(0, 0, pageWidth, 13.0, 'F');
      doc.setFillColor(...INDIGO);
      doc.rect(0, 13.0, pageWidth, 1.0, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(255, 255, 255);
      doc.text('INSTITUTO TEOLÓGICO VEC — INFORME DE EVALUACIÓN DOCENTE', marginX, 8.6);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.0);
      doc.setTextColor(199, 210, 254);
      doc.text(teacher.nombreCompleto, pageWidth - marginX, 8.6, { align: 'right' });
      return 17.5;
    };

    // SECCIÓN 5 (P1): COMPARATIVO HISTÓRICO POR RÚBRICA (% DE MEJORA) SI TIENE >= 2 SEMESTRES
    const semGroupsMap = new Map();
    for (const e of evaluations) {
      if (!semGroupsMap.has(e.semestreNum)) {
        semGroupsMap.set(e.semestreNum, { semNum: e.semestreNum, periodo: e.periodo, evals: [] });
      }
      semGroupsMap.get(e.semestreNum).evals.push(e);
    }
    const teacherSems = [...semGroupsMap.values()].sort((a, b) => a.semNum - b.semNum);
    let nextSecNum = 5;

    if (teacherSems.length >= 2) {
      const prevS = teacherSems[0];
      const currS = teacherSems[teacherSems.length - 1];
      const avgDim = (list, d) => {
        const sub = d ? list.filter((x) => x.tipo === d) : list;
        return sub.length ? mean(sub.map((x) => x.promedio)) : null;
      };
      const histRows = dimOrder.map((d) => {
        const a = avgDim(prevS.evals, d);
        const b = avgDim(currS.evals, d);
        const delta = a !== null && b !== null ? b - a : null;
        const pct = a && delta !== null ? (delta / a) * 100 : null;
        return [
          d,
          a !== null ? a.toFixed(2) : '—',
          b !== null ? b.toFixed(2) : '—',
          delta !== null ? `${delta >= 0 ? '+' : ''}${delta.toFixed(2)}` : '—',
          pct !== null ? `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%` : '—',
        ];
      });
      const tA = avgDim(prevS.evals, null);
      const tB = avgDim(currS.evals, null);
      const tD = tA !== null && tB !== null ? tB - tA : null;
      const tP = tA && tD !== null ? (tD / tA) * 100 : null;
      histRows.push([
        'PROMEDIO GENERAL',
        tA !== null ? tA.toFixed(2) : '—',
        tB !== null ? tB.toFixed(2) : '—',
        tD !== null ? `${tD >= 0 ? '+' : ''}${tD.toFixed(2)}` : '—',
        tP !== null ? `${tP >= 0 ? '+' : ''}${tP.toFixed(1)}%` : '—',
      ]);

      if (y + 44 > pageHeight - 15) {
        y = addTeacherContPage();
      }
      y = drawSectionHeader(
        doc,
        marginX,
        y,
        contentW,
        `${nextSecNum}. EVOLUCIÓN HISTÓRICA POR RÚBRICA (${prevS.semNum}° SEM VS. ${currS.semNum}° SEM)`,
        true
      );
      nextSecNum += 1;

      doc.autoTable({
        startY: y,
        margin: { left: marginX, right: marginX },
        head: [['Rúbrica Evaluada', `${prevS.semNum}° Sem (${prevS.periodo})`, `${currS.semNum}° Sem (${currS.periodo})`, 'Variación', '% Mejora']],
        body: histRows,
        theme: 'grid',
        headStyles: { fillColor: NAVY_SOFT, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.4, cellPadding: 1.6 },
        bodyStyles: { fontSize: 7.2, textColor: SLATE_DARK, cellPadding: 1.5, lineColor: BORDER, lineWidth: 0.2 },
        columnStyles: {
          0: { cellWidth: 'auto', fontStyle: 'bold' },
          1: { cellWidth: 28, halign: 'center' },
          2: { cellWidth: 28, halign: 'center', fontStyle: 'bold', textColor: NAVY },
          3: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
          4: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
        },
        didParseCell(data) {
          if (data.section === 'head' && data.column.index >= 1) data.cell.styles.halign = 'center';
          if (data.section === 'body' && data.row.index === histRows.length - 1) {
            data.cell.styles.fillColor = INDIGO_BG;
            data.cell.styles.fontStyle = 'bold';
          }
          if (data.section === 'body' && (data.column.index === 3 || data.column.index === 4)) {
            const raw = String(data.cell.raw || '');
            if (raw.startsWith('+')) data.cell.styles.textColor = [4, 120, 87];
            else if (raw.startsWith('-')) data.cell.styles.textColor = [190, 18, 60];
          }
        },
      });
      y = doc.lastAutoTable.finalY + 3.2;
    }

    // SECCIÓN P4: COMENTARIOS ANÓNIMOS DE ESTUDIANTES (si existen para los cursos evaluados)
    const visibleComments = (comments || []).filter(
      (c) =>
        !selectedCourseKey ||
        selectedCourseKey === 'ALL' ||
        `${c.semestreNum}||${c.materia}` === selectedCourseKey
    );

    if (visibleComments.length > 0) {
      if (y + 34 > pageHeight - 15) {
        y = addTeacherContPage();
      }
      y = drawSectionHeader(
        doc,
        marginX,
        y,
        contentW,
        `${nextSecNum}. COMENTARIOS CUALITATIVOS ANÓNIMOS DE ESTUDIANTES`,
        true
      );
      visibleComments.forEach((c) => {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.4);
        const cLines = doc.splitTextToSize(`"${c.comentario}"`, contentW - 10);
        const cH = 7.4 + cLines.length * 3.2;
        if (y + cH > pageHeight - 16) {
          y = addTeacherContPage();
        }
        const isSug = c.categoria === 'sugerencia';
        doc.setFillColor(...(isSug ? [255, 251, 235] : [240, 253, 250]));
        doc.setDrawColor(...(isSug ? [217, 119, 6] : SERIES_ATTEND));
        doc.setLineWidth(0.25);
        doc.roundedRect(marginX, y, contentW, cH, 1.5, 1.5, 'FD');
        doc.setFillColor(...(isSug ? [217, 119, 6] : SERIES_ATTEND));
        doc.rect(marginX, y, 1.8, cH, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.7);
        doc.setTextColor(...(isSug ? [180, 83, 9] : [15, 118, 110]));
        doc.text(
          `${isSug ? 'SUGERENCIA CONSTRUCTIVA' : 'GRATITUD ESTUDIANTIL'}  ·  ${c.materia} (${c.semestreNum}° Sem)`,
          marginX + 4.5,
          y + 3.8
        );
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.3);
        doc.setTextColor(...SLATE_DARK);
        doc.text(cLines, marginX + 4.5, y + 7.2);
        y += cH + 2.2;
      });
      y += 1.5;
    }

    // PALABRA BÍBLICA PARA MAESTROS
    const biblical = pickTeacherBiblicalWord(avgOverall);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.9);
    const vLines = doc.splitTextToSize(biblical.verse, contentW - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    const nLines = doc.splitTextToSize(biblical.note, contentW - 12);
    const bibBoxH = 11.4 + vLines.length * 3.4 + nLines.length * 3.1;

    if (y + bibBoxH + 22 > pageHeight - 13) {
      y = addTeacherContPage();
    }

    doc.setFillColor(...INDIGO_BG);
    doc.setDrawColor(...INDIGO);
    doc.setLineWidth(0.4);
    doc.roundedRect(marginX, y, contentW, bibBoxH, 2.0, 2.0, 'FD');
    doc.setFillColor(...INDIGO);
    doc.rect(marginX, y, 2.4, bibBoxH, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.7);
    doc.setTextColor(...NAVY);
    doc.text('PALABRA BÍBLICA DE GRATITUD Y ÁNIMO — INSTITUTO TEOLÓGICO VEC', marginX + 6, y + 4.7);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.9);
    doc.setTextColor(...SLATE_DARK);
    doc.text(vLines, marginX + 6, y + 8.8);

    const refY = y + 8.8 + vLines.length * 3.4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...INDIGO);
    doc.text(`— ${biblical.ref}`, marginX + 6, refY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(nLines, marginX + 6, refY + 3.5);

    // FIRMAS OFICIALES ITVEC
    const privateSigs = (await global.ITVEC?.dataService?.fetchPrivateSignatures?.()) || null;
    drawSignaturesBlock(doc, marginX, y + bibBoxH, contentW, pageHeight, privateSigs);

    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p += 1) {
      doc.setPage(p);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.2);
      doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.3);
      doc.setTextColor(...SLATE_MUTED);
      doc.text(
        `Instituto Teológico VEC · Evaluación Docente generada electrónicamente el ${emissionStamp}`,
        marginX,
        pageHeight - 8.5
      );
      doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 8.5, { align: 'right' });
    }

    const safeSlug = teacher.nombreCompleto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '');

    doc.save(`Evaluacion_Docente_ITVEC_${safeSlug}.pdf`);
  }

  ITVEC.pdfGenerator = { generateAcademicPdf, generateFullHistoryPdf, generateTeacherPdf, classifyGrade };
})(window);
