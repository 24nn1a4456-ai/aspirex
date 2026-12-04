'use strict';

const crypto = require('crypto');

const INTERVIEW_TYPES = ['HR', 'Technical', 'Coding', 'Behavioral', 'Mixed'];
const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const AVATAR_GENDERS = ['male', 'female'];
const PERSONALITIES = ['professional', 'friendly', 'strict-corporate'];

/**
 * Normalize track or interviewType input into a canonical interview type.
 */
function normalizeInterviewType(rawType, rawTrack) {
  const val = String(rawType || rawTrack || '').trim().toLowerCase();
  if (val.includes('coding') || val.includes('dsa')) return 'Coding';
  if (val.includes('behav')) return 'Behavioral';
  if (val === 'hr' || val.includes('hr interview')) return 'HR';
  if (val.includes('mixed')) return 'Mixed';
  if (val.includes('technical') || val.includes('core cs') || val.includes('resume') || val.includes('company')) {
    return 'Technical';
  }
  return 'Technical';
}

/**
 * Validate and sanitize session configuration payload.
 */
function validateSessionConfig(body) {
  const errors = [];
  const src = body && typeof body === 'object' ? body : {};

  const track = String(src.track || '').trim();
  const interviewType = normalizeInterviewType(src.interviewType, track);
  const role = String(src.role || '').trim();
  const technology = String(src.technology || src.language || '').trim();
  const experience = String(src.experience || 'Student / Fresher (0-1 Years)').trim();
  const difficulty = DIFFICULTIES.includes(src.difficulty) ? src.difficulty : 'Medium';
  const durationMinutes = Number(src.durationMinutes || 15);
  const numQuestions = Number(src.numQuestions || 4);
  const interviewerGender = src.interviewerGender === 'male' ? 'male' : 'female';
  const interviewerPersonality = PERSONALITIES.includes(src.interviewerPersonality)
    ? src.interviewerPersonality
    : 'professional';

  if (role.length > 120) errors.push('Target job role must be 120 characters or fewer.');
  if (technology.length > 120) errors.push('Technology focus must be 120 characters or fewer.');
  if (!Number.isFinite(durationMinutes) || durationMinutes < 3 || durationMinutes > 90) {
    errors.push('Interview duration must be between 3 and 90 minutes.');
  }
  if (!Number.isFinite(numQuestions) || numQuestions < 2 || numQuestions > 12) {
    errors.push('Target question count must be between 2 and 12.');
  }
  if (src.interviewerGender && !AVATAR_GENDERS.includes(src.interviewerGender)) {
    errors.push('AI interviewer avatar gender must be male or female.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      track: track || `${interviewType} Interview`,
      interviewType,
      role: role || `${interviewType} Candidate`,
      technology: technology || 'General Software Engineering',
      topic: String(src.topic || src.gdFocus || '').trim().slice(0, 140),
      company: String(src.company || '').trim().slice(0, 100),
      language: String(src.language || 'JavaScript').trim().slice(0, 40),
      spokenLanguage: /^[a-z]{2,3}$/i.test(String(src.spokenLanguage || 'en').trim())
        ? String(src.spokenLanguage || 'en').trim().toLowerCase()
        : 'en',
      experience: experience.slice(0, 80),
      difficulty,
      durationMinutes: Math.min(90, Math.max(3, Math.round(durationMinutes))),
      numQuestions: Math.min(12, Math.max(2, Math.round(numQuestions))),
      mode: String(src.mode || 'Live Voice Conversation').trim().slice(0, 80),
      interviewerGender,
      interviewerPersonality,
      speakingSpeed: Math.min(1.2, Math.max(0.8, Number(src.speakingSpeed) || 1))
    }
  };
}

/**
 * Ensure all normalized interview collections exist in the local JSON database.
 */
function ensureInterviewCollections(db) {
  let changed = false;
  const collections = [
    ['interviewSessions', {}],
    ['interviewQuestions', {}],
    ['candidateResponses', {}],
    ['evaluationScores', {}],
    ['interviewReports', {}],
    ['interviews', []]
  ];
  for (const [key, fallback] of collections) {
    const isArr = Array.isArray(fallback);
    if (
      !Object.prototype.hasOwnProperty.call(db, key) ||
      !db[key] ||
      typeof db[key] !== 'object' ||
      Array.isArray(db[key]) !== isArr
    ) {
      db[key] = isArr ? [] : {};
      changed = true;
    }
  }
  return changed;
}

/**
 * Create and persist an InterviewQuestion record.
 */
function recordQuestion(db, session, questionObj, orderIndex) {
  ensureInterviewCollections(db);
  const id = (questionObj && questionObj.id) || 'iq_' + crypto.randomUUID();
  const record = {
    id,
    sessionId: session.id,
    userId: session.userId,
    orderIndex: Number.isFinite(Number(orderIndex)) ? Number(orderIndex) : (session.questionNumber || 1),
    interviewType: questionObj.questionType || session.interviewType || normalizeInterviewType(null, session.track),
    topic: String(questionObj.topic || session.currentTopic || session.track),
    difficulty: String(questionObj.difficulty || session.currentDifficulty || session.difficulty || 'Medium'),
    questionText: String(questionObj.text || questionObj.questionText || ''),
    isFollowUp: Boolean(questionObj.isFollowUp),
    parentQuestionId: questionObj.parentQuestionId || null,
    followUpDepth: Number(questionObj.followUpDepth || 0),
    isCoding: Boolean(questionObj.isCoding || questionObj.starterCode),
    starterCode: questionObj.starterCode || null,
    keywords: Array.isArray(questionObj.keywords) ? questionObj.keywords : [],
    modelAnswer: String(questionObj.modelAnswer || ''),
    askedAt: new Date().toISOString()
  };
  db.interviewQuestions[id] = record;
  return record;
}

