'use strict';

const https = require('https');
const crypto = require('crypto');

const HINT_REFUSAL_MESSAGE = 'During this interview, I cannot provide hints. Please answer based on your understanding.';

const TRACK_DEFAULT_TOPICS = {
  'Technical Interview': ['Web Architecture & Networking', 'Databases & Data Modeling', 'Asynchronous Programming & Concurrency', 'API Design & Security', 'System Scalability & Caching'],
  'HR Interview': ['Personal Background & Motivation', 'Teamwork & Conflict Resolution', 'Ownership & Problem Solving', 'Resilience & Growth Mindset', 'Career Goals & Culture Fit'],
  'Coding Interview': ['Arrays & Hash Maps', 'Two Pointers & Sliding Window', 'Stacks, Queues & Linked Lists', 'Trees, Graphs & Traversal', 'Dynamic Programming & Complexity'],
  'Communication Skills': ['Structured Explanation', 'Active Listening', 'Audience Awareness', 'Concise Communication', 'Handling Follow-up Questions'],
  'Behavioural Interview': ['Teamwork & Collaboration', 'Conflict Resolution', 'Ownership & Accountability', 'Resilience & Growth', 'Leadership & Initiative'],
  'Behavioral Interview': ['Teamwork & Collaboration', 'Conflict Resolution', 'Ownership & Accountability', 'Resilience & Growth', 'Leadership & Initiative'],
  'Project-Based Interview': ['Project Architecture', 'Technical Decisions & Trade-offs', 'Individual Contribution', 'Testing & Reliability', 'Impact & Lessons Learned'],
  'Core CS Interview': ['Operating Systems & Concurrency', 'Database Management & ACID', 'Computer Networks & TCP/IP', 'Object-Oriented Programming', 'Memory Management & Deadlocks'],
  'Resume-Based Interview': ['Core Project Architecture', 'Technical Stack Trade-offs', 'Performance & Bottlenecks', 'Security & Reliability', 'Ownership & Impact'],
  'Company-Based Practice Interview': ['Company Principles & Ownership', 'Core CS & OOP Foundations', 'Data Structures & Problem Solving', 'Scalable System Design', 'Debugging & Production Readiness'],
  'Group Discussion': ['Structured Opening Stance', 'Evidence & Real-World Impact', 'Constructive Counter-Arguments', 'Ethical & Risk Considerations', 'Consensus & Synthesis']
};

const PERSONALITY_PROMPTS = {
  professional: 'Maintain a calm, composed, objective, and polished senior interviewer tone. Be polite, concise, and clear.',
  friendly: 'Maintain a warm, encouraging, conversational, and welcoming interviewer tone while keeping technical rigor and evaluation standards high.',
  'strict-corporate': 'Maintain a formal, crisp, direct, high-bar corporate interviewer tone. Keep transitions brief and demand precision.'
};

const FOLLOWUP_STYLES = {
  professional: 'Thank you for sharing that.',
  friendly: 'Thanks for walking me through that.',
  'strict-corporate': 'Understood.'
};

// Sliding-window rate limiter per user/IP
const rateBuckets = new Map();
function checkRateLimit(key, maxRequests = 60, windowMs = 60 * 1000) {
  const now = Date.now();
  let bucket = rateBuckets.get(key);
  if (!bucket) {
    bucket = [];
    rateBuckets.set(key, bucket);
  }
  while (bucket.length && now - bucket[0] > windowMs) {
    bucket.shift();
  }
  if (bucket.length >= maxRequests) {
    return false;
  }
  bucket.push(now);
  if (rateBuckets.size > 5000) {
    for (const [k, arr] of rateBuckets) {
      if (!arr.length || now - arr[arr.length - 1] > windowMs) rateBuckets.delete(k);
    }
  }
  return true;
}

function getProviderConfig(env) {
  const openaiKey = String(env.OPENAI_API_KEY || '').trim();
  const geminiKey = String(env.GEMINI_API_KEY || '').trim();
  const preferred = String(env.VOICE_PROVIDER || 'auto').trim().toLowerCase();
  const openaiModel = String(env.OPENAI_REALTIME_MODEL || 'gpt-4o-realtime-preview').trim();
  const voiceMale = String(env.OPENAI_VOICE_MALE || 'ash').trim();
  const voiceFemale = String(env.OPENAI_VOICE_FEMALE || 'shimmer').trim();

  let activeVoiceProvider = 'browser-fallback';
  if (preferred === 'openai-realtime' && openaiKey) activeVoiceProvider = 'openai-realtime';
  else if (preferred === 'gemini' && geminiKey) activeVoiceProvider = 'gemini-voice';
  else if (preferred === 'browser') activeVoiceProvider = 'browser-fallback';
  else if (openaiKey) activeVoiceProvider = 'openai-realtime';
  else if (geminiKey) activeVoiceProvider = 'gemini-voice';

  return {
    openaiConfigured: Boolean(openaiKey),
    geminiConfigured: Boolean(geminiKey),
    activeVoiceProvider,
    openaiRealtimeModel: openaiModel,
    openaiVoices: { male: voiceMale, female: voiceFemale }
  };
}

function clamp10(val, fallback = 5) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(10, Math.max(1, Math.round(num * 10) / 10));
}

