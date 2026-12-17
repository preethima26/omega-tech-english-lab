/**
 * Omega Tech English Lab — Ability Scoring, CEFR Band, Schedule & Analytics Engine
 *
 * ABILITY BAND FORMULA (documented):
 * Each learner has 6 skill dimensions (0–100):
 *   1. Pronunciation (25%): mean accuracyPct across 'say' and 'role' attempts.
 *   2. Fluency       (20%): composite of WPM attainment vs category target (70% weight,
 *                           capped at 100) minus filler penalty (30% weight, -5 pts per
 *                           filler/min above 1/min), computed from 'talk' & voice-lab attempts.
 *   3. Grammar       (15%): mean score across 'mcq' and 'build' attempts.
 *   4. Vocabulary    (15%): mean score across 'match' and 'sort' attempts.
 *   5. Listening     (10%): mean score across 'pairs' (minimal-pair listening) attempts.
 *   6. Conversation  (15%): mean score across 'role' (voice role-play) attempts.
 *
 * Combined Ability Score = weighted average of available skills (re-normalized if a skill
 * has no attempts yet).
 *
 * CEFR-Style Ability Bands:
 *   0  – 39  → Beginner (A1)
 *   40 – 54  → Elementary (A2)
 *   55 – 69  → Intermediate (B1)
 *   70 – 84  → Upper-Intermediate (B2)
 *   85 – 100 → Advanced (C1)
 */
