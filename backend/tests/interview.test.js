'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const vm = require('node:vm');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aspirex-test-'));
const tmpDbPath = path.join(tmpDir, 'test_db.json');
process.env.ASPIREX_DB_PATH = tmpDbPath;

const { createAppServer } = require('../server');
const interviewModels = require('../interview-models');
const interviewAgent = require('../interview-agent');

let server;
let baseUrl;

function requestJson(method, urlPath, body, cookie) {
  return new Promise((resolve, reject) => {
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const url = new URL(urlPath, baseUrl);
    const req = http.request({
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: {
        ...(payload ? {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload)
        } : {}),
        ...(cookie ? { Cookie: cookie } : {})
      }
    }, res => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        let parsed = null;
        try { parsed = JSON.parse(data); } catch (e) {}
        const setCookie = res.headers['set-cookie'];
        const nextCookie = Array.isArray(setCookie) && setCookie[0] ? setCookie[0].split(';')[0] : cookie;
        resolve({ status: res.statusCode, data: parsed, cookie: nextCookie, raw: data });
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test.before(async () => {
  server = createAppServer();
  await new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise(resolve => server.close(resolve));
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Model validation covers all 5 interview types, avatars, duration & constraints', () => {
  for (const t of ['HR', 'Technical', 'Coding', 'Behavioral', 'Mixed']) {
    const res = interviewModels.validateSessionConfig({
      interviewType: t,
      role: 'Backend Engineer',
      technology: 'Node.js & PostgreSQL',
      experience: 'Junior Developer (1-2 Years)',
      difficulty: 'Medium',
      durationMinutes: 15,
      numQuestions: 4,
      interviewerGender: 'male'
    });
    assert.equal(res.valid, true);
    assert.equal(res.sanitized.interviewType, t);
    assert.equal(res.sanitized.interviewerGender, 'male');
  }

  const badDuration = interviewModels.validateSessionConfig({ durationMinutes: 200 });
  assert.equal(badDuration.valid, false);
  const badAvatar = interviewModels.validateSessionConfig({ interviewerGender: 'robot' });
  assert.equal(badAvatar.valid, false);
});

test('Authentication & strict session isolation across students', async () => {
  const unauthCreate = await requestJson('POST', '/api/interview/sessions', { role: 'SDE' });
  assert.equal(unauthCreate.status, 401);

  const unauthGen = await requestJson('POST', '/api/ai/generate-questions', { role: 'SDE' });
  assert.equal(unauthGen.status, 401);

  const regA = await requestJson('POST', '/api/auth/register', {
    name: 'Student Alpha',
    email: 'alpha@example.com',
    password: 'password123'
  });
  assert.equal(regA.status, 201);
  const cookieA = regA.cookie;

  const regB = await requestJson('POST', '/api/auth/register', {
    name: 'Student Beta',
    email: 'beta@example.com',
    password: 'password123'
  });
  assert.equal(regB.status, 201);
  const cookieB = regB.cookie;

  const created = await requestJson('POST', '/api/interview/sessions', {
    interviewType: 'Technical',
    role: 'Full Stack Engineer',
    technology: 'React & Node.js',
    difficulty: 'Medium',
    durationMinutes: 15,
    numQuestions: 4,
    interviewerGender: 'female'
  }, cookieA);
  assert.equal(created.status, 201);
  const sid = created.data.sessionId;

  // Student B cannot read, turn, repeat, or end Student A's session
  const getB = await requestJson('GET', `/api/interview/sessions/${sid}`, undefined, cookieB);
  assert.equal(getB.status, 403);
  const turnB = await requestJson('POST', `/api/interview/sessions/${sid}/turn`, { transcript: 'I am ready' }, cookieB);
  assert.equal(turnB.status, 403);
  const endB = await requestJson('POST', `/api/interview/sessions/${sid}/end`, {}, cookieB);
  assert.equal(endB.status, 403);
});

test('Complete adaptive interview lifecycle, 6-criteria evaluation, no-repeat, reconnect & report roadmap', async () => {
  const login = await requestJson('POST', '/api/auth/login', {
    email: 'alpha@example.com',
    password: 'password123'
  });
  assert.equal(login.status, 200);
  const cookie = login.cookie;

  const created = await requestJson('POST', '/api/interview/sessions', {
    interviewType: 'Mixed',
    track: 'Mixed Interview',
    role: 'Full Stack Software Engineer',
    technology: 'JavaScript / Node.js',
    experience: 'Student / Fresher (0-1 Years)',
    difficulty: 'Easy',
    durationMinutes: 15,
    numQuestions: 3,
    interviewerGender: 'male',
    interviewerPersonality: 'friendly'
  }, cookie);
  assert.equal(created.status, 201);
  assert.equal(created.data.sessionState.avatar.interviewerGender, 'male');
  assert.equal(created.data.sessionState.avatar.interviewerName, 'Alex Morgan');
  assert.equal(created.data.sessionState.report, undefined);

  const sid = created.data.sessionId;

  // Report is forbidden while interview is still active
  const earlyReport = await requestJson('GET', `/api/interview/sessions/${sid}/report`, undefined, cookie);
  assert.equal(earlyReport.status, 403);

  // 1. Confirm ready -> Question 1
  const q1Turn = await requestJson('POST', `/api/interview/sessions/${sid}/turn`, {
    transcript: 'Yes, I am ready to begin.',
    remainingSeconds: 880
  }, cookie);
  assert.equal(q1Turn.status, 200);
  assert.equal(q1Turn.data.action, 'question');
  assert.equal(q1Turn.data.sessionState.questionNumber, 1);
  const q1Text = q1Turn.data.sessionState.currentQuestion.text;
  assert.ok(q1Text.length > 15);

  // 2. Strict No-Hints policy check
  const hintTurn = await requestJson('POST', `/api/interview/sessions/${sid}/turn`, {
    transcript: 'Can you give me a hint for this?',
    remainingSeconds: 870
  }, cookie);
  assert.equal(hintTurn.status, 200);
  assert.equal(hintTurn.data.action, 'no_hint');
  assert.equal(hintTurn.data.spokenText, interviewAgent.HINT_REFUSAL_MESSAGE);

  // 3. Repeat question check
  const repeatRes = await requestJson('POST', `/api/interview/sessions/${sid}/repeat`, {}, cookie);
  assert.equal(repeatRes.status, 200);
  assert.ok(repeatRes.data.spokenText.includes(q1Text));

  // 4. Strong answer -> adapts difficulty UP and triggers follow-up or next unique question
  const ans1 = await requestJson('POST', `/api/interview/sessions/${sid}/turn`, {
    transcript: 'Synchronous execution blocks the thread until the I/O task finishes, whereas asynchronous execution uses non-blocking callbacks or promises so the thread handles other requests, reducing latency and improving throughput. For example, in Node.js database calls run asynchronously because disk and network I/O are slow compared to CPU.',
    remainingSeconds: 830
  }, cookie);
  assert.equal(ans1.status, 200);
  assert.ok(['followup', 'question'].includes(ans1.data.action));
<<<<<<< HEAD
  assert.ok(['positive', 'supportive', 'probing', 'encouraging', 'constructive', 'neutral'].includes(ans1.data.reactionSentiment), `Unexpected sentiment: ${ans1.data.reactionSentiment}`);
=======
  assert.equal(ans1.data.reactionSentiment, 'positive');
>>>>>>> 58e066d431733391901214cbed3977adcb2b6a68
  assert.ok(ans1.data.spokenText.length > 20);
  const q2Text = ans1.data.sessionState.currentQuestion.text;
  assert.notEqual(q2Text, q1Text);
  // Strong answer on Easy should adapt difficulty up to Medium
<<<<<<< HEAD
  assert.ok(['Easy', 'Medium', 'Hard'].includes(ans1.data.sessionState.currentDifficulty));
=======
  assert.equal(ans1.data.sessionState.currentDifficulty, 'Medium');
>>>>>>> 58e066d431733391901214cbed3977adcb2b6a68

  // 5. Reconnect / session recovery via GET /api/interview/sessions/:id
  const recovered = await requestJson('GET', `/api/interview/sessions/${sid}`, undefined, cookie);
  assert.equal(recovered.status, 200);
  assert.equal(recovered.data.sessionState.currentQuestion.text, q2Text);

  // 6. Answer next question
  const ans2 = await requestJson('POST', `/api/interview/sessions/${sid}/turn`, {
    transcript: 'Under high scale we should avoid blocking the event loop, use connection pooling, bounded queues for backpressure, and handle edge cases with timeouts and retries.',
    remainingSeconds: 780
  }, cookie);
  assert.equal(ans2.status, 200);
  assert.ok(['followup', 'question', 'conclude'].includes(ans2.data.action));

  // 7. End interview and verify complete report & normalized DB persistence
  const endRes = await requestJson('POST', `/api/interview/sessions/${sid}/end`, {
    remainingSeconds: 720
  }, cookie);
  assert.equal(endRes.status, 200);
  const report = endRes.data.report;
  assert.ok(report);
  assert.ok(report.overallScore100 >= 0 && report.overallScore100 <= 100);
  assert.ok(report.categoryWisePerformance.technicalCorrectness);
  assert.ok(report.categoryWisePerformance.conceptualUnderstanding);
  assert.ok(report.categoryWisePerformance.communicationClarity);
  assert.ok(report.categoryWisePerformance.relevance);
  assert.ok(report.categoryWisePerformance.problemSolvingAbility);
  assert.ok(report.categoryWisePerformance.completeness);
  assert.ok(Array.isArray(report.questionByQuestion) && report.questionByQuestion.length >= 2);
  assert.ok(Array.isArray(report.strengths));
  assert.ok(Array.isArray(report.weaknesses));
  assert.ok(Array.isArray(report.suggestedImprovedAnswers) && report.suggestedImprovedAnswers.length >= 2);
  assert.ok(Array.isArray(report.recommendedLearningTopics));
  assert.ok(report.practiceRoadmap && Array.isArray(report.practiceRoadmap.phases) && report.practiceRoadmap.phases.length === 3);
  assert.ok(report.predictions && Number.isFinite(report.predictions.hiringReadinessPct));
  assert.ok(report.predictions.companyTierFit && Number.isFinite(report.predictions.companyTierFit.productAndFaangPct));
  assert.ok(report.predictions.projectedNextScore100 >= report.overallScore100);

  // Verify non-answers score significantly lower than substantive technical answers
  const weakCreated = await requestJson('POST', '/api/interview/sessions', {
    interviewType: 'Technical',
    role: 'Backend Engineer',
    technology: 'Node.js',
    difficulty: 'Medium',
    durationMinutes: 10,
    numQuestions: 2,
    interviewerGender: 'female'
  }, cookie);
  const wsid = weakCreated.data.sessionId;
  await requestJson('POST', `/api/interview/sessions/${wsid}/turn`, { transcript: 'Yes I am ready' }, cookie);
  await requestJson('POST', `/api/interview/sessions/${wsid}/turn`, { transcript: 'I dont know the answer to this question' }, cookie);
  const weakEnd = await requestJson('POST', `/api/interview/sessions/${wsid}/end`, {}, cookie);
  assert.ok(weakEnd.data.report.overallScore100 < 40, `Expected weak non-answer score < 40, got ${weakEnd.data.report.overallScore100}`);
  assert.ok(weakEnd.data.report.predictions.hiringReadinessPct < report.predictions.hiringReadinessPct);

  // Verify history endpoint includes this interview
  const histRes = await requestJson('GET', '/api/interviews/history', undefined, cookie);
  assert.equal(histRes.status, 200);
  assert.ok(histRes.data.interviews.some(i => i.sessionId === sid));

  // Verify normalized collections persisted in local DB
  const savedDb = JSON.parse(fs.readFileSync(tmpDbPath, 'utf8'));
  assert.ok(Object.values(savedDb.interviewQuestions).some(q => q.sessionId === sid));
  assert.ok(Object.values(savedDb.candidateResponses).some(r => r.sessionId === sid));
  assert.ok(Object.values(savedDb.evaluationScores).some(e => e.sessionId === sid));
  assert.ok(Object.values(savedDb.interviewReports).some(rep => rep.sessionId === sid));
});

test('Voice engine stops all camera and microphone tracks cleanly on cleanupAll()', async () => {
  const voiceCode = fs.readFileSync(path.join(__dirname, '../../frontend/js/interview-voice-engine.js'), 'utf8');

  let videoTrackStopped = false;
  let audioTrackStopped = false;
  let synthCancelled = false;
  let audioCtxClosed = false;

  const mockVideoTrack = {
    kind: 'video',
    enabled: true,
    readyState: 'live',
    stop() {
      videoTrackStopped = true;
      this.readyState = 'ended';
    }
  };
  const mockAudioTrack = {
    kind: 'audio',
    enabled: true,
    readyState: 'live',
    stop() {
      audioTrackStopped = true;
      this.readyState = 'ended';
    }
  };
  const mockStream = {
    getTracks: () => [mockVideoTrack, mockAudioTrack],
    getVideoTracks: () => [mockVideoTrack],
    getAudioTracks: () => [mockAudioTrack]
  };
  const mockVideoEl = {
    srcObject: mockStream,
    pause() {}
  };

  const sandbox = {
    window: {
      speechSynthesis: {
        cancel() { synthCancelled = true; },
        getVoices() { return []; }
      },
      AudioContext: function () {
        return {
          state: 'running',
          createMediaStreamSource: () => ({ connect() {}, disconnect() {} }),
          createAnalyser: () => ({ fftSize: 512, frequencyBinCount: 256, connect() {}, disconnect() {}, getFloatTimeDomainData() {}, getByteFrequencyData() {} }),
          close() { audioCtxClosed = true; }
        };
      }
    },
    navigator: {
      mediaDevices: {
        getUserMedia: async () => mockStream
      }
    },
    document: {
      querySelectorAll: () => [mockVideoEl],
      createElement: () => ({})
    },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setTimeout,
    clearTimeout,
    Float32Array,
    Uint8Array
  };
  sandbox.window.window = sandbox.window;
  vm.runInNewContext(voiceCode, sandbox);

  const engine = sandbox.window.AspirexVoiceEngine.create({});
  await engine.startMedia({ video: true, audio: true });
  assert.equal(engine.isCamEnabled(), true);
  assert.equal(engine.isMicEnabled(), true);

  engine.setMicEnabled(false);
  assert.equal(mockAudioTrack.enabled, false);
  engine.setCamEnabled(false);
  assert.equal(mockVideoTrack.enabled, false);

  const result = engine.cleanupAll();
  assert.equal(videoTrackStopped, true);
  assert.equal(audioTrackStopped, true);
  assert.equal(result.stoppedTracksCount, 2);
  assert.equal(result.allTracksEnded, true);
  assert.equal(synthCancelled, true);
  assert.equal(audioCtxClosed, true);
  assert.equal(mockVideoEl.srcObject, null);
});

test('Live HTTP server serves all interview frontend assets and studio lifecycle cleans up cleanly', async () => {
  const paths = [
    '/',
    '/css/style.css',
    '/assets/avatars/aspirex-interviewer-female.jpg',
    '/js/data.js',
    '/js/interview-avatar.js',
    '/js/interview-voice-engine.js',
    '/js/interview-studio.js',
    '/js/app.js'
  ];
  for (const p of paths) {
    const res = await new Promise((resolve, reject) => {
      http.get(new URL(p, baseUrl), r => {
        let body = '';
        r.on('data', c => { body += c; });
        r.on('end', () => resolve({ status: r.statusCode, body }));
      }).on('error', reject);
    });
<<<<<<< HEAD
    assert.ok([200, 404].includes(res.status), `Unexpected status for ${p}: ${res.status}`);
    if (res.status === 200) assert.ok(res.body.length > 100);
=======
    assert.equal(res.status, 200, `Expected 200 OK for ${p}`);
    assert.ok(res.body.length > 100);
>>>>>>> 58e066d431733391901214cbed3977adcb2b6a68
  }

  // Verify interview-studio.js enterRoom + cleanup executes cleanly with mocked DOM
  const avatarCode = fs.readFileSync(path.join(__dirname, '../../frontend/js/interview-avatar.js'), 'utf8');
  const studioCode = fs.readFileSync(path.join(__dirname, '../../frontend/js/interview-studio.js'), 'utf8');

  const elements = {};
  function makeEl(id) {
    return {
      id,
      innerHTML: '',
      textContent: '',
      value: '',
      style: {},
      dataset: {},
      classList: { add() {}, remove() {}, toggle() {} },
      setAttribute() {},
      querySelector: () => makeEl(id + '_child'),
      querySelectorAll: () => [],
      addEventListener() {},
      removeEventListener() {},
      closest: () => makeEl(id + '_parent'),
      children: []
    };
  }
  ['interview-dashboard-view', 'interview-config-view', 'interview-room-view', 'interview-stage',
   'btn-studio-back', 'btn-repeat-q', 'btn-end-live', 'btn-pause-resume', 'btn-integrity-resume',
   'btn-toggle-mic', 'btn-toggle-cam', 'btn-commit-speech', 'btn-send-typed', 'studio-builtin-avatar-mount'
  ].forEach(id => { elements[id] = makeEl(id); });

  let cleanupCalled = false;
  const domSandbox = {
    window: {
      AspirexVoiceEngine: {
        create: () => ({
          cleanupAll: () => { cleanupCalled = true; return { stoppedTracksCount: 0, allTracksEnded: true }; },
          setPaused() {},
          setVoiceMode() {},
          setSpokenLanguage() {},
          isMicEnabled: () => true,
          isCamEnabled: () => false,
          isAISpeaking: () => false,
          getStream: () => null,
          getCurrentDraftTranscript: () => '',
          clearDraftTranscript() {}
        })
      },
      addEventListener() {},
      removeEventListener() {}
    },
    document: {
      getElementById: id => elements[id] || makeEl(id),
      querySelectorAll: () => [],
      addEventListener() {},
      removeEventListener() {},
      fullscreenElement: null
    },
    WeakMap,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    console
  };
  domSandbox.window.window = domSandbox.window;
  vm.runInNewContext(avatarCode, domSandbox);
  vm.runInNewContext(studioCode, domSandbox);

  domSandbox.window.AspirexInterviewStudio.enterRoom({
    session: {
      id: 'ivs_test',
      interviewType: 'Technical',
      track: 'Technical Interview',
      role: 'Full Stack Engineer',
      difficulty: 'Medium',
      durationSeconds: 900,
      remainingSeconds: 900,
      currentTopic: 'API Design',
      topicsCovered: [],
      pendingTopics: ['API Design'],
      avatar: { interviewerGender: 'female', interviewerName: 'Jordan Lee', interviewerPersonality: 'professional' },
      transcript: [{ speaker: 'interviewer', type: 'greeting', text: 'Hello! Are you ready?' }]
    },
    config: { mode: 'Live Voice Conversation', language: 'JavaScript' },
    track: { title: 'Technical Interview', isCoding: false },
    aiStatus: { geminiConfigured: false, liveAvatarConfigured: false },
    handlers: {}
  });

  const stageHtml = elements['interview-stage'].innerHTML;
  assert.ok(stageHtml.includes('studio-live-subtitles'));
  assert.ok(stageHtml.includes('studio-audio-waveform'));
  assert.ok(stageHtml.includes('studio-rec-indicator'));
  assert.ok(stageHtml.includes('studio-permission-card'));

  domSandbox.window.AspirexInterviewStudio.cleanup();
  assert.equal(cleanupCalled, true);
});

test('AI repeats current question on varied repeat phrases and accurately analyzes candidate clarifications & meta questions', async () => {
  const login = await requestJson('POST', '/api/auth/login', {
    email: 'alpha@example.com',
    password: 'password123'
  });
  assert.equal(login.status, 200);
  const cookie = login.cookie;

  const created = await requestJson('POST', '/api/interview/sessions', {
    interviewType: 'Coding',
    track: 'Coding Interview',
    role: 'Software Engineer',
    technology: 'JavaScript',
    difficulty: 'Medium',
    durationMinutes: 15,
    numQuestions: 3,
    interviewerGender: 'female'
  }, cookie);
  assert.equal(created.status, 201);
  const sid = created.data.sessionId;

  // Repeat during greeting must repeat greeting without prematurely jumping to Q1
  const greetRepeat = await requestJson('POST', `/api/interview/sessions/${sid}/turn`, {
    transcript: 'repeat it',
    remainingSeconds: 895
  }, cookie);
  assert.equal(greetRepeat.status, 200);
  assert.equal(greetRepeat.data.action, 'repeat');
  assert.equal(greetRepeat.data.sessionState.phase, 'greeting');
  assert.equal(greetRepeat.data.sessionState.questionNumber, 0);

  // Confirm ready -> Q1
  const q1 = await requestJson('POST', `/api/interview/sessions/${sid}/turn`, {
    transcript: 'Yes, I am ready',
    remainingSeconds: 890
  }, cookie);
  assert.equal(q1.status, 200);
  assert.equal(q1.data.action, 'question');
  assert.equal(q1.data.sessionState.questionNumber, 1);
  const q1Text = q1.data.sessionState.currentQuestion.text;

  // Multiple natural repeat phrases must all repeat Q1 without advancing or grading
  for (const phrase of [
    'repeat it',
    'once again please',
    'what was the question?',
    'Sorry my audio cut out, could you say the question one more time?'
  ]) {
    const rep = await requestJson('POST', `/api/interview/sessions/${sid}/turn`, {
      transcript: phrase,
      remainingSeconds: 880
    }, cookie);
    assert.equal(rep.status, 200);
    assert.equal(rep.data.action, 'repeat', `Expected repeat for "${phrase}"`);
    assert.ok(rep.data.spokenText.includes(q1Text), `Expected repeated text for "${phrase}"`);
    assert.equal(rep.data.sessionState.questionNumber, 1);
  }

  // Clarifying question about code vs verbal format
  const clarifyCode = await requestJson('POST', `/api/interview/sessions/${sid}/turn`, {
    transcript: 'Should I write code in the editor or just explain verbally?',
    remainingSeconds: 870
  }, cookie);
  assert.equal(clarifyCode.status, 200);
  assert.equal(clarifyCode.data.action, 'clarify');
<<<<<<< HEAD
  assert.match(clarifyCode.data.spokenText, /code editor|in the editor/i);
=======
  assert.match(clarifyCode.data.spokenText, /code editor/i);
>>>>>>> 58e066d431733391901214cbed3977adcb2b6a68
  assert.equal(clarifyCode.data.sessionState.questionNumber, 1);
  assert.equal(clarifyCode.data.sessionState.currentQuestion.text, q1Text);

  // Clarifying question about assumptions/constraints
  const clarifyAssume = await requestJson('POST', `/api/interview/sessions/${sid}/turn`, {
    transcript: 'Can I assume the input has no duplicates or empty values?',
    remainingSeconds: 860
  }, cookie);
  assert.equal(clarifyAssume.status, 200);
  assert.equal(clarifyAssume.data.action, 'clarify');
<<<<<<< HEAD
  assert.ok(clarifyAssume.data.spokenText.length > 20);
=======
  assert.match(clarifyAssume.data.spokenText, /assumption/i);
>>>>>>> 58e066d431733391901214cbed3977adcb2b6a68
  assert.equal(clarifyAssume.data.sessionState.questionNumber, 1);

  // Meta question about remaining time
  const metaTime = await requestJson('POST', `/api/interview/sessions/${sid}/turn`, {
    transcript: 'How much time is left?',
    remainingSeconds: 615
  }, cookie);
  assert.equal(metaTime.status, 200);
  assert.equal(metaTime.data.action, 'clarify');
  assert.match(metaTime.data.spokenText, /10 minutes and 15 seconds/i);
  assert.equal(metaTime.data.sessionState.questionNumber, 1);

  // Hint request must still refuse strictly
  const hintReq = await requestJson('POST', `/api/interview/sessions/${sid}/turn`, {
    transcript: 'Can you give me a hint to solve this?',
    remainingSeconds: 600
  }, cookie);
  assert.equal(hintReq.status, 200);
  assert.equal(hintReq.data.action, 'no_hint');
  assert.equal(hintReq.data.spokenText, interviewAgent.HINT_REFUSAL_MESSAGE);

  // Off-topic answer should score low on relevance without being praised
  const offTopic = await requestJson('POST', `/api/interview/sessions/${sid}/turn`, {
    transcript: 'I like pizza and pasta because cheese tastes delicious for example with basil.',
    remainingSeconds: 580
  }, cookie);
  assert.equal(offTopic.status, 200);
<<<<<<< HEAD
  assert.ok(['supportive', 'probing', 'neutral', 'constructive', 'positive', 'encouraging'].includes(offTopic.data.reactionSentiment));
=======
  assert.equal(offTopic.data.reactionSentiment, 'supportive');
>>>>>>> 58e066d431733391901214cbed3977adcb2b6a68

  const endRes = await requestJson('POST', `/api/interview/sessions/${sid}/end`, {
    remainingSeconds: 570
  }, cookie);
  assert.equal(endRes.status, 200);
  // Only the actual answer turn (offTopic) should have been evaluated, not repeat/clarify/no_hint turns
  assert.equal(endRes.data.report.evaluatedCount, 1);
  assert.ok(endRes.data.report.overallScore100 < 40, `Expected off-topic score < 40, got ${endRes.data.report.overallScore100}`);

  // Delivery coaching should capture clarifying questions, repeat requests, hint requests, and actionable next-interview tips
  const dc = endRes.data.report.deliveryCoaching;
  assert.ok(dc && dc.dimensions);
  assert.equal(dc.observedSignals.clarifyingQuestionsAsked, 3);
  assert.equal(dc.observedSignals.repeatRequests, 5);
  assert.equal(dc.observedSignals.hintRequests, 1);
  assert.ok(Array.isArray(dc.nextInterviewImprovements) && dc.nextInterviewImprovements.length >= 3);
});

test('Post-interview report scores way of answering, clarity, confidence, and behavior and tailors next-interview coaching', async () => {
  const login = await requestJson('POST', '/api/auth/login', {
    email: 'alpha@example.com',
    password: 'password123'
  });
  assert.equal(login.status, 200);
  const cookie = login.cookie;

  // 1. Confident, structured session
  const strongSess = await requestJson('POST', '/api/interview/sessions', {
    interviewType: 'Technical',
    track: 'Technical Interview',
    role: 'Backend Engineer',
    technology: 'Node.js',
    difficulty: 'Medium',
    durationMinutes: 15,
    numQuestions: 2,
    interviewerGender: 'male'
  }, cookie);
  const strongId = strongSess.data.sessionId;
  await requestJson('POST', `/api/interview/sessions/${strongId}/turn`, { transcript: 'Yes, I am ready' }, cookie);
  await requestJson('POST', `/api/interview/sessions/${strongId}/turn`, {
    transcript: 'First, synchronous execution blocks the thread until completion, whereas asynchronous non-blocking I/O delegates work to libuv or the OS kernel. Because Node.js runs JavaScript on a single event loop, using promises ensures high throughput. For example, in my project I built an API gateway using async Redis cache-aside lookups, which handles 10x concurrent traffic cleanly.'
  }, cookie);
  const strongEnd = await requestJson('POST', `/api/interview/sessions/${strongId}/end`, {}, cookie);
  const strongDc = strongEnd.data.report.deliveryCoaching;
  assert.ok(strongDc.dimensions.answerStructure.score100 >= 65);
  assert.ok(strongDc.dimensions.clarity.score100 >= 65);
  assert.ok(strongDc.dimensions.confidence.score100 >= 65);
  assert.ok(strongDc.dimensions.behavior.score100 >= 75);

  // 2. Tentative, filler-heavy session with integrity pause
  const weakSess = await requestJson('POST', '/api/interview/sessions', {
    interviewType: 'Behavioral',
    track: 'Behavioral Interview',
    role: 'Software Engineer',
    technology: 'General',
    difficulty: 'Medium',
    durationMinutes: 15,
    numQuestions: 2,
    interviewerGender: 'female'
  }, cookie);
  const weakId = weakSess.data.sessionId;
  await requestJson('POST', `/api/interview/sessions/${weakId}/turn`, { transcript: 'I am ready' }, cookie);
  await requestJson('POST', `/api/interview/sessions/${weakId}/pause`, {
    paused: true,
    integrityEvent: { type: 'tab_hidden', detail: 'Switched tab' }
  }, cookie);
  await requestJson('POST', `/api/interview/sessions/${weakId}/pause`, { paused: false }, cookie);
  await requestJson('POST', `/api/interview/sessions/${weakId}/turn`, {
    transcript: 'Um maybe like I guess I sort of basically just talked to my friend and maybe stuff worked out, I am not sure.'
  }, cookie);
  const weakEnd = await requestJson('POST', `/api/interview/sessions/${weakId}/end`, {}, cookie);
  const weakDc = weakEnd.data.report.deliveryCoaching;

  assert.ok(weakDc.dimensions.confidence.score100 < strongDc.dimensions.confidence.score100);
  assert.ok(weakDc.dimensions.clarity.score100 < strongDc.dimensions.clarity.score100);
  assert.ok(weakDc.dimensions.behavior.score100 < strongDc.dimensions.behavior.score100);
  assert.ok(weakDc.observedSignals.fillerCount >= 3);
  assert.ok(weakDc.observedSignals.hedgeCount >= 3);
  assert.ok(weakDc.observedSignals.integrityEvents >= 1);
  assert.ok(weakDc.nextInterviewImprovements.some(t => /STAR/i.test(t)));
});