/**
 * Create and persist a CandidateResponse record.
 */
function recordCandidateResponse(db, session, questionId, answerText, codeText) {
  ensureInterviewCollections(db);
  const id = 'cr_' + crypto.randomUUID();
  const record = {
    id,
    sessionId: session.id,
    questionId: questionId || null,
    userId: session.userId,
    transcriptText: String(answerText || ''),
    codeText: String(codeText || ''),
    inputMode: session.mode || 'Live Voice Conversation',
    wordCount: String(answerText || '').trim().split(/\s+/).filter(Boolean).length,
    createdAt: new Date().toISOString()
  };
  db.candidateResponses[id] = record;
  return record;
}

/**
 * Create and persist an EvaluationScore record covering all 6 core criteria.
 */
function recordEvaluationScore(db, session, questionId, responseId, evalObj, source) {
  ensureInterviewCollections(db);
  const id = 'ev_' + crypto.randomUUID();
  const record = {
    id,
    sessionId: session.id,
    questionId: questionId || null,
    responseId: responseId || null,
    userId: session.userId,
    technicalCorrectness: Number(evalObj.technicalCorrectness || 0),
    conceptualUnderstanding: Number(evalObj.conceptualUnderstanding || 0),
    communicationClarity: Number(evalObj.communicationClarity || 0),
    relevance: Number(evalObj.relevance || 0),
    problemSolvingAbility: Number(evalObj.problemSolvingAbility || evalObj.logicalExplanation || 0),
    completeness: Number(evalObj.completeness || 0),
    score10: Number(evalObj.score10 || 0),
    score100: Number(evalObj.score100 || 0),
    verdict: String(evalObj.verdict || 'partially_correct'),
    strengths: Array.isArray(evalObj.strengths) ? evalObj.strengths : [],
    weaknesses: Array.isArray(evalObj.weaknesses) ? evalObj.weaknesses : [],
    suggestedImprovedAnswer: String(evalObj.suggestedImprovedAnswer || evalObj.idealAnswer || ''),
    explanation: String(evalObj.explanation || ''),
    recommendedTopics: Array.isArray(evalObj.recommendedTopics) ? evalObj.recommendedTopics : [],
    evaluationSource: String(source || session.provider || 'local-adaptive'),
    createdAt: new Date().toISOString()
  };
  db.evaluationScores[id] = record;
  return record;
}

/**
 * Create and persist an InterviewReport record.
 */
function recordInterviewReport(db, session, report) {
  ensureInterviewCollections(db);
  const id = 'rep_' + crypto.randomUUID();
  const record = {
    id,
    sessionId: session.id,
    userId: session.userId,
    overallScore100: Number(report.overallScore100 || 0),
    overallScore10: Number(report.overallScore10 || 0),
    grade: String(report.grade || ''),
    categoryWisePerformance: report.categoryWisePerformance || {},
    topicWisePerformance: Array.isArray(report.topicWisePerformance) ? report.topicWisePerformance : [],
    questionEvaluations: Array.isArray(report.questionByQuestion) ? report.questionByQuestion : [],
    strengths: Array.isArray(report.strengths) ? report.strengths : [],
    weaknesses: Array.isArray(report.weaknesses) ? report.weaknesses : [],
    suggestedImprovedAnswers: Array.isArray(report.suggestedImprovedAnswers) ? report.suggestedImprovedAnswers : [],
    recommendedLearningTopics: Array.isArray(report.recommendedLearningTopics) ? report.recommendedLearningTopics : [],
    practiceRoadmap: report.practiceRoadmap || null,
    predictions: report.predictions || null,
    durationUsedSec: Number(report.durationUsedSec || 0),
    generatedAt: report.generatedAt || new Date().toISOString()
  };
  db.interviewReports[id] = record;
  return record;
}

/**
 * Prune old normalized records per user to keep local JSON database bounded.
 */
function pruneUserInterviewData(db, userId, keepSessions = 40) {
  ensureInterviewCollections(db);
  const userSessions = Object.values(db.interviewSessions)
    .filter(s => s && s.userId === userId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  if (userSessions.length <= keepSessions) return;
  const expiredIds = new Set(userSessions.slice(keepSessions).map(s => s.id));
  for (const sid of expiredIds) {
    delete db.interviewSessions[sid];
  }
  for (const col of ['interviewQuestions', 'candidateResponses', 'evaluationScores', 'interviewReports']) {
    for (const [recId, rec] of Object.entries(db[col])) {
      if (rec && expiredIds.has(rec.sessionId)) {
        delete db[col][recId];
      }
    }
  }
}

module.exports = {
  INTERVIEW_TYPES,
  DIFFICULTIES,
  AVATAR_GENDERS,
  PERSONALITIES,
  normalizeInterviewType,
  validateSessionConfig,
  ensureInterviewCollections,
  recordQuestion,
  recordCandidateResponse,
  recordEvaluationScore,
  recordInterviewReport,
  pruneUserInterviewData
};