(function (global) {
  'use strict';

  const WEIGHTS = {
    pronunciation: 0.25,
    fluency: 0.20,
    grammar: 0.15,
    vocabulary: 0.15,
    listening: 0.10,
    conversation: 0.15
  };

  const WPM_TARGETS = {
    'grade1-3': 45,
    'grade4-6': 70,
    'grade7-12': 100,
    'college': 120,
    'pro': 135
  };

  const BANDS = [
    { min: 85, label: 'Advanced',           cefr: 'C1', code: 'Advanced (C1)',           color: '#15803d', bg: '#dcfce7' },
    { min: 70, label: 'Upper-Intermediate', cefr: 'B2', code: 'Upper-Intermediate (B2)', color: '#0f766e', bg: '#ccfbf1' },
    { min: 55, label: 'Intermediate',       cefr: 'B1', code: 'Intermediate (B1)',       color: '#5b21b6', bg: '#ede9fe' },
    { min: 40, label: 'Elementary',         cefr: 'A2', code: 'Elementary (A2)',         color: '#b45309', bg: '#fef3c7' },
    { min: 0,  label: 'Beginner',           cefr: 'A1', code: 'Beginner (A1)',           color: '#b91c1c', bg: '#fee2e2' }
  ];

  const mean = arr => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;
  const meanFloat = arr => arr.length ? +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1) : null;

  function bandForScore(score) {
    const s = Number.isFinite(score) ? score : 0;
    return BANDS.find(b => s >= b.min) || BANDS[BANDS.length - 1];
  }

  function fluencyFromAttempt(a, category) {
    const target = WPM_TARGETS[category] || 90;
    const wpm = Number(a.wpm) || 0;
    const durMin = Math.max(0.15, (Number(a.durationSec) || 30) / 60);
    const fpm = (Number(a.fillerCount) || 0) / durMin;
    const wpmScore = Math.min(100, Math.round((wpm / target) * 100));
    const fillerScore = Math.max(0, Math.min(100, Math.round(100 - Math.max(0, fpm - 1) * 10)));
    return Math.round(wpmScore * 0.7 + fillerScore * 0.3);
  }

  /**
   * Compute expected day number for a batch given its startDate.
   * Schedule: 6 sessions/week for weeks 1–5 (days 1–30), 5 sessions/week for weeks 6–8 (days 31–45).
   */
  function expectedDayForBatch(batch, now = new Date()) {
    if (!batch || !batch.startDate) return 1;
    const start = new Date(batch.startDate);
    const diffDays = Math.floor((now - start) / 86400000);
    if (diffDays <= 0) return 1;
    const weeks = Math.floor(diffDays / 7);
    const rem = diffDays % 7;
    let sessions = 0;
    for (let w = 0; w < weeks; w++) {
      sessions += (w < 5 ? 6 : 5);
    }
    const perWeek = weeks < 5 ? 6 : 5;
    sessions += Math.min(perWeek, rem + 1);
    return Math.max(1, Math.min(45, sessions));
  }

  /**
   * Compute full learner metrics from student doc + days map + attempts array.
   */
  function computeLearnerMetrics(student, dayProgressMap, attempts, batch, now = new Date()) {
    const days = dayProgressMap || {};
    const atts = (attempts || []).slice().sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    const cat = (student && student.category) || (batch && batch.category) || 'grade4-6';

    const pronArr = [];
    const fluArr = [];
    const wpmArr = [];
    const fpmArr = [];
    const gramArr = [];
    const vocabArr = [];
    const listArr = [];
    const convArr = [];

    atts.forEach(a => {
      const t = a.activityType;
      const sc = Number(a.score);
      if (t === 'say' || t === 'voice_read' || t === 'voice_shadow') {
        if (Number.isFinite(a.accuracyPct)) pronArr.push(a.accuracyPct);
        else if (Number.isFinite(sc)) pronArr.push(sc);
      }
      if (t === 'role') {
        if (Number.isFinite(sc)) convArr.push(sc);
        if (Number.isFinite(a.accuracyPct)) pronArr.push(a.accuracyPct);
      }
      if (t === 'talk' || t === 'voice_jam') {
        if (Number.isFinite(a.wpm) && a.wpm > 0) {
          wpmArr.push(a.wpm);
          const durMin = Math.max(0.15, (Number(a.durationSec) || 30) / 60);
          fpmArr.push((Number(a.fillerCount) || 0) / durMin);
          fluArr.push(fluencyFromAttempt(a, cat));
        } else if (Number.isFinite(sc)) {
          fluArr.push(sc);
        }
      }
      if (t === 'mcq' || t === 'build') {
        if (Number.isFinite(sc)) gramArr.push(sc);
      }
      if (t === 'match' || t === 'sort') {
        if (Number.isFinite(sc)) vocabArr.push(sc);
      }
      if (t === 'pairs') {
        if (Number.isFinite(sc)) listArr.push(sc);
      }
    });

    const skills = {
      pronunciation: mean(pronArr) ?? 0,
      fluency: mean(fluArr) ?? 0,
      grammar: mean(gramArr) ?? 0,
      vocabulary: mean(vocabArr) ?? 0,
      listening: mean(listArr) ?? 0,
      conversation: mean(convArr) ?? 0
    };

    const present = [
      ['pronunciation', pronArr.length > 0],
      ['fluency', fluArr.length > 0],
      ['grammar', gramArr.length > 0],
      ['vocabulary', vocabArr.length > 0],
      ['listening', listArr.length > 0],
      ['conversation', convArr.length > 0]
    ];

    let wSum = 0, sSum = 0;
    present.forEach(([k, has]) => {
      if (has) {
        wSum += WEIGHTS[k];
        sSum += skills[k] * WEIGHTS[k];
      }
    });
    const combinedScore = wSum > 0 ? Math.round(sSum / wSum) : 0;
    const band = bandForScore(combinedScore);

    // Day stats
    const dayKeys = Object.keys(days).map(Number).filter(n => n >= 1 && n <= 45);
    const doneDays = dayKeys.filter(k => days[k] && (days[k].status === 'completed' || days[k].done));
    const daysDone = doneDays.length;
    const pctComplete = Math.round((daysDone / 45) * 100);
    const stars = dayKeys.reduce((sum, k) => sum + (Number(days[k].stars) || 0), 0);
    const practiceTasksDone = dayKeys.filter(k => days[k] && days[k].practiceTaskDone).length;
    const currentDay = (() => {
      for (let i = 1; i <= 45; i++) {
        if (!days[i] || (days[i].status !== 'completed' && !days[i].done)) return i;
      }
      return 45;
    })();

    // Last active
    let lastActiveTs = student && student.lastActive ? new Date(student.lastActive).getTime() : 0;
    atts.forEach(a => {
      const ts = new Date(a.timestamp).getTime();
      if (ts > lastActiveTs) lastActiveTs = ts;
    });
    doneDays.forEach(k => {
      if (days[k].completedAt) {
        const ts = new Date(days[k].completedAt).getTime();
        if (ts > lastActiveTs) lastActiveTs = ts;
      }
    });
    const lastActive = lastActiveTs ? new Date(lastActiveTs).toISOString() : null;
    const inactiveDays = lastActiveTs ? Math.floor((now.getTime() - lastActiveTs) / 86400000) : 999;

    // Baseline (Day 1) vs Latest (last 5 attempts or specific milestone day)
    const day1Atts = atts.filter(a => Number(a.day) === 1);
    const summarizeSlice = slice => {
      const p = slice.filter(a => ['say', 'role'].includes(a.activityType) && Number.isFinite(a.accuracyPct)).map(a => a.accuracyPct);
      const w = slice.filter(a => a.activityType === 'talk' && Number.isFinite(a.wpm) && a.wpm > 0).map(a => a.wpm);
      const f = slice.filter(a => a.activityType === 'talk' && Number.isFinite(a.fillerCount)).map(a => {
        const dm = Math.max(0.15, (Number(a.durationSec) || 30) / 60);
        return a.fillerCount / dm;
      });
      const q = slice.filter(a => ['mcq', 'build'].includes(a.activityType) && Number.isFinite(a.score)).map(a => a.score);
      return {
        accuracy: mean(p),
        wpm: mean(w),
        fillersPerMin: meanFloat(f),
        quiz: mean(q)
      };
    };

    const baseline = summarizeSlice(day1Atts);
    const nonDay1 = atts.filter(a => Number(a.day) > 1);
    const latestSlice = nonDay1.length ? nonDay1.slice(-12) : atts.slice(-12);
    const latest = summarizeSlice(latestSlice);

    // Falling scores detection: compare last 5 attempts avg vs previous 5 attempts avg
    const scoredAtts = atts.filter(a => Number.isFinite(a.score));
    let fallingScores = false;
    if (scoredAtts.length >= 6) {
      const recent5 = mean(scoredAtts.slice(-3).map(a => a.score));
      const prev5 = mean(scoredAtts.slice(-6, -3).map(a => a.score));
      if (prev5 !== null && recent5 !== null && (prev5 - recent5) >= 15) {
        fallingScores = true;
      }
    }

    // Schedule behind check
    const expectedDay = expectedDayForBatch(batch, now);
    const daysBehind = Math.max(0, expectedDay - daysDone);

    // Needs attention reasons
    const attentionReasons = [];
    if (inactiveDays >= 3) attentionReasons.push(`Inactive ${inactiveDays === 999 ? 'since join' : inactiveDays + ' days'}`);
    if (pronArr.length > 0 && skills.pronunciation < 60) attentionReasons.push(`Pronunciation ${skills.pronunciation}% (<60%)`);
    if (daysBehind > 3) attentionReasons.push(`${daysBehind} days behind schedule`);
    if (fallingScores) attentionReasons.push('Falling recent scores');

    // Weak areas: 5 most-missed words & question types
    const missedWords = {};
    const typeScores = {};
    atts.forEach(a => {
      if (a.activityType) {
        typeScores[a.activityType] = typeScores[a.activityType] || [];
        if (Number.isFinite(a.score)) typeScores[a.activityType].push(a.score);
      }
      if ((a.activityType === 'say' || a.activityType === 'role') && a.itemText && a.transcript) {
        const tWords = String(a.itemText).toLowerCase().replace(/[^a-z' ]+/g, ' ').split(/\s+/).filter(w => w.length > 2);
        const sSet = new Set(String(a.transcript).toLowerCase().replace(/[^a-z' ]+/g, ' ').split(/\s+/).filter(Boolean));
        tWords.forEach(w => {
          if (!sSet.has(w)) missedWords[w] = (missedWords[w] || 0) + 1;
        });
      }
    });
    const topMissedWords = Object.entries(missedWords)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([word, count]) => ({ word, count }));

    const weakQuestionTypes = Object.entries(typeScores)
      .map(([type, arr]) => ({ type, avg: mean(arr) ?? 0, count: arr.length }))
      .sort((a, b) => a.avg - b.avg)
      .slice(0, 5);

    return {
      skills,
      combinedScore,
      band,
      currentDay,
      daysDone,
      pctComplete,
      stars,
      practiceTasksDone,
      pronunciationPct: mean(pronArr),
      wpm: mean(wpmArr),
      fillersPerMin: meanFloat(fpmArr),
      grammarPct: mean(gramArr),
      listeningPct: mean(listArr),
      conversationPct: mean(convArr),
      streak: (student && student.streak) || 0,
      lastActive,
      inactiveDays,
      expectedDay,
      daysBehind,
      fallingScores,
      needsAttention: attentionReasons.length > 0,
      attentionReasons,
      baseline,
      latest,
      topMissedWords,
      weakQuestionTypes,
      summarizeDay: dayNum => summarizeSlice(atts.filter(a => Number(a.day) === Number(dayNum)))
    };
  }

  /**
   * Cell status helper for Batch View table ('green' | 'amber' | 'red')
   */
  function cellStatus(metric, value, extra) {
    if (value === null || value === undefined || value === '—') return '';
    if (metric === 'pct') return value >= 75 ? 'green' : value >= 60 ? 'amber' : 'red';
    if (metric === 'daysBehind') return value <= 1 ? 'green' : value <= 3 ? 'amber' : 'red';
    if (metric === 'inactiveDays') return value <= 1 ? 'green' : value <= 2 ? 'amber' : 'red';
    if (metric === 'fpm') return value <= 2 ? 'green' : value <= 4 ? 'amber' : 'red';
    if (metric === 'wpm') {
      const target = WPM_TARGETS[extra] || 90;
      return value >= target * 0.85 ? 'green' : value >= target * 0.6 ? 'amber' : 'red';
    }
    return '';
  }

  /**
   * Auto-map grade or profession string to one of the 5 category keys
   */
  function mapGradeToCategory(gradeOrProf) {
    const v = String(gradeOrProf || '').toLowerCase().trim();
    if (/^(1|2|3|grade\s*[1-3]|class\s*[1-3])$/.test(v)) return 'grade1-3';
    if (/^(4|5|6|grade\s*[4-6]|class\s*[4-6])$/.test(v)) return 'grade4-6';
    if (/^(7|8|9|10|11|12|grade\s*(7|8|9|10|11|12)|class\s*(7|8|9|10|11|12))$/.test(v)) return 'grade7-12';
    if (/college|ug|pg|university|degree/.test(v)) return 'college';
    return 'pro';
  }

  const OMEGA_SCORING = {
    WEIGHTS,
    WPM_TARGETS,
    BANDS,
    bandForScore,
    fluencyFromAttempt,
    expectedDayForBatch,
    computeLearnerMetrics,
    cellStatus,
    mapGradeToCategory
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = OMEGA_SCORING;
  } else {
    global.OMEGA_SCORING = OMEGA_SCORING;
  }
})(typeof window !== 'undefined' ? window : globalThis);