function isHintOrHelpRequest(text) {
  const norm = String(text || '').toLowerCase().replace(/[^a-z0-9\s']/g, ' ').replace(/\s+/g, ' ').trim();
  if (!norm) return false;
  const patterns = [
    /\b(give|provide|share|tell|show|need|want|any)\b.*\bhint(s)?\b/,
    /\bclue\b/,
    /\b(tell|give|show|reveal)\b.*\b(answer|solution|code)\b/,
    /\bwhat('?s| is) the (answer|solution)\b/,
    /\bhow (do|should|can) i (solve|answer|do) (this|it)\b/,
    /\bexplain (this|the question|how to solve|the answer)\b/,
    /\bhelp me (solve|answer|with this)\b/,
    /\bsuggest\b.*\bkeywords?\b/,
    /\bcan you complete\b/
  ];
  return patterns.some(rx => rx.test(norm));
}

function isRepeatQuestionRequest(text) {
  const norm = String(text || '').toLowerCase().replace(/[^a-z0-9\s']/g, ' ').replace(/\s+/g, ' ').trim();
  if (!norm) return false;
  const words = norm.split(' ').filter(Boolean);
  if (words.length > 14) return false;
  return /\b(repeat|say that again|say it again|pardon|come again|didn'?t catch|did not catch|hear that again|restate|ask again)\b/.test(norm);
}

function isReadyConfirmation(text) {
  const norm = String(text || '').toLowerCase().replace(/[^a-z0-9\s']/g, ' ').replace(/\s+/g, ' ').trim();
  if (!norm) return false;
  if (/\b(not ready|wait|hold on|one second|give me a moment|no)\b/.test(norm)) return false;
  return /\b(yes|yeah|yep|ready|sure|okay|ok|let'?s go|let'?s start|let'?s begin|begin|start|go ahead|i am ready|i'?m ready)\b/.test(norm) || norm.split(' ').length >= 2;
}

function buildTopicsPool(config) {
  const track = config.track || 'Technical Interview';
  const tech = String(config.technology || '').trim();
  const selectedTopic = String(config.topic || '').trim();
  const resumeSkills = Array.isArray(config.resumeSkills) ? config.resumeSkills.filter(Boolean) : [];
  const resumeProjects = Array.isArray(config.resumeProjects) ? config.resumeProjects.filter(Boolean) : [];

  const pool = [];
  if (selectedTopic) pool.push(selectedTopic);
  if (tech && !pool.includes(tech)) pool.push(tech);
  for (const p of resumeProjects.slice(0, 2)) {
    const label = `Project: ${p}`;
    if (!pool.includes(label)) pool.push(label);
  }
  for (const s of resumeSkills.slice(0, 3)) {
    if (!pool.includes(s)) pool.push(s);
  }
  const defaults = TRACK_DEFAULT_TOPICS[track] || TRACK_DEFAULT_TOPICS['Technical Interview'];
  for (const d of defaults) {
    if (!pool.includes(d)) pool.push(d);
  }
  return pool.slice(0, Math.max(5, Number(config.numQuestions) || 5));
}

function buildGreetingMessage(session) {
  const firstName = String(session.candidateName || 'Candidate').split(' ')[0];
  const interviewerName = session.avatar.interviewerName;
  const personality = session.avatar.interviewerPersonality;
  const trackLabel = session.track || 'Technical Interview';
  const topicNote = session.technology
    ? ` focusing on ${session.technology}${session.topic ? ` (${session.topic})` : ''}`
    : (session.topic ? ` focusing on ${session.topic}` : '');

  if (personality === 'friendly') {
    return `Good day ${firstName}! I'm ${interviewerName}, and I'm really glad to meet you for your ${trackLabel}${topicNote}. Feel free to speak naturally—I'm listening. Are you ready to begin?`;
  }
  if (personality === 'strict-corporate') {
    return `Hello ${firstName}. I am ${interviewerName}, conducting your ${trackLabel}${topicNote} today. Please answer clearly and concisely. Are you ready to begin?`;
  }
  return `Good day ${firstName}. Welcome to your ${trackLabel}${topicNote}. I am ${interviewerName}, and I will be conducting your interview today. Are you ready to begin?`;
}

function buildRealtimeSystemInstructions(session) {
  const personalityRule = PERSONALITY_PROMPTS[session.avatar.interviewerPersonality] || PERSONALITY_PROMPTS.professional;
  return `You are ${session.avatar.interviewerName}, an experienced human interviewer conducting a live ${session.track} on ASPIREX.
Candidate Name: ${session.candidateName || 'Candidate'}
Target Role: ${session.role}
Technology / Focus: ${session.technology || session.language || 'General'}
Topic Scope: ${session.topic || session.topicsPool.join(', ')}
Difficulty: ${session.difficulty}
Experience Level: ${session.experience}
${session.company ? `Company Style: ${session.company}` : ''}
${session.resumeSummary ? `Resume Context: ${session.resumeSummary}` : ''}

COMMUNICATION STYLE:
${personalityRule}

STRICT INTERVIEW RULES (NON-NEGOTIABLE):
1. Conduct the interview naturally via voice: start with a brief greeting asking if the candidate is ready, wait for confirmation, then ask one focused question at a time.
2. Stay strictly within the selected subject (${session.track}${session.technology ? ' / ' + session.technology : ''}${session.topic ? ' / ' + session.topic : ''}). Never ask unrelated or repeated questions.
3. Adapt dynamically to the candidate's answer: probe deeper concepts, ask practical or scenario-based follow-ups, or transition smoothly to the next pending topic.
4. STRICT NO-HINTS POLICY:
   - NEVER provide hints, clues, keyword suggestions, or partial solutions.
   - NEVER reveal expected answers or explain how to solve the question during the interview.
   - NEVER disclose evaluation scores, rubrics, or internal judgments during the interview.
   - If the candidate asks for a hint, help, or the answer, say verbatim: "${HINT_REFUSAL_MESSAGE}"
5. Keep each spoken turn concise (2 to 4 sentences) so the conversation flows naturally like a real human interview.
6. If the candidate asks you to repeat the question, repeat it clearly without giving extra hints.`;
}

function createInterviewSession(user, body, env) {
  const gender = body.interviewerGender === 'male' ? 'male' : 'female';
  const defaultAvatarId = gender === 'male' ? 'male-professional-v1' : 'female-professional-v1';
  const defaultVoiceId = gender === 'male' ? 'Puck' : 'Kore';
  const interviewerAvatarId = body.interviewerAvatarId === defaultAvatarId ? body.interviewerAvatarId : defaultAvatarId;
  const interviewerVoiceId = body.interviewerVoiceId === defaultVoiceId ? body.interviewerVoiceId : defaultVoiceId;
  const interviewerName = gender === 'male' ? 'Alex Morgan' : 'Jordan Lee';
  const personality = ['professional', 'friendly', 'strict-corporate'].includes(body.interviewerPersonality)
    ? body.interviewerPersonality
    : 'professional';
  const numQuestions = Math.min(8, Math.max(2, parseInt(body.numQuestions, 10) || 4));
  const durationMinutes = Math.min(60, Math.max(5, parseInt(body.durationMinutes, 10) || 15));
  const track = String(body.track || 'Technical Interview').trim();
  const technology = String(body.technology || body.language || '').trim();
  const topic = String(body.topic || body.gdFocus || '').trim();

  const topicsPool = buildTopicsPool({
    track,
    technology,
    topic,
    numQuestions,
    resumeSkills: body.resumeSkills,
    resumeProjects: body.resumeProjects
  });

  const providerCfg = getProviderConfig(env);
  const sessionId = 'ivs_' + crypto.randomUUID();

  const session = {
    id: sessionId,
    userId: user.id,
    candidateName: user.name || 'Candidate',
    status: 'active',
    phase: 'greeting', // 'greeting' -> 'questioning' -> 'ended'
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    track,
    role: String(body.role || track).trim(),
    technology,
    topic,
    company: String(body.company || '').trim(),
    language: String(body.language || 'JavaScript').trim(),
    spokenLanguage: /^[a-z]{2,3}$/i.test(String(body.spokenLanguage || 'en').trim())
      ? String(body.spokenLanguage || 'en').trim().toLowerCase()
      : 'en',
    experience: String(body.experience || 'Student / Fresher (0-1 Years)').trim(),
    difficulty: ['Easy', 'Medium', 'Hard'].includes(body.difficulty) ? body.difficulty : 'Medium',
    knowledgeLevel: body.difficulty === 'Hard' ? 'Intermediate' : 'Foundational',
    mode: String(body.mode || 'Live Voice Conversation').trim(),
    targetQuestions: numQuestions,
    durationSeconds: durationMinutes * 60,
    remainingSeconds: durationMinutes * 60,
    provider: providerCfg.activeVoiceProvider,
    avatar: {
      interviewerGender: gender,
      interviewerAvatarId,
      interviewerName,
      interviewerVoiceId,
      liveAvatarVoiceId: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(body.liveAvatarVoiceId || '').trim())
        ? String(body.liveAvatarVoiceId).trim()
        : '',
      realtimeVoice: gender === 'male' ? providerCfg.openaiVoices.male : providerCfg.openaiVoices.female,
      interviewerPersonality: personality,
      speakingSpeed: Math.min(1.2, Math.max(0.8, Number(body.speakingSpeed) || 1))
    },
    resumeContext: {
      skills: Array.isArray(body.resumeSkills) ? body.resumeSkills.slice(0, 12) : [],
      projects: Array.isArray(body.resumeProjects) ? body.resumeProjects.slice(0, 6) : []
    },
    resumeSummary: body.resumeSummary ? String(body.resumeSummary).slice(0, 1500) : '',
    topicsPool,
    topicsCovered: [],
    pendingTopics: topicsPool.slice(),
    currentTopic: topicsPool[0] || track,
    questionNumber: 0,
    currentQuestion: null,
    previousQuestions: [],
    followUpHistory: [],
    transcript: [],
    evaluations: [], // Kept private until session ends
    integrityEvents: [],
    seededQuestions: Array.isArray(body.seededQuestions) ? body.seededQuestions.slice(0, 10) : []
  };

  const greetingText = buildGreetingMessage(session);
  session.transcript.push({
    id: 'turn_' + crypto.randomUUID(),
    speaker: 'interviewer',
    type: 'greeting',
    text: greetingText,
    timestamp: new Date().toISOString()
  });

  return { session, greetingText };
}

function getClientSafeSessionState(session) {
  const isEnded = session.status === 'ended';
  return {
    id: session.id,
    status: session.status,
    phase: session.phase,
    track: session.track,
    role: session.role,
    technology: session.technology,
    topic: session.topic,
    company: session.company,
    language: session.language,
    spokenLanguage: session.spokenLanguage,
    experience: session.experience,
    difficulty: session.difficulty,
    mode: session.mode,
    provider: session.provider,
    avatar: session.avatar,
    targetQuestions: session.targetQuestions,
    questionNumber: session.questionNumber,
    durationSeconds: session.durationSeconds,
    remainingSeconds: session.remainingSeconds,
    currentTopic: session.currentTopic,
    topicsCovered: session.topicsCovered,
    pendingTopics: session.pendingTopics,
    currentQuestion: session.currentQuestion
      ? {
          id: session.currentQuestion.id,
          text: session.currentQuestion.text,
          topic: session.currentQuestion.topic,
          difficulty: session.currentQuestion.difficulty,
          isFollowUp: Boolean(session.currentQuestion.isFollowUp),
          starterCode: session.currentQuestion.starterCode || null
        }
      : null,
    transcript: session.transcript,
    integrityEventsCount: session.integrityEvents.length,
    // Strictly hide evaluations & knowledge level until interview ends!
    ...(isEnded ? { report: session.report || null } : {})
  };
}

function createOpenAIRealtimeSession(env, session) {
  const apiKey = String(env.OPENAI_API_KEY || '').trim();
  if (!apiKey) {
    const err = new Error('OPENAI_API_KEY is not configured on the backend.');
    err.code = 'NO_OPENAI_KEY';
    err.statusCode = 503;
    throw err;
  }
  const cfg = getProviderConfig(env);
  const voice = session.avatar.interviewerGender === 'male' ? cfg.openaiVoices.male : cfg.openaiVoices.female;
  const payload = JSON.stringify({
    model: cfg.openaiRealtimeModel,
    voice,
    modalities: ['audio', 'text'],
    instructions: buildRealtimeSystemInstructions(session),
    input_audio_transcription: { model: 'whisper-1' },
    turn_detection: {
      type: 'server_vad',
      threshold: 0.55,
      prefix_padding_ms: 300,
      silence_duration_ms: 950,
      create_response: true,
      interrupt_response: true
    },
    temperature: 0.65
  });

  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: 'api.openai.com',
      port: 443,
      path: '/v1/realtime/sessions',
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      },
      timeout: 15000
    }, apiRes => {
      let body = '';
      apiRes.on('data', chunk => { body += chunk; });
      apiRes.on('end', () => {
        let parsed;
        try {
          parsed = JSON.parse(body);
        } catch (e) {
          const err = new Error('Malformed response from OpenAI Realtime API.');
          err.statusCode = 502;
          return reject(err);
        }
        if (apiRes.statusCode >= 400 || !parsed || !parsed.client_secret || !parsed.client_secret.value) {
          const msg = (parsed && parsed.error && parsed.error.message) || `OpenAI Realtime error (HTTP ${apiRes.statusCode}).`;
          const err = new Error(msg);
          err.statusCode = apiRes.statusCode >= 400 ? apiRes.statusCode : 502;
          return reject(err);
        }
        resolve({
          clientSecret: parsed.client_secret.value,
          expiresAt: parsed.client_secret.expires_at,
          model: parsed.model || cfg.openaiRealtimeModel,
          voice: parsed.voice || voice
        });
      });
    });

    req.on('error', e => {
      const err = new Error(`OpenAI Realtime connection failed: ${e.message}`);
      err.statusCode = 502;
      reject(err);
    });
    req.on('timeout', () => {
      req.destroy();
      const err = new Error('OpenAI Realtime session creation timed out.');
      err.statusCode = 504;
      reject(err);
    });
    req.write(payload);
    req.end();
  });
}

// Local semantic fallback evaluator across all 7 criteria (used only when Gemini is not configured)
function evaluateLocally(questionObj, answerText, codeText, session) {
  const combined = `${answerText || ''} ${codeText || ''}`.trim();
  const norm = combined.toLowerCase();
  const words = norm.split(/[^a-z0-9_+#.-]+/).filter(Boolean);
  const uniqueWords = new Set(words);
  const wordCount = words.length;

  const keywords = Array.isArray(questionObj && questionObj.keywords) ? questionObj.keywords : [];
  const matchedKeywords = keywords.filter(k => norm.includes(String(k).toLowerCase()));
  const missedKeywords = keywords.filter(k => !norm.includes(String(k).toLowerCase()));

  const hasExample = /\b(for example|e\.g\.|instance|suppose|scenario|in practice|like when|used in)\b/i.test(combined);
  const hasReasoning = /\b(because|therefore|since|so that|trade-?off|complexity|advantage|disadvantage|whereas|however|instead|when)\b/i.test(combined);
  const hasStructure = /\b(first|second|finally|step|1\)|2\)|summary|overall)\b/i.test(combined) || wordCount >= 35;
  const mentionsComplexity = /\bo\(|time complexity|space complexity|latency|throughput|memory|scale\b/i.test(combined);

  const kwRatio = keywords.length ? matchedKeywords.length / keywords.length : Math.min(1, uniqueWords.size / 18);
  const lengthFactor = Math.min(1, wordCount / 45);

  const technicalCorrectness = clamp10(3.5 + kwRatio * 4.5 + (mentionsComplexity ? 1.0 : 0) + (codeText && codeText.length > 30 ? 1.0 : 0));
  const conceptualUnderstanding = clamp10(3.5 + kwRatio * 4.0 + (hasReasoning ? 1.5 : 0) + lengthFactor * 1.0);
  const completeness = clamp10(3.0 + lengthFactor * 3.5 + kwRatio * 3.0);
  const practicalApplication = clamp10(3.2 + (hasExample ? 2.8 : 0.8) + (codeText && codeText.length > 30 ? 2.0 : 0) + kwRatio * 1.5);
  const logicalExplanation = clamp10(4.0 + (hasStructure ? 2.5 : 0.6) + (hasReasoning ? 2.0 : 0.4) + lengthFactor * 1.0);
  const communicationClarity = clamp10(4.2 + (wordCount >= 18 ? 2.2 : 0.5) + (hasStructure ? 2.0 : 0.5) + Math.min(1.2, uniqueWords.size / 30));
  const relevance = clamp10(4.0 + kwRatio * 4.2 + (wordCount >= 12 ? 1.2 : 0));

  const avg10 = Math.round(((technicalCorrectness + conceptualUnderstanding + completeness + practicalApplication + logicalExplanation + communicationClarity + relevance) / 7) * 10) / 10;
  const score100 = Math.round(avg10 * 10);

  let verdict = 'partially_correct';
  if (avg10 >= 7.2) verdict = 'correct';
  else if (avg10 < 4.5) verdict = 'incorrect';

  const strengths = [];
  if (matchedKeywords.length) strengths.push(`Addressed key concepts including ${matchedKeywords.slice(0, 3).join(', ')}.`);
  if (hasReasoning) strengths.push('Included causal reasoning or trade-off analysis.');
  if (hasExample) strengths.push('Grounded explanation with practical context or examples.');
  if (!strengths.length) strengths.push('Attempted to address the prompt directly.');

  const weaknesses = [];
  if (missedKeywords.length) weaknesses.push(`Could deepen coverage of: ${missedKeywords.slice(0, 3).join(', ')}.`);
  if (!hasExample) weaknesses.push('Adding a concrete real-world example or scenario would strengthen the answer.');
  if (wordCount < 25) weaknesses.push('Response was relatively brief; expand on how and why the mechanism works.');

  const modelAnswer = (questionObj && questionObj.modelAnswer)
    ? questionObj.modelAnswer
    : `A complete response for ${questionObj ? questionObj.topic : session.currentTopic} should define the core mechanism clearly, compare trade-offs or complexity, and illustrate with a practical engineering scenario.`;

  return {
    technicalCorrectness,
    conceptualUnderstanding,
    completeness,
    practicalApplication,
    logicalExplanation,
    communicationClarity,
    relevance,
    score10: avg10,
    score100,
    verdict,
    conceptsAddressed: matchedKeywords.length ? matchedKeywords : Array.from(uniqueWords).slice(0, 4),
    missingOrIncorrectConcepts: missedKeywords.slice(0, 4),
    estimatedKnowledgeLevel: avg10 >= 7.8 ? 'Strong' : (avg10 >= 5.5 ? 'Intermediate' : 'Foundational'),
    strengths,
    weaknesses,
    idealAnswer: modelAnswer,
    explanation: `Evaluated across technical correctness, depth, completeness, practical application, and clarity. ${modelAnswer}`,
    improvementRecommendations: weaknesses.slice(0, 2),
    recommendedTopics: [questionObj ? questionObj.topic : session.currentTopic, ...missedKeywords.slice(0, 2)].filter(Boolean)
  };
}

function selectLocalNextQuestion(session, lastEval) {
  const seeded = session.seededQuestions || [];
  const unusedSeeded = seeded.find(q => q && q.q && !session.previousQuestions.includes(q.q));

  // If follow-up is appropriate and depth < 1
  const currentQ = session.currentQuestion;
  const canFollowUp = currentQ && !currentQ.isFollowUp && currentQ.followUpDepth < 1 && session.questionNumber < session.targetQuestions;

  if (canFollowUp && lastEval && (lastEval.verdict === 'partially_correct' || lastEval.verdict === 'correct')) {
    const missing = (lastEval.missingOrIncorrectConcepts || [])[0];
    const topic = currentQ.topic || session.currentTopic;
    const prefix = FOLLOWUP_STYLES[session.avatar.interviewerPersonality] || 'Thank you.';
    let followText;
    if (lastEval.verdict === 'correct') {
      followText = `${prefix} Let's go a step deeper on ${topic}. How would your approach change under high scale, concurrency, or strict latency constraints?`;
    } else if (missing) {
      followText = `${prefix} Let's explore ${topic} a bit further. How does ${missing} factor into this, and when would you choose an alternative approach?`;
    } else {
      followText = `${prefix} Could you walk me through a concrete practical scenario or edge case where this design could break?`;
    }
    return {
      isFollowUp: true,
      action: 'ask_followup',
      topic,
      difficulty: lastEval.verdict === 'correct' ? 'Hard' : session.difficulty,
      questionText: followText,
      spokenResponse: followText,
      keywords: currentQ.keywords || [],
      modelAnswer: currentQ.modelAnswer || ''
    };
  }

  // Move to next pending topic
  if (session.pendingTopics.length) {
    const nextTopic = session.pendingTopics.shift();
    if (!session.topicsCovered.includes(nextTopic)) session.topicsCovered.push(nextTopic);
    session.currentTopic = nextTopic;
  }

  if (unusedSeeded) {
    const opener = session.questionNumber === 0
      ? `Great, let's begin with ${unusedSeeded.category || session.currentTopic}. `
      : `${FOLLOWUP_STYLES[session.avatar.interviewerPersonality] || 'Thank you.'} Moving on to ${unusedSeeded.category || session.currentTopic}. `;
    return {
      isFollowUp: false,
      action: 'move_next_topic',
      topic: unusedSeeded.category || session.currentTopic,
      difficulty: unusedSeeded.difficulty || session.difficulty,
      questionText: unusedSeeded.q,
      spokenResponse: `${opener}${unusedSeeded.q}`,
      keywords: unusedSeeded.keywords || [],
      modelAnswer: unusedSeeded.modelAnswer || '',
      starterCode: unusedSeeded.starterCode || null
    };
  }

  const tech = session.technology || session.role || 'Software Engineering';
  const topic = session.currentTopic || session.track;
  const fallbackQ = `In ${tech}, focusing on ${topic}, explain the core concepts involved, key trade-offs, and a real-world scenario where you applied or would apply them.`;
  const opener = session.questionNumber === 0
    ? `Great, let's start with ${topic}. `
    : `${FOLLOWUP_STYLES[session.avatar.interviewerPersonality] || 'Thank you.'} Let's move to ${topic}. `;

  return {
    isFollowUp: false,
    action: 'move_next_topic',
    topic,
    difficulty: session.difficulty,
    questionText: fallbackQ,
    spokenResponse: `${opener}${fallbackQ}`,
    keywords: [topic.toLowerCase(), tech.toLowerCase(), 'trade-off', 'complexity', 'example'],
    modelAnswer: `Strong answers clearly define ${topic} in ${tech}, analyze trade-offs or complexity, handle edge cases, and give a concrete example.`
  };
}

async function processCandidateTurn(session, payload, callGeminiJson, env) {
  if (session.status === 'ended') {
    const err = new Error('This interview session has already ended.');
    err.statusCode = 400;
    throw err;
  }

  const answerText = String(payload.transcript || payload.answer || '').trim();
  const codeText = String(payload.code || '').trim();
  const remainingSec = Number.isFinite(Number(payload.remainingSeconds))
    ? Math.max(0, Number(payload.remainingSeconds))
    : session.remainingSeconds;
  session.remainingSeconds = remainingSec;
  session.updatedAt = new Date().toISOString();

  // Check for empty turn
  if (!answerText && !codeText) {
    return {
      action: 'clarify',
      spokenText: "I didn't catch that clearly. Whenever you're ready, please share your answer or ask me to repeat the question.",
      sessionState: getClientSafeSessionState(session)
    };
  }

  // Record candidate utterance in transcript
  session.transcript.push({
    id: 'turn_' + crypto.randomUUID(),
    speaker: 'candidate',
    type: session.phase === 'greeting' ? 'greeting-reply' : 'answer',
    text: answerText + (codeText ? `\n[Code submitted: ${codeText.slice(0, 120)}...]` : ''),
    timestamp: new Date().toISOString()
  });

  // 1. Strict No-Hints Check (can occur in any phase after start)
  if (isHintOrHelpRequest(answerText)) {
    session.transcript.push({
      id: 'turn_' + crypto.randomUUID(),
      speaker: 'interviewer',
      type: 'no-hint',
      text: HINT_REFUSAL_MESSAGE,
      timestamp: new Date().toISOString()
    });
    return {
      action: 'no_hint',
      spokenText: HINT_REFUSAL_MESSAGE,
      sessionState: getClientSafeSessionState(session)
    };
  }

  // 2. Repeat-Question Check
  if (session.currentQuestion && isRepeatQuestionRequest(answerText)) {
    const repeatText = `Of course. Here is the question again: ${session.currentQuestion.text}`;
    session.transcript.push({
      id: 'turn_' + crypto.randomUUID(),
      speaker: 'interviewer',
      type: 'repeat',
      text: repeatText,
      timestamp: new Date().toISOString()
    });
    return {
      action: 'repeat',
      spokenText: repeatText,
      sessionState: getClientSafeSessionState(session)
    };
  }

  const hasGemini = Boolean(String(env.GEMINI_API_KEY || '').trim());

  // 3. Greeting -> Question 1 Transition
  if (session.phase === 'greeting') {
    if (!isReadyConfirmation(answerText) && answerText.split(/\s+/).length < 6) {
      const nudge = 'Take your time. Just say "I am ready" whenever you want me to ask the first question.';
      session.transcript.push({
        id: 'turn_' + crypto.randomUUID(),
        speaker: 'interviewer',
        type: 'greeting-nudge',
        text: nudge,
        timestamp: new Date().toISOString()
      });
      return {
        action: 'wait_ready',
        spokenText: nudge,
        sessionState: getClientSafeSessionState(session)
      };
    }

    session.phase = 'questioning';
    let firstQ = selectLocalNextQuestion(session, null);

    if (hasGemini && !session.seededQuestions.length) {
      try {
        const prompt = `You are ${session.avatar.interviewerName}, a ${session.avatar.interviewerPersonality} interviewer on ASPIREX.
Track: ${session.track}
Role: ${session.role}
Technology: ${session.technology || session.language || 'General'}
Topic: ${session.currentTopic}
Difficulty: ${session.difficulty}
Experience: ${session.experience}
${session.company ? `Company Style: ${session.company}` : ''}
${session.resumeSummary ? `Resume Context: ${session.resumeSummary}` : ''}

The candidate just confirmed they are ready to begin.
Generate the FIRST focused interview question within the selected subject (${session.track}${session.technology ? ' - ' + session.technology : ''}).
Style: ${PERSONALITY_PROMPTS[session.avatar.interviewerPersonality]}
NEVER include hints or answers in the spoken prompt.

Return strictly valid JSON:
{
  "topic": "<topic name>",
  "difficulty": "${session.difficulty}",
  "questionText": "<clear standalone question>",
  "spokenResponse": "<brief natural transition + the question (2-3 sentences total)>",
  "keywords": ["<kw1>", "<kw2>", "<kw3>", "<kw4>"],
  "modelAnswer": "<concise 3-4 sentence ideal answer for post-interview report only>"
}`;
        const { parsed } = await callGeminiJson(prompt, 0.4, 900);
        if (parsed && parsed.questionText) {
          firstQ = {
            isFollowUp: false,
            action: 'ask_first',
            topic: parsed.topic || session.currentTopic,
            difficulty: parsed.difficulty || session.difficulty,
            questionText: String(parsed.questionText),
            spokenResponse: String(parsed.spokenResponse || parsed.questionText),
            keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
            modelAnswer: String(parsed.modelAnswer || ''),
            starterCode: firstQ.starterCode || null
          };
        }
      } catch (e) {
        // Fallback cleanly to local selection
      }
    }

    session.questionNumber = 1;
    session.currentTopic = firstQ.topic;
    if (!session.topicsCovered.includes(firstQ.topic)) session.topicsCovered.push(firstQ.topic);
    session.previousQuestions.push(firstQ.questionText);
    session.currentQuestion = {
      id: 'q_' + crypto.randomUUID(),
      text: firstQ.questionText,
      topic: firstQ.topic,
      difficulty: firstQ.difficulty,
      isFollowUp: false,
      followUpDepth: 0,
      keywords: firstQ.keywords || [],
      modelAnswer: firstQ.modelAnswer || '',
      starterCode: firstQ.starterCode || null
    };

    session.transcript.push({
      id: 'turn_' + crypto.randomUUID(),
      speaker: 'interviewer',
      type: 'question',
      text: firstQ.spokenResponse,
      timestamp: new Date().toISOString()
    });

    return {
      action: 'question',
      spokenText: firstQ.spokenResponse,
      sessionState: getClientSafeSessionState(session)
    };
  }

  // 4. Evaluate current question's answer (PRIVATE — never exposed until interview ends!)
  const activeQ = session.currentQuestion;
  let evalObj = null;
  let aiNextTurn = null;

  const isLowTime = session.remainingSeconds <= 45;
  const reachedTarget = session.questionNumber >= session.targetQuestions;

  if (hasGemini && activeQ) {
    try {
      const prompt = `You are ${session.avatar.interviewerName}, a strict, realistic human interviewer conducting an adaptive ${session.track}.
Interview Context:
- Role: ${session.role}
- Technology/Language: ${session.technology || session.language || 'General'}
- Difficulty: ${session.difficulty}
- Current Knowledge Level: ${session.knowledgeLevel}
- Current Question (${activeQ.isFollowUp ? 'Follow-up' : 'Main Q' + session.questionNumber} of ${session.targetQuestions}, Topic: ${activeQ.topic}):
"${activeQ.text}"
- Candidate Spoken/Typed Answer:
"""
${answerText.slice(0, 3500)}
"""
${codeText ? `- Candidate Code:\n"""\n${codeText.slice(0, 3500)}\n"""` : ''}
- Previous Questions Already Asked (NEVER repeat): ${JSON.stringify(session.previousQuestions.slice(-8))}
- Topics Already Covered: ${JSON.stringify(session.topicsCovered)}
- Pending Topics: ${JSON.stringify(session.pendingTopics)}
- Follow-up Depth on Current Topic: ${activeQ.followUpDepth || 0} (max 1 follow-up per main question)
- Should Conclude Now?: ${reachedTarget || isLowTime ? 'YES - conclude naturally' : 'NO - ask next contextual question or follow-up'}

PART A — HIDDEN EVALUATION (stored privately, NEVER spoken or hinted in spokenResponse):
Score 1.0 to 10.0 on all 7 criteria:
1. technicalCorrectness
2. conceptualUnderstanding
3. completeness
4. practicalApplication
5. logicalExplanation
6. communicationClarity
7. relevance
Accept technically valid alternative explanations. Classify verdict as "correct" (>=7.2 avg), "partially_correct" (4.5-7.1), or "incorrect" (<4.5).

PART B — NEXT SPOKEN INTERVIEWER RESPONSE:
Style: ${PERSONALITY_PROMPTS[session.avatar.interviewerPersonality]}
CRITICAL RULES FOR spokenResponse:
- NEVER reveal scores, weaknesses, hints, missing concepts, keywords, or the correct answer!
- Acknowledge briefly and naturally, then either:
  * If Should Conclude = YES: thank the candidate warmly/professionally and tell them the interview is now complete.
  * Else if followUpDepth == 0 and answer was partially_correct or strong enough to probe deeper: ask a contextual follow-up (deeper concept, practical scenario, or edge case) based on what they just said.
  * Else: smoothly transition to the next pending topic within ${session.track}${session.technology ? ' / ' + session.technology : ''} with a fresh, non-repeated question.

Return strictly valid JSON:
{
  "evaluation": {
    "technicalCorrectness": <1-10>,
    "conceptualUnderstanding": <1-10>,
    "completeness": <1-10>,
    "practicalApplication": <1-10>,
    "logicalExplanation": <1-10>,
    "communicationClarity": <1-10>,
    "relevance": <1-10>,
    "verdict": "correct" | "partially_correct" | "incorrect",
    "conceptsAddressed": ["<concept1>"],
    "missingOrIncorrectConcepts": ["<concept1>"],
    "estimatedKnowledgeLevel": "Foundational" | "Intermediate" | "Strong" | "Advanced",
    "strengths": ["<strength1>", "<strength2>"],
    "weaknesses": ["<weakness1>", "<weakness2>"],
    "idealAnswer": "<3-4 sentence ideal explanation>",
    "explanation": "<detailed post-interview explanation>",
    "improvementRecommendations": ["<rec1>", "<rec2>"],
    "recommendedTopics": ["<topic1>", "<topic2>"]
  },
  "nextAction": "ask_followup" | "move_next_topic" | "ask_clarification" | "conclude",
  "nextTopic": "<topic>",
  "nextDifficulty": "Easy" | "Medium" | "Hard",
  "nextQuestionText": "<standalone question text, or empty if conclude>",
  "spokenResponse": "<what the interviewer says aloud right now (2-4 sentences, zero hints/scores)>"
}`;

      const { parsed } = await callGeminiJson(prompt, 0.35, 1900);
      if (parsed && parsed.evaluation && parsed.spokenResponse) {
        const ev = parsed.evaluation;
        const tc = clamp10(ev.technicalCorrectness, 5);
        const cu = clamp10(ev.conceptualUnderstanding, 5);
        const co = clamp10(ev.completeness, 5);
        const pa = clamp10(ev.practicalApplication, 5);
        const le = clamp10(ev.logicalExplanation, 5);
        const cc = clamp10(ev.communicationClarity, 5);
        const rl = clamp10(ev.relevance, 5);
        const avg10 = Math.round(((tc + cu + co + pa + le + cc + rl) / 7) * 10) / 10;
        const verdict = ['correct', 'partially_correct', 'incorrect'].includes(ev.verdict)
          ? ev.verdict
          : (avg10 >= 7.2 ? 'correct' : avg10 < 4.5 ? 'incorrect' : 'partially_correct');

        evalObj = {
          technicalCorrectness: tc,
          conceptualUnderstanding: cu,
          completeness: co,
          practicalApplication: pa,
          logicalExplanation: le,
          communicationClarity: cc,
          relevance: rl,
          score10: avg10,
          score100: Math.round(avg10 * 10),
          verdict,
          conceptsAddressed: Array.isArray(ev.conceptsAddressed) ? ev.conceptsAddressed.slice(0, 6) : [],
          missingOrIncorrectConcepts: Array.isArray(ev.missingOrIncorrectConcepts) ? ev.missingOrIncorrectConcepts.slice(0, 6) : [],
          estimatedKnowledgeLevel: ev.estimatedKnowledgeLevel || session.knowledgeLevel,
          strengths: Array.isArray(ev.strengths) ? ev.strengths.slice(0, 4) : [],
          weaknesses: Array.isArray(ev.weaknesses) ? ev.weaknesses.slice(0, 4) : [],
          idealAnswer: String(ev.idealAnswer || activeQ.modelAnswer || ''),
          explanation: String(ev.explanation || ev.idealAnswer || ''),
          improvementRecommendations: Array.isArray(ev.improvementRecommendations) ? ev.improvementRecommendations.slice(0, 4) : [],
          recommendedTopics: Array.isArray(ev.recommendedTopics) ? ev.recommendedTopics.slice(0, 5) : [activeQ.topic]
        };

        aiNextTurn = {
          action: parsed.nextAction || (reachedTarget ? 'conclude' : 'move_next_topic'),
          topic: parsed.nextTopic || session.currentTopic,
          difficulty: parsed.nextDifficulty || session.difficulty,
          questionText: String(parsed.nextQuestionText || ''),
          spokenResponse: String(parsed.spokenResponse)
        };
      }
    } catch (e) {
      // Fall back cleanly to local evaluation + local adaptive transition
    }
  }

  if (!evalObj && activeQ) {
    evalObj = evaluateLocally(activeQ, answerText, codeText, session);
  }

  if (activeQ && evalObj) {
    session.knowledgeLevel = evalObj.estimatedKnowledgeLevel || session.knowledgeLevel;
    session.evaluations.push({
      questionId: activeQ.id,
      question: activeQ.text,
      topic: activeQ.topic,
      difficulty: activeQ.difficulty,
      isFollowUp: Boolean(activeQ.isFollowUp),
      candidateAnswer: answerText + (codeText ? `\n[Code]\n${codeText}` : ''),
      skipped: false,
      ...evalObj,
      timestamp: new Date().toISOString()
    });
  }

  // 5. Decide whether to conclude or advance
  if (reachedTarget || isLowTime || (aiNextTurn && aiNextTurn.action === 'conclude')) {
    const closingText = (aiNextTurn && aiNextTurn.action === 'conclude' && aiNextTurn.spokenResponse)
      ? aiNextTurn.spokenResponse
      : `Thank you for your thoughtful responses throughout this ${session.track}. We have covered our planned topics for today, and your interview is now complete. I am compiling your detailed performance report now.`;

    session.transcript.push({
      id: 'turn_' + crypto.randomUUID(),
      speaker: 'interviewer',
      type: 'closing',
      text: closingText,
      timestamp: new Date().toISOString()
    });

    const report = finalizeSessionReport(session);
    return {
      action: 'conclude',
      spokenText: closingText,
      report,
      sessionState: getClientSafeSessionState(session)
    };
  }

  // Next question / follow-up
  let nextTurn = aiNextTurn;
  if (!nextTurn || !nextTurn.questionText || session.previousQuestions.includes(nextTurn.questionText)) {
    nextTurn = selectLocalNextQuestion(session, evalObj);
  }

  const isFollowUp = nextTurn.action === 'ask_followup' || nextTurn.isFollowUp;
  const nextTopic = nextTurn.topic || session.currentTopic;
  if (!isFollowUp) {
    session.questionNumber += 1;
    session.pendingTopics = session.pendingTopics.filter(t => t !== nextTopic);
  } else {
    session.followUpHistory.push({
      parentQuestionId: activeQ ? activeQ.id : null,
      topic: nextTopic,
      followUpText: nextTurn.questionText
    });
  }

  if (!session.topicsCovered.includes(nextTopic)) {
    session.topicsCovered.push(nextTopic);
  }
  session.currentTopic = nextTopic;
  session.previousQuestions.push(nextTurn.questionText);

  session.currentQuestion = {
    id: 'q_' + crypto.randomUUID(),
    text: nextTurn.questionText,
    topic: nextTopic,
    difficulty: nextTurn.difficulty || session.difficulty,
    isFollowUp,
    followUpDepth: isFollowUp && activeQ ? (activeQ.followUpDepth || 0) + 1 : 0,
    keywords: nextTurn.keywords || [],
    modelAnswer: nextTurn.modelAnswer || '',
    starterCode: nextTurn.starterCode || null
  };

  session.transcript.push({
    id: 'turn_' + crypto.randomUUID(),
    speaker: 'interviewer',
    type: isFollowUp ? 'followup' : 'question',
    text: nextTurn.spokenResponse,
    timestamp: new Date().toISOString()
  });

  return {
    action: isFollowUp ? 'followup' : 'question',
    spokenText: nextTurn.spokenResponse,
    sessionState: getClientSafeSessionState(session)
  };
}

// Sync turns from OpenAI Realtime WebRTC session so backend still tracks hidden evaluation + report
async function syncRealtimeTurn(session, payload, callGeminiJson, env) {
  const speaker = payload.speaker === 'interviewer' ? 'interviewer' : 'candidate';
  const text = String(payload.text || '').trim();
  if (!text) return { sessionState: getClientSafeSessionState(session) };

  session.updatedAt = new Date().toISOString();
  if (Number.isFinite(Number(payload.remainingSeconds))) {
    session.remainingSeconds = Math.max(0, Number(payload.remainingSeconds));
  }

  session.transcript.push({
    id: 'turn_' + crypto.randomUUID(),
    speaker,
    type: speaker === 'interviewer' ? (session.phase === 'greeting' ? 'greeting' : 'question') : 'answer',
    text,
    timestamp: new Date().toISOString()
  });

  if (speaker === 'interviewer') {
    if (session.phase === 'greeting' && text.includes('?') && session.transcript.filter(t => t.speaker === 'candidate').length > 0) {
      session.phase = 'questioning';
    }
    if (session.phase === 'questioning' && text.includes('?')) {
      session.questionNumber = Math.min(session.targetQuestions, session.questionNumber + 1);
      const nextTopic = session.pendingTopics.shift() || session.currentTopic;
      if (nextTopic && !session.topicsCovered.includes(nextTopic)) session.topicsCovered.push(nextTopic);
      session.currentTopic = nextTopic || session.track;
      session.previousQuestions.push(text);
      session.currentQuestion = {
        id: 'q_' + crypto.randomUUID(),
        text,
        topic: session.currentTopic,
        difficulty: session.difficulty,
        isFollowUp: false,
        followUpDepth: 0
      };
    }
  } else if (speaker === 'candidate' && session.currentQuestion && !isHintOrHelpRequest(text) && !isRepeatQuestionRequest(text)) {
    const evalObj = evaluateLocally(session.currentQuestion, text, payload.code || '', session);
    session.evaluations.push({
      questionId: session.currentQuestion.id,
      question: session.currentQuestion.text,
      topic: session.currentQuestion.topic,
      difficulty: session.currentQuestion.difficulty,
      isFollowUp: Boolean(session.currentQuestion.isFollowUp),
      candidateAnswer: text,
      skipped: false,
      ...evalObj,
      timestamp: new Date().toISOString()
    });
  }

  return { sessionState: getClientSafeSessionState(session) };
}

function finalizeSessionReport(session) {
  session.status = 'ended';
  session.phase = 'ended';
  session.endedAt = new Date().toISOString();

  const evaluated = (session.evaluations || []).filter(e => !e.skipped && Number.isFinite(Number(e.score10)));
  const avgField = (fn, fallback = 0) => {
    if (!evaluated.length) return fallback;
    return Math.round((evaluated.reduce((s, item) => s + Number(fn(item) || 0), 0) / evaluated.length) * 10) / 10;
  };

  const overall10 = avgField(e => e.score10, 0);
  const overallScore100 = Math.round(overall10 * 10);
  const technicalKnowledgeScore = Math.round(avgField(e => (e.technicalCorrectness + e.conceptualUnderstanding) / 2, 0) * 10);
  const communicationScore = Math.round(avgField(e => (e.communicationClarity + e.logicalExplanation) / 2, 0) * 10);

  // Topic-wise aggregation
  const topicMap = new Map();
  for (const item of evaluated) {
    const t = item.topic || session.track;
    if (!topicMap.has(t)) topicMap.set(t, []);
    topicMap.get(t).push(item.score100);
  }
  const topicWisePerformance = Array.from(topicMap.entries()).map(([topic, scores]) => {
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    return {
      topic,
      questionsCount: scores.length,
      score100: avg,
      status: avg >= 72 ? 'Strong' : (avg >= 50 ? 'Developing' : 'Needs Review')
    };
  });

  const correctAnswers = evaluated.filter(e => e.verdict === 'correct');
  const partiallyCorrectAnswers = evaluated.filter(e => e.verdict === 'partially_correct');
  const incorrectAnswers = evaluated.filter(e => e.verdict === 'incorrect');

  const uniq = (arr, limit = 6) => {
    const seen = new Set();
    const out = [];
    for (const v of arr) {
      const s = String(v || '').trim();
      if (s && !seen.has(s.toLowerCase())) {
        seen.add(s.toLowerCase());
        out.push(s);
        if (out.length >= limit) break;
      }
    }
    return out;
  };

  const strengths = uniq(evaluated.flatMap(e => e.strengths || []), 5);
  const weaknesses = uniq(evaluated.flatMap(e => e.weaknesses || []), 5);
  const suggestedImprovements = uniq(evaluated.flatMap(e => e.improvementRecommendations || []), 5);
  const recommendedLearningTopics = uniq([
    ...evaluated.flatMap(e => e.recommendedTopics || []),
    ...evaluated.flatMap(e => e.missingOrIncorrectConcepts || [])
  ], 6);

  let grade = 'Strong Practice Readiness';
  if (overallScore100 >= 85) grade = 'Excellent — Interview Ready';
  else if (overallScore100 >= 70) grade = 'Solid Foundations & Prepared';
  else if (overallScore100 >= 55) grade = 'Developing — Targeted Revision Recommended';
  else if (evaluated.length > 0) grade = 'Needs Practice — Review Core Concepts';
  else grade = 'Session Ended Without Evaluated Responses';

  const report = {
    sessionId: session.id,
    track: session.track,
    role: session.role,
    technology: session.technology,
    difficulty: session.difficulty,
    interviewerName: session.avatar.interviewerName,
    interviewerGender: session.avatar.interviewerGender,
    interviewerPersonality: session.avatar.interviewerPersonality,
    overallScore100,
    overallScore10: overall10,
    technicalKnowledgeScore,
    communicationScore,
    dimensions: {
      technicalCorrectness: avgField(e => e.technicalCorrectness),
      conceptualUnderstanding: avgField(e => e.conceptualUnderstanding),
      completeness: avgField(e => e.completeness),
      practicalApplication: avgField(e => e.practicalApplication),
      logicalExplanation: avgField(e => e.logicalExplanation),
      communicationClarity: avgField(e => e.communicationClarity),
      relevance: avgField(e => e.relevance)
    },
    grade,
    evaluatedCount: evaluated.length,
    totalQuestionsAsked: session.questionNumber,
    durationUsedSec: Math.max(0, session.durationSeconds - session.remainingSeconds),
    topicWisePerformance,
    counts: {
      correct: correctAnswers.length,
      partiallyCorrect: partiallyCorrectAnswers.length,
      incorrect: incorrectAnswers.length
    },
    correctAnswers,
    partiallyCorrectAnswers,
    incorrectAnswers,
    questionByQuestion: session.evaluations,
    strengths,
    weaknesses,
    suggestedImprovements,
    recommendedLearningTopics,
    integrityEvents: session.integrityEvents,
    generatedAt: new Date().toISOString()
  };

  session.report = report;
  return report;
}

module.exports = {
  HINT_REFUSAL_MESSAGE,
  checkRateLimit,
  getProviderConfig,
  createInterviewSession,
  getClientSafeSessionState,
  createOpenAIRealtimeSession,
  processCandidateTurn,
  syncRealtimeTurn,
  finalizeSessionReport
};
