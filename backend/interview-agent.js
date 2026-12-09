'use strict';

const https = require('https');
const crypto = require('crypto');
const models = require('./interview-models');

const HINT_REFUSAL_MESSAGE = 'During this interview, I cannot provide hints. Please answer based on your understanding.';

const TRACK_DEFAULT_TOPICS = {
  'Technical Interview': ['Web Architecture & Networking', 'Databases & Data Modeling', 'Asynchronous Programming & Concurrency', 'API Design & Security', 'System Scalability & Caching'],
  'HR Interview': ['Personal Background & Motivation', 'Teamwork & Conflict Resolution', 'Ownership & Problem Solving', 'Resilience & Growth Mindset', 'Career Goals & Culture Fit'],
  'Coding Interview': ['Arrays & Hash Maps', 'Two Pointers & Sliding Window', 'Stacks, Queues & Linked Lists', 'Trees, Graphs & Traversal', 'Dynamic Programming & Complexity'],
  'Behavioral Interview': ['Conflict Resolution & Empathy', 'Ownership & Accountability', 'Handling Ambiguity & Deadlines', 'Leadership & Mentorship', 'Learning From Setbacks'],
  'Behavioural Interview': ['Conflict Resolution & Empathy', 'Ownership & Accountability', 'Handling Ambiguity & Deadlines', 'Leadership & Mentorship', 'Learning From Setbacks'],
  'Mixed Interview': ['Core Technical Architecture', 'Algorithmic Problem Solving', 'Behavioral STAR Scenario', 'System Scalability & Trade-offs', 'Ownership & Communication'],
  'Communication Skills': ['Structured Explanation', 'Active Listening', 'Audience Awareness', 'Concise Communication', 'Handling Follow-up Questions'],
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

// Adaptive local question bank organized by interviewType and difficulty
const ADAPTIVE_BANK = {
  Technical: {
    Easy: [
      {
        topic: 'API & Web Foundations',
        q: 'In {{tech}}, what is the difference between synchronous and asynchronous execution, and when would you prefer one over the other?',
        keywords: ['synchronous', 'asynchronous', 'blocking', 'non-blocking', 'i/o', 'thread', 'promise', 'latency'],
        modelAnswer: 'Synchronous code blocks the current execution thread until an operation finishes, which is simple for CPU-bound steps. Asynchronous execution delegates I/O-bound work such as network or database calls without blocking, improving throughput and responsiveness.'
      },
      {
        topic: 'Data Modeling & Databases',
        q: 'How do database indexes speed up read queries, and what trade-off do they introduce for write operations?',
        keywords: ['index', 'b-tree', 'lookup', 'read', 'write', 'insert', 'update', 'storage', 'trade-off'],
        modelAnswer: 'Indexes maintain sorted data structures such as B-Trees that let the database locate rows in O(log N) instead of full table scans. The trade-off is extra disk/memory usage and slower writes because every insert, update, or delete must update the index.'
      },
      {
        topic: 'HTTP & REST APIs',
        q: 'What makes a REST API idempotent, and why is idempotency important for PUT and DELETE endpoints compared to POST?',
        keywords: ['idempotent', 'put', 'delete', 'post', 'retry', 'safe', 'duplicate', 'status code'],
        modelAnswer: 'An operation is idempotent if executing it multiple times produces the same server state as executing it once. PUT and DELETE are idempotent so clients can safely retry after network timeouts without creating duplicate resources, unlike POST.'
      }
    ],
    Medium: [
      {
        topic: 'Caching & Performance',
        q: 'When building a {{role}} service using {{tech}}, how would you design a caching layer, and how do you handle cache invalidation or stale reads?',
        keywords: ['cache', 'redis', 'ttl', 'invalidation', 'write-through', 'cache-aside', 'stale', 'eviction'],
        modelAnswer: 'A cache-aside strategy checks Redis before querying the primary database and populates the cache on misses with a bounded TTL. To prevent stale reads on writes, invalidate or update the cache key after committing the database transaction and guard against thundering herds with locks or jitter.'
      },
      {
        topic: 'Authentication & Security',
        q: 'Compare session-based authentication with stateless JWT tokens for a {{role}} application. How would you handle token revocation and XSS/CSRF protection?',
        keywords: ['jwt', 'session', 'httponly', 'xss', 'csrf', 'revocation', 'refresh token', 'samesite'],
        modelAnswer: 'Stateful sessions store session IDs server-side (e.g., Redis) for instant revocation, whereas JWTs carry signed claims verified statelessly. Storing refresh tokens in HttpOnly, Secure, SameSite cookies with short-lived access tokens mitigates XSS theft and CSRF while allowing refresh-token revocation.'
      },
      {
        topic: 'Concurrency & Reliability',
        q: 'How do race conditions happen in concurrent backend requests in {{tech}}, and what database or application mechanisms prevent double-processing?',
        keywords: ['race condition', 'lock', 'transaction', 'isolation', 'optimistic', 'idempotency key', 'atomic'],
        modelAnswer: 'Race conditions occur when concurrent requests interleave read-modify-write cycles on shared state. They are prevented via database transactions with appropriate isolation levels, optimistic locking (version columns), pessimistic row locks (SELECT FOR UPDATE), or atomic operations and idempotency keys.'
      }
    ],
    Hard: [
      {
        topic: 'Distributed Systems & Scale',
        q: 'Suppose a {{tech}} microservice supporting your {{role}} team suddenly sees a 10x traffic spike and database connection exhaustion. Walk through how you diagnose and architect a resilient fix.',
        keywords: ['connection pool', 'backpressure', 'rate limit', 'queue', 'read replica', 'circuit breaker', 'sharding', 'latency'],
        modelAnswer: 'First inspect metrics (p99 latency, active DB connections, slow queries) and shed load via rate limiting and circuit breakers. Introduce connection pooling (e.g., PgBouncer), offload non-critical writes to message queues, cache hot reads in Redis, and scale reads with replicas or horizontal sharding.'
      },
      {
        topic: 'Consistency & CAP Trade-offs',
        q: 'Explain the CAP theorem and how you would decide between strong consistency and eventual consistency for a distributed system in {{tech}}.',
        keywords: ['cap', 'consistency', 'availability', 'partition', 'eventual', 'quorum', 'consensus', 'trade-off'],
        modelAnswer: 'Under a network partition, a distributed data store must choose between Consistency (every read sees the latest write) and Availability (every request receives a non-error response). Financial balances or inventory locks require CP/strong consistency, whereas feeds, analytics, or counters favor AP with eventual consistency and conflict resolution.'
      }
    ]
  },
  Coding: {
    Easy: [
      {
        topic: 'Arrays & Hash Maps',
        isCoding: true,
        q: 'Given an array of integers and a target sum, design an O(N) solution to find two distinct indices whose values sum to the target. Explain your time and space complexity.',
        keywords: ['hash map', 'o(n)', 'complement', 'lookup', 'time complexity', 'space complexity', 'edge case'],
        starterCode: 'function twoSum(nums, target) {\n  // Return indices [i, j] in O(N) time\n  \n}\n',
        modelAnswer: 'Iterate once while maintaining a hash map of value -> index. For each element x, check if (target - x) already exists in the map; if so return both indices. Time complexity is O(N) and auxiliary space complexity is O(N).'
      },
      {
        topic: 'Strings & Sliding Window',
        isCoding: true,
        q: 'How would you check if two strings are valid anagrams in {{language}}, and what are the time/space trade-offs between sorting and frequency counting?',
        keywords: ['frequency', 'hash map', 'sorting', 'o(n)', 'o(n log n)', 'unicode', 'length'],
        starterCode: 'function isAnagram(s, t) {\n  // Compare character frequencies\n  \n}\n',
        modelAnswer: 'First verify equal length. Sorting takes O(N log N) time and O(1) or O(N) space, while a character frequency map takes O(N) time and O(K) space where K is the alphabet size.'
      }
    ],
    Medium: [
      {
        topic: 'Sliding Window & Substrings',
        isCoding: true,
        q: 'Write an algorithm to find the length of the longest substring without repeating characters. Walk through how your sliding window shrinks and what complexity it achieves.',
        keywords: ['sliding window', 'two pointers', 'set', 'hash map', 'o(n)', 'duplicate', 'left pointer'],
        starterCode: 'function lengthOfLongestSubstring(s) {\n  // Sliding window with last-seen index map\n  \n}\n',
        modelAnswer: 'Maintain a sliding window [left, right] and a map from character to its last seen index. When encountering a duplicate inside the window, advance left to max(left, lastSeen + 1) and track the maximum window length. Runs in O(N) time and O(min(N, charset)) space.'
      },
      {
        topic: 'Stacks & Monotonic Structures',
        isCoding: true,
        q: 'Given daily temperatures or stock prices, how do you use a monotonic stack to find the next greater element for each position in linear time?',
        keywords: ['monotonic stack', 'o(n)', 'index', 'pop', 'amortized', 'push'],
        starterCode: 'function nextGreater(nums) {\n  // Use a monotonic decreasing stack of indices\n  \n}\n',
        modelAnswer: 'Store indices in a monotonic decreasing stack. Whenever the current value exceeds the value at the stack top, pop indices and record the current element as their next greater value. Each element is pushed and popped at most once, yielding O(N) time and O(N) space.'
      }
    ],
    Hard: [
      {
        topic: 'Design & LRU Cache',
        isCoding: true,
        q: 'Design an LRU Cache supporting O(1) get and put operations. Which two data structures do you combine, and how do you handle capacity eviction cleanly?',
        keywords: ['lru', 'hash map', 'doubly linked list', 'o(1)', 'eviction', 'head', 'tail'],
        starterCode: 'class LRUCache {\n  constructor(capacity) {\n    // Hash map + doubly linked list\n  }\n  get(key) {}\n  put(key, value) {}\n}\n',
        modelAnswer: 'Combine a Hash Map (key -> node) for O(1) lookup with a Doubly Linked List ordered by recency. On get or put, move the node to the most-recent head; when capacity is exceeded, evict the tail node and delete its key from the map in O(1) time.'
      },
      {
        topic: 'Graphs & Shortest Path',
        isCoding: true,
        q: 'How would you detect a cycle in a directed dependency graph (such as build tasks) and produce a valid topological order if none exists?',
        keywords: ['topological sort', 'kahn', 'indegree', 'dfs', 'cycle', 'directed graph', 'o(v+e)'],
        starterCode: 'function findOrder(numTasks, prerequisites) {\n  // Kahn BFS or 3-color DFS\n  \n}\n',
        modelAnswer: 'Use Kahn’s algorithm with an indegree array and a queue of zero-indegree nodes, or 3-state DFS (unvisited, visiting, visited). If the processed node count is less than total vertices, a cycle exists. Complexity is O(V + E) time and space.'
      }
    ]
  },
  HR: {
    Easy: [
      {
        topic: 'Background & Motivation',
        q: 'Tell me about your background in {{tech}} and what motivates you to target a {{role}} position.',
        keywords: ['background', 'projects', 'motivation', 'learning', 'role', 'impact', 'skills'],
        modelAnswer: 'Summarize current academic/professional focus, highlight 1-2 relevant projects built with the target stack, and connect your strengths to what the role demands.'
      },
      {
        topic: 'Strengths & Growth Areas',
        q: 'What is your strongest engineering or collaboration habit, and what is one skill you are actively working to improve right now?',
        keywords: ['strength', 'example', 'growth', 'improvement', 'feedback', 'practice', 'action'],
        modelAnswer: 'Name a concrete strength backed by an example, then share a genuine growth area along with specific steps and measurable progress you are making.'
      }
    ],
    Medium: [
      {
        topic: 'Teamwork & Communication',
        q: 'Tell me about a time you had to explain a complex {{tech}} issue to a non-technical teammate or stakeholder. How did you align everyone?',
        keywords: ['communication', 'stakeholder', 'clarity', 'trade-off', 'outcome', 'collaboration'],
        modelAnswer: 'Use STAR: explain the context, avoid jargon by focusing on user/business impact, outline options with trade-offs, and share the resulting team alignment.'
      },
      {
        topic: 'Prioritization & Deadlines',
        q: 'Describe a situation where you faced competing deadlines or changing requirements near a delivery milestone. How did you prioritize?',
        keywords: ['priority', 'deadline', 'scope', 'communication', 'trade-off', 'delivered', 'result'],
        modelAnswer: 'Describe how you broke down tasks by impact and risk, communicated proactively with stakeholders on scope trade-offs, and delivered core functionality reliably.'
      }
    ],
    Hard: [
      {
        topic: 'Ethics & High-Stakes Pushback',
        q: 'Have you ever disagreed with a senior teammate or manager on a release quality or technical decision? How did you handle that pushback professionally?',
        keywords: ['disagreement', 'data', 'respect', 'ownership', 'risk', 'compromise', 'result'],
        modelAnswer: 'Present objective evidence or benchmarks calmly, listen to constraints, propose a low-risk mitigation or experiment, and commit constructively once a team decision is made.'
      }
    ]
  },
  Behavioral: {
    Easy: [
      {
        topic: 'Ownership & Initiative',
        q: 'Tell me about a project or bug where you took ownership beyond what was explicitly assigned to you. What was the impact?',
        keywords: ['situation', 'task', 'action', 'result', 'ownership', 'initiative', 'impact'],
        modelAnswer: 'Frame with STAR: clarify the gap you noticed, the concrete actions you took independently, and the measurable improvement for users or teammates.'
      }
    ],
    Medium: [
      {
        topic: 'Conflict Resolution (STAR)',
        q: 'Describe a technical or interpersonal disagreement within a project team. What steps did you take to resolve it using objective evidence?',
        keywords: ['situation', 'conflict', 'listening', 'benchmark', 'compromise', 'result', 'team'],
        modelAnswer: 'Detail the Situation and conflicting views, how you facilitated a calm comparison of pros/cons or benchmarks, and the positive final Result for the team.'
      },
      {
        topic: 'Failure & Resilience',
        q: 'Walk me through a time a feature you built failed in testing or production. What caused it, how did you recover, and what safeguard did you add?',
        keywords: ['mistake', 'root cause', 'recovery', 'testing', 'monitoring', 'lesson', 'prevention'],
        modelAnswer: 'Own the root cause candidly without blaming others, explain the immediate mitigation, and describe the lasting test, check, or process change implemented afterward.'
      }
    ],
    Hard: [
      {
        topic: 'Ambiguity & System-Wide Leadership',
        q: 'Tell me about a time you had to lead or deliver a {{tech}} initiative with unclear requirements and tight constraints. How did you create structure and de-risk delivery?',
        keywords: ['ambiguity', 'milestones', 'alignment', 'risk', 'prototype', 'metrics', 'outcome'],
        modelAnswer: 'Explain how you defined clear assumptions, validated unknowns early with small prototypes, aligned stakeholders on milestones, and measured success objectively.'
      }
    ]
  }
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

function normalizeTextForComparison(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function isDuplicateQuestion(candidateText, previousQuestions) {
  const normCand = normalizeTextForComparison(candidateText);
  if (!normCand) return false;
  const candTokens = new Set(normCand.split(' ').filter(w => w.length > 2));
  for (const prev of previousQuestions || []) {
    const normPrev = normalizeTextForComparison(prev);
    if (!normPrev) continue;
    if (normPrev === normCand) return true;
    const prevTokens = new Set(normPrev.split(' ').filter(w => w.length > 2));
    if (candTokens.size >= 5 && prevTokens.size >= 5) {
      let overlap = 0;
      for (const t of candTokens) {
        if (prevTokens.has(t)) overlap++;
      }
      const similarity = overlap / Math.max(candTokens.size, prevTokens.size);
      if (similarity >= 0.8) return true;
    }
  }
  return false;
}

function stepAdaptiveDifficulty(currentDifficulty, evalObj) {
  const levels = ['Easy', 'Medium', 'Hard'];
  const idx = Math.max(0, levels.indexOf(currentDifficulty || 'Medium'));
  if (!evalObj) return levels[idx];
  const score = Number(evalObj.score10 || 5);
  if (score >= 7.8 && idx < 2) return levels[idx + 1];
  if (score < 4.8 && idx > 0) return levels[idx - 1];
  return levels[idx];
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
    /\bexplain (how to solve|the answer|the solution)\b/,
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
  if (words.length > 26) return false;
  if (words.length > 14 && /\b(because|therefore|for example|the complexity is|my approach|situation|task|action|result)\b/.test(norm)) {
    return false;
  }
  const repeatPatterns = [
    /\brepeat\b/,
    /\bonce again\b/,
    /\bone more time\b/,
    /\bonce more\b/,
    /\b(say|ask|read|tell me|speak)\s+(it|that|the question|this)?\s*again\b/,
    /\b(pardon|pardon me|come again|restate)\b/,
    /\b(didn'?t|did not|couldn'?t|could not|can'?t|cannot)\s+(catch|hear|get|understand)\b/,
    /\bhear (that|it|the question) again\b/,
    /\bmissed (that|it|the question|what you (said|asked))\b/,
    /\bwhat (was|is) (the|your) question\b/,
    /\bwhat did you (ask|say)\b/,
    /\bwhat are you asking\b/,
    /^(sorry\s+what|excuse me|say what)$/
  ];
  return repeatPatterns.some(rx => rx.test(norm));
}

function isReadyConfirmation(text) {
  const norm = String(text || '').toLowerCase().replace(/[^a-z0-9\s']/g, ' ').replace(/\s+/g, ' ').trim();
  if (!norm) return false;
  if (isRepeatQuestionRequest(text) || isHintOrHelpRequest(text)) return false;
  if (String(text || '').includes('?')) return false;
  if (/^(what|how|why|when|where|who|which|can you|could you|would you)\b/.test(norm)) return false;
  if (/\b(not ready|not yet|wait|hold on|one second|give me a moment|no)\b/.test(norm)) return false;
  return /\b(yes|yeah|yep|ready|sure|okay|ok|let'?s go|let'?s start|let'?s begin|begin|start|go ahead|i am ready|i'?m ready|proceed|continue|good to go|sounds good|all set|definitely|of course)\b/.test(norm);
}

function isMetaInterviewQuestion(text) {
  const norm = String(text || '').toLowerCase().replace(/[^a-z0-9\s']/g, ' ').replace(/\s+/g, ' ').trim();
  if (!norm || norm.split(' ').length > 20) return false;
  return (
    /\b(how much time|time left|time remaining|how many minutes)\b/.test(norm) ||
    /\b(how many questions|questions left|questions remaining|what question number|which question)\b/.test(norm) ||
    /\b(what topic|what is the topic|what role|what difficulty|which track)\b/.test(norm)
  );
}

function buildMetaInterviewResponse(session, text) {
  const norm = String(text || '').toLowerCase();
  const mins = Math.floor((Number(session.remainingSeconds) || 0) / 60);
  const secs = Math.floor((Number(session.remainingSeconds) || 0) % 60);
  const timeStr = mins > 0 ? `${mins} minute${mins === 1 ? '' : 's'} and ${secs} second${secs === 1 ? '' : 's'}` : `${secs} seconds`;
  const totalQ = Number(session.targetQuestions) || 4;
  const currentQNum = Number(session.questionNumber) || 0;
  const remainingQ = Math.max(0, totalQ - currentQNum);

  const parts = [];
  if (/\b(time|minutes)\b/.test(norm)) {
    parts.push(`You have ${timeStr} remaining in this interview.`);
  }
  if (/\b(question|questions|far)\b/.test(norm)) {
    if (session.phase === 'greeting' || !session.currentQuestion) {
      parts.push(`We haven't started the ${totalQ} interview questions yet.`);
    } else {
      parts.push(`We are currently on question ${currentQNum} of ${totalQ} (${remainingQ} main question${remainingQ === 1 ? '' : 's'} remaining after this).`);
    }
  }
  if (/\b(topic|role|difficulty|track)\b/.test(norm) || !parts.length) {
    parts.push(`This is a ${session.currentDifficulty || session.difficulty}-level ${session.track} for ${session.role}, currently focused on ${session.currentTopic || session.track}.`);
  }

  if (session.currentQuestion) {
    parts.push(`Here is the current question again: ${session.currentQuestion.text}`);
  } else {
    parts.push('Whenever you are ready, just say "I am ready" to begin.');
  }
  return parts.join(' ');
}

function isClarificationRequest(text, codeText) {
  const raw = String(text || '').trim();
  const norm = raw.toLowerCase().replace(/[^a-z0-9\s']/g, ' ').replace(/\s+/g, ' ').trim();
  if (!norm) return false;
  const cleanCode = String(codeText || '').replace(/\/\/.*|#.*/g, '').replace(/\b(todo|pass)\b/gi, '').trim();
  if (cleanCode.length > 35 && /\b(return|for|while|if|map|set|dict|class|function|def|=>)\b/i.test(cleanCode)) {
    return false;
  }
  const words = norm.split(' ').filter(Boolean);
  if (words.length > 28) return false;
  if (words.length > 16 && /\b(because|therefore|for example|first|second|o\(n\)|o\(1\)|time complexity|space complexity|situation|task|action|result)\b/.test(norm)) {
    return false;
  }
  const hasQuestionMark = raw.includes('?') && words.length <= 24;
  const startsInterrogative = /^(can i|could i|should i|do i|do we|did you|do you|are we|is it|is this|is there|would you|what do you mean|what does|which |how should i|could you clarify|can you clarify|clarify|rephrase|explain the question|explain what you mean)\b/.test(norm);
  const hasClarifyPhrase = /\b(clarify|rephrase|meaning of|what do you mean|what does .+ mean|can i assume|should i assume|write code or|code or explain|verbal or code|which language|what language|time or space|what constraints|any constraints|edge cases to)\b/.test(norm);
  return hasQuestionMark || startsInterrogative || hasClarifyPhrase;
}

function buildLocalClarificationResponse(session, activeQ, candidateQuestion) {
  const norm = String(candidateQuestion || '').toLowerCase();
  const topic = (activeQ && activeQ.topic) || session.currentTopic || session.track;
  const qText = (activeQ && activeQ.text) || '';

  if (/\b(code|coding|implement|write|editor|verbal|explain|pseudocode)\b/.test(norm)) {
    if ((activeQ && activeQ.isCoding) || session.interviewType === 'Coding') {
      return `You can write your implementation in the code editor and walk me through your logic, edge cases, and time/space complexity verbally. Let's continue with the question: ${qText}`;
    }
    return `A clear verbal or typed conceptual explanation works best here—you don't need to write full code unless a short snippet helps illustrate your point. Whenever you're ready, please answer: ${qText}`;
  }

  if (/\b(language|javascript|python|java|c\+\+|typescript|sql)\b/.test(norm)) {
    const lang = session.language || session.technology || 'your preferred programming language';
    return `You are welcome to use ${lang}, or whichever supported language you are most comfortable with in the editor. Please go ahead with your approach for: ${qText}`;
  }

  if (/\b(assume|assumption|constraint|sorted|duplicate|empty|null|negative|size|range|input|output|scale|single server|distributed)\b/.test(norm)) {
    return `Good clarifying question. You can state reasonable assumptions explicitly—such as input size, edge cases like empty or duplicate values, or scale constraints—and explain how your approach handles them. Please share your answer to: ${qText}`;
  }

  if (/\b(time|space|complexity|optimize|big o)\b/.test(norm)) {
    return `Focus on an efficient solution and explain both the time and space complexity trade-offs clearly. Please proceed with your answer to: ${qText}`;
  }

  if (/\b(rephrase|clarify|explain|mean|meaning|understand|break down)\b/.test(norm)) {
    return `Sure—without giving away hints, this question on ${topic} is asking you to explain the core mechanism, key trade-offs, and how you would apply it in practice. Here is the question again: ${qText}`;
  }

  return `Good question. Keep your focus on ${topic} within a ${session.role} context, state any reasonable assumptions you make, and walk through your reasoning clearly. Here is the question again: ${qText}`;
}

function buildTopicsPool(config) {
  const track = config.track || 'Technical Interview';
  const interviewType = config.interviewType || models.normalizeInterviewType(null, track);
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
  const typeDefaultKey = `${interviewType} Interview`;
  const defaults = TRACK_DEFAULT_TOPICS[track] || TRACK_DEFAULT_TOPICS[typeDefaultKey] || TRACK_DEFAULT_TOPICS['Technical Interview'];
  for (const d of defaults) {
    if (!pool.includes(d)) pool.push(d);
  }
  return pool.slice(0, Math.max(5, Number(config.numQuestions) || 5));
}

function buildGreetingMessage(session) {
  const firstName = String(session.candidateName || 'Candidate').split(' ')[0];
  const interviewerName = session.avatar.interviewerName;
  const personality = session.avatar.interviewerPersonality;
  const trackLabel = session.track || `${session.interviewType} Interview`;
  const topicNote = session.technology
    ? ` focusing on ${session.technology}${session.topic ? ` (${session.topic})` : ''}`
    : (session.topic ? ` focusing on ${session.topic}` : '');

  if (personality === 'friendly') {
    return `Good day ${firstName}! I'm ${interviewerName}, and I'm really glad to meet you for your ${trackLabel}${topicNote}. Feel free to speak naturally—I'm listening. Are you ready to begin?`;
  }
  if (personality === 'strict-corporate') {
    return `Hello ${firstName}. I am ${interviewerName}, conducting your ${trackLabel}${topicNote} today. Please answer clearly and concisely. Are you ready to begin?`;
  }
<<<<<<< HEAD
  return `Hi ${firstName}! I'm ${interviewerName}, and I'm glad to meet you for your ${trackLabel}${topicNote}. Take your time, speak naturally, and let me know when you're ready to begin!`;
=======
  return `Good day ${firstName}. Welcome to your ${trackLabel}${topicNote}. I am ${interviewerName}, and I will be conducting your interview today. Are you ready to begin?`;
>>>>>>> 58e066d431733391901214cbed3977adcb2b6a68
}

function buildRealtimeSystemInstructions(session) {
  const personalityRule = PERSONALITY_PROMPTS[session.avatar.interviewerPersonality] || PERSONALITY_PROMPTS.professional;
  return `You are ${session.avatar.interviewerName}, an experienced human interviewer conducting a live ${session.track} (${session.interviewType}) on ASPIREX.
Candidate Name: ${session.candidateName || 'Candidate'}
Target Role: ${session.role}
Technology / Focus: ${session.technology || session.language || 'General'}
Topic Scope: ${session.topic || session.topicsPool.join(', ')}
Initial Difficulty: ${session.difficulty} | Current Adaptive Difficulty: ${session.currentDifficulty}
Experience Level: ${session.experience}
${session.company ? `Company Style: ${session.company}` : ''}
${session.resumeSummary ? `Resume Context: ${session.resumeSummary}` : ''}

COMMUNICATION STYLE:
${personalityRule}

STRICT INTERVIEW RULES (NON-NEGOTIABLE):
1. Conduct the interview naturally via voice: start with a brief greeting asking if the candidate is ready, wait for confirmation, then ask one focused question at a time.
2. Stay strictly within the selected interview type (${session.interviewType}) and subject (${session.technology || 'General'}). Never ask unrelated or repeated questions.
3. Adapt dynamically to the candidate's answer: probe deeper concepts, ask practical or scenario-based follow-ups, and raise or lower difficulty based on response quality.
4. STRICT NO-HINTS POLICY:
   - NEVER provide hints, clues, keyword suggestions, or partial solutions.
   - NEVER reveal expected answers or explain how to solve the question during the interview.
   - NEVER disclose evaluation scores, rubrics, or internal judgments during the interview.
   - If the candidate asks for a hint, help, or the answer, say verbatim: "${HINT_REFUSAL_MESSAGE}"
5. Keep each spoken turn concise (2 to 4 sentences) so the conversation flows naturally like a real human interview.
6. If the candidate asks you to repeat the question (e.g., "repeat it", "once again", "say that again"), repeat the exact current question clearly once again without advancing or giving extra hints.
7. If the candidate asks a clarifying question about constraints, format, or scope, analyze what they asked, answer accurately and concisely without hints, and keep the current question active until they answer.`;
}

function createInterviewSession(user, body, env) {
  const validation = models.validateSessionConfig(body);
  if (!validation.valid) {
    const err = new Error(validation.errors[0] || 'Invalid interview configuration.');
    err.statusCode = 400;
    throw err;
  }
  const cfg = validation.sanitized;
  const gender = cfg.interviewerGender;
  const defaultAvatarId = gender === 'male' ? 'male-professional-v1' : 'female-professional-v1';
  const defaultVoiceId = gender === 'male' ? 'Puck' : 'Kore';
  const interviewerAvatarId = body.interviewerAvatarId === defaultAvatarId ? body.interviewerAvatarId : defaultAvatarId;
  const interviewerVoiceId = body.interviewerVoiceId === defaultVoiceId ? body.interviewerVoiceId : defaultVoiceId;
  const interviewerName = gender === 'male' ? 'Alex Morgan' : 'Jordan Lee';

  const topicsPool = buildTopicsPool({
    track: cfg.track,
    interviewType: cfg.interviewType,
    technology: cfg.technology,
    topic: cfg.topic,
    numQuestions: cfg.numQuestions,
    resumeSkills: body.resumeSkills,
    resumeProjects: body.resumeProjects
  });

  const providerCfg = getProviderConfig(env);
  const sessionId = 'ivs_' + crypto.randomUUID();
  const startDifficulty = cfg.difficulty;

  const session = {
    id: sessionId,
    userId: user.id,
    candidateName: user.name || 'Candidate',
    status: 'active',
    phase: 'greeting', // 'greeting' -> 'questioning' -> 'ended'
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    interviewType: cfg.interviewType,
    track: cfg.track,
    role: cfg.role,
    technology: cfg.technology,
    topic: cfg.topic,
    company: cfg.company,
    language: cfg.language,
    spokenLanguage: cfg.spokenLanguage,
    experience: cfg.experience,
    difficulty: startDifficulty,
    currentDifficulty: startDifficulty,
    difficultyHistory: [startDifficulty],
    knowledgeLevel: startDifficulty === 'Hard' ? 'Intermediate' : 'Foundational',
    mode: cfg.mode,
    targetQuestions: cfg.numQuestions,
    durationMinutes: cfg.durationMinutes,
    durationSeconds: cfg.durationMinutes * 60,
    remainingSeconds: cfg.durationMinutes * 60,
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
      interviewerPersonality: cfg.interviewerPersonality,
      speakingSpeed: cfg.speakingSpeed
    },
    resumeContext: {
      skills: Array.isArray(body.resumeSkills) ? body.resumeSkills.slice(0, 12) : [],
      projects: Array.isArray(body.resumeProjects) ? body.resumeProjects.slice(0, 6) : []
    },
    resumeSummary: body.resumeSummary ? String(body.resumeSummary).slice(0, 1500) : '',
    topicsPool,
    topicsCovered: [],
    pendingTopics: topicsPool.slice(),
    currentTopic: topicsPool[0] || cfg.track,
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
    interviewType: session.interviewType || models.normalizeInterviewType(null, session.track),
    track: session.track,
    role: session.role,
    technology: session.technology,
    topic: session.topic,
    company: session.company,
    language: session.language,
    spokenLanguage: session.spokenLanguage,
    experience: session.experience,
    difficulty: session.difficulty,
    currentDifficulty: session.currentDifficulty || session.difficulty,
    difficultyHistory: session.difficultyHistory || [session.difficulty],
    mode: session.mode,
    provider: session.provider,
    avatar: session.avatar,
    targetQuestions: session.targetQuestions,
    questionNumber: session.questionNumber,
    durationMinutes: session.durationMinutes || Math.round((session.durationSeconds || 900) / 60),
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
          questionType: session.currentQuestion.questionType || session.interviewType,
          difficulty: session.currentQuestion.difficulty,
          isFollowUp: Boolean(session.currentQuestion.isFollowUp),
          isCoding: Boolean(session.currentQuestion.isCoding || session.currentQuestion.starterCode),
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

// Calibrated local semantic evaluator across all 6 core criteria
function normalizeForKeywordMatching(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\bhashmap\b/g, 'hash map')
    .replace(/\bdictionary\b/g, 'hash map')
    .replace(/\bnon[\s-]?blocking\b/g, 'non-blocking')
    .replace(/\btrade[\s-]?offs?\b/g, 'trade-off')
    .replace(/\bcache[\s-]?aside\b/g, 'cache-aside')
    .replace(/\bwrite[\s-]?through\b/g, 'write-through')
    .replace(/\bhttp[\s-]?only\b/g, 'httponly')
    .replace(/\bsame[\s-]?site\b/g, 'samesite')
    .replace(/\blinear time\b/g, 'o(n)')
    .replace(/\bconstant time\b/g, 'o(1)')
    .replace(/\blogarithmic time\b/g, 'o(log n)');
}

function evaluateLocally(questionObj, answerText, codeText, session) {
  const combined = `${answerText || ''} ${codeText || ''}`.trim();
  const norm = normalizeForKeywordMatching(combined);
  const words = norm.split(/[^a-z0-9_+#.-]+/).filter(Boolean);
  const uniqueWords = new Set(words);
  const wordCount = words.length;

  // Detect non-substantive or placeholder answers accurately
  const isNonAnswer = wordCount < 6 || /\b(i don'?t know|no idea|not sure|skip|pass|nothing|cannot answer)\b/i.test(norm) && wordCount < 14;

  const keywords = Array.isArray(questionObj && questionObj.keywords) ? questionObj.keywords : [];
  const qWords = String(questionObj && questionObj.text || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 3);
  const matchedKeywords = keywords.filter(k => {
    const kl = String(k).toLowerCase();
    if (norm.includes(kl)) return true;
    const parts = kl.split(/\s+/).filter(p => p.length > 3);
    return parts.length > 0 && parts.every(p => norm.includes(p.slice(0, Math.max(4, p.length - 1))));
  });
  const missedKeywords = keywords.filter(k => !matchedKeywords.includes(k));

  const qOverlap = qWords.filter(qw => uniqueWords.has(qw)).length;
  const hasTopicGrounding = matchedKeywords.length > 0 || qOverlap >= 2;

  const hasExample = /\b(for example|e\.g\.|instance|suppose|scenario|in practice|like when|used in|in my project|at work)\b/i.test(combined);
  const hasReasoning = /\b(because|therefore|since|so that|trade-?off|complexity|advantage|disadvantage|whereas|however|instead|when|result|prevent|avoid)\b/i.test(combined);
  const hasStructure = /\b(first|second|third|finally|step|1\)|2\)|summary|overall|situation|task|action|result)\b/i.test(combined) || wordCount >= 38;
  const mentionsComplexity = /\bo\(|time complexity|space complexity|latency|throughput|memory|scale|edge case|bottleneck\b/i.test(combined);
  const hasStarMarkers = /\b(situation|task|action|result|outcome|impact|team|learned)\b/i.test(combined);

  // Check substantive code (ignoring TODO comments)
  const cleanCode = String(codeText || '').replace(/\/\/.*|#.*/g, '').replace(/\b(todo|pass)\b/gi, '').trim();
  const hasSubstantiveCode = cleanCode.length > 35 && /\b(return|for|while|if|map|set|dict|class|function|def|=>|push|pop)\b/i.test(cleanCode);

  const kwRatio = keywords.length ? matchedKeywords.length / keywords.length : Math.min(1, uniqueWords.size / 20);
  const lengthFactor = Math.min(1, wordCount / 48);
  const isOffTopic = !isNonAnswer && !hasTopicGrounding && !hasSubstantiveCode && keywords.length > 0;

  let technicalCorrectness;
  let conceptualUnderstanding;
  let communicationClarity;
  let relevance;
  let problemSolvingAbility;
  let completeness;

  if (isNonAnswer) {
<<<<<<< HEAD
    technicalCorrectness = 0;
    conceptualUnderstanding = 0;
    communicationClarity = 0;
    relevance = 0;
    problemSolvingAbility = 0;
    completeness = 0;
=======
    technicalCorrectness = 1.5;
    conceptualUnderstanding = 1.5;
    communicationClarity = clamp10(2.5 + Math.min(1.5, wordCount / 8));
    relevance = 2.0;
    problemSolvingAbility = 1.5;
    completeness = 1.5;
>>>>>>> 58e066d431733391901214cbed3977adcb2b6a68
  } else if (isOffTopic) {
    technicalCorrectness = 2.0;
    conceptualUnderstanding = 2.2;
    communicationClarity = clamp10(3.2 + (hasStructure ? 1.0 : 0.3));
    relevance = 1.8;
    problemSolvingAbility = 2.2;
    completeness = 2.0;
  } else {
    const isBehavioral = session && (session.interviewType === 'Behavioral' || session.interviewType === 'HR');
    const domainBonus = isBehavioral ? (hasStarMarkers ? 1.4 : 0) : ((mentionsComplexity ? 1.1 : 0) + (hasSubstantiveCode ? 1.2 : 0));

    technicalCorrectness = clamp10(2.4 + kwRatio * 5.2 + domainBonus + (hasTopicGrounding ? 0.8 : -0.8));
    conceptualUnderstanding = clamp10(2.5 + kwRatio * 4.4 + (hasReasoning ? 1.8 : 0) + lengthFactor * 1.1);
    communicationClarity = clamp10(3.4 + (wordCount >= 18 ? 2.2 : 0.4) + (hasStructure ? 2.2 : 0.5) + Math.min(1.4, uniqueWords.size / 28));
    relevance = clamp10(2.6 + kwRatio * 4.6 + (hasTopicGrounding ? 1.8 : -0.6) + (wordCount >= 12 ? 0.8 : 0));
    problemSolvingAbility = clamp10(2.4 + (hasReasoning ? 2.5 : 0.5) + (hasExample ? 1.8 : 0.4) + (hasSubstantiveCode ? 1.6 : 0) + kwRatio * 1.4);
    completeness = clamp10(2.2 + lengthFactor * 3.6 + kwRatio * 3.4 + (hasExample ? 0.8 : 0));
  }

  const practicalApplication = clamp10(2.4 + (hasExample ? 3.0 : 0.6) + (hasSubstantiveCode ? 2.0 : 0) + kwRatio * 1.8);
  const logicalExplanation = problemSolvingAbility;

  const avg10 = Math.round(((technicalCorrectness + conceptualUnderstanding + communicationClarity + relevance + problemSolvingAbility + completeness) / 6) * 10) / 10;
  const score100 = Math.round(avg10 * 10);

  let verdict = 'partially_correct';
  if (avg10 >= 7.2) verdict = 'correct';
  else if (avg10 < 4.6) verdict = 'incorrect';

  const strengths = [];
  if (matchedKeywords.length) strengths.push(`Addressed key concepts including ${matchedKeywords.slice(0, 3).join(', ')}.`);
  if (hasReasoning) strengths.push('Included causal reasoning or trade-off analysis.');
  if (hasExample) strengths.push('Grounded explanation with practical context or examples.');
  if (hasSubstantiveCode) strengths.push('Provided concrete algorithmic code structure.');
  if (!strengths.length) strengths.push(isNonAnswer ? 'Acknowledged the prompt; needs substantive technical or behavioral detail.' : 'Attempted to address the prompt directly.');

  const weaknesses = [];
  if (isNonAnswer) weaknesses.push('Response lacked actionable concepts or explanation—attempt a structured walkthrough even when unsure.');
  else if (isOffTopic) weaknesses.push(`Response did not directly address the question's core topic (${questionObj ? questionObj.topic : session.currentTopic}).`);
  if (missedKeywords.length) weaknesses.push(`Could deepen coverage of: ${missedKeywords.slice(0, 3).join(', ')}.`);
  if (!hasExample) weaknesses.push('Adding a concrete real-world example or scenario would strengthen the answer.');
  if (wordCount < 25) weaknesses.push('Response was relatively brief; expand on how and why the mechanism works.');

  const modelAnswer = (questionObj && questionObj.modelAnswer)
    ? questionObj.modelAnswer
    : `A complete response for ${questionObj ? questionObj.topic : session.currentTopic} should define the core mechanism clearly, compare trade-offs or complexity, and illustrate with a practical engineering scenario.`;

  return {
    technicalCorrectness,
    conceptualUnderstanding,
    communicationClarity,
    relevance,
    problemSolvingAbility,
    completeness,
    practicalApplication,
    logicalExplanation,
    score10: avg10,
    score100,
    verdict,
    conceptsAddressed: matchedKeywords.length ? matchedKeywords : (isNonAnswer ? [] : Array.from(uniqueWords).slice(0, 4)),
    missingOrIncorrectConcepts: missedKeywords.slice(0, 4),
    estimatedKnowledgeLevel: avg10 >= 7.8 ? 'Strong' : (avg10 >= 5.5 ? 'Intermediate' : 'Foundational'),
    strengths,
    weaknesses,
    suggestedImprovedAnswer: modelAnswer,
    idealAnswer: modelAnswer,
    explanation: `Evaluated across technical correctness, conceptual understanding, communication clarity, relevance, problem-solving ability, and completeness. ${modelAnswer}`,
    improvementRecommendations: weaknesses.slice(0, 2),
    recommendedTopics: [questionObj ? questionObj.topic : session.currentTopic, ...missedKeywords.slice(0, 2)].filter(Boolean)
  };
}

function interpolateBankQuestion(tpl, session) {
  const tech = session.technology || session.language || 'modern software systems';
  const role = session.role || 'Software Engineer';
  const lang = session.language || 'JavaScript';
  return String(tpl || '')
    .replace(/\{\{tech\}\}/g, tech)
    .replace(/\{\{role\}\}/g, role)
    .replace(/\{\{language\}\}/g, lang);
}

function pickLocalBankCandidate(session, nextDifficulty) {
  const iType = session.interviewType || 'Technical';
  const rotation = iType === 'Mixed'
    ? ['Technical', 'Coding', 'Behavioral', 'HR']
    : [iType];

  const startIdx = session.questionNumber % rotation.length;
  const orderedTypes = rotation.slice(startIdx).concat(rotation.slice(0, startIdx));
  const diffOrder = [nextDifficulty, 'Medium', 'Easy', 'Hard'].filter((v, i, a) => a.indexOf(v) === i);

  for (const t of orderedTypes) {
    const bucket = ADAPTIVE_BANK[t] || ADAPTIVE_BANK.Technical;
    for (const d of diffOrder) {
      const list = bucket[d] || [];
      for (const item of list) {
        const renderedQ = interpolateBankQuestion(item.q, session);
        if (!isDuplicateQuestion(renderedQ, session.previousQuestions)) {
          return {
            questionType: t,
            topic: item.topic,
            difficulty: d,
            questionText: renderedQ,
            keywords: item.keywords || [],
            modelAnswer: item.modelAnswer || '',
            isCoding: Boolean(item.isCoding),
            starterCode: item.starterCode || null
          };
        }
      }
    }
  }
  return null;
}

function buildContextualReaction(session, evalObj, answerText) {
  if (!evalObj) {
    return {
      sentiment: 'neutral',
      leadIn: FOLLOWUP_STYLES[session.avatar.interviewerPersonality] || 'Thank you.'
    };
  }
  const personality = session.avatar.interviewerPersonality || 'professional';
  const addressed = (evalObj.conceptsAddressed || []).slice(0, 2);
  const conceptPhrase = addressed.length ? addressed.join(' and ') : (session.currentTopic || 'that concept');
  const normAns = String(answerText || '').toLowerCase();
  const admittedUnsure = /\b(i don'?t know|no idea|not sure|can'?t recall|unsure)\b/i.test(normAns);

  if (evalObj.verdict === 'correct') {
    const leadIn = personality === 'friendly'
      ? `Spot on! I really liked how you explained ${conceptPhrase} clearly and grounded your reasoning.`
      : (personality === 'strict-corporate'
        ? `Accurate response. You covered ${conceptPhrase} cleanly and with solid technical depth.`
        : `That was a strong, well-structured explanation—especially your points on ${conceptPhrase}.`);
    return { sentiment: 'positive', leadIn };
  }

  if (evalObj.verdict === 'partially_correct') {
    const leadIn = addressed.length
      ? `You're on the right track with ${conceptPhrase}, though there are still a few practical angles and edge cases to unpack.`
      : `That gives a high-level overview, though we should dig deeper into the core mechanism and real-world trade-offs.`;
    return { sentiment: 'probing', leadIn };
  }

  if (admittedUnsure) {
    const leadIn = personality === 'friendly'
      ? `No problem at all—thank you for being candid. Let's note that area for later and shift to a different angle.`
      : `Understood, appreciate the honesty. We'll move forward and adjust the focus slightly.`;
    return { sentiment: 'supportive', leadIn };
  }

  if (evalObj.relevance <= 2.5) {
    const leadIn = `That didn't quite address the core focus of ${session.currentTopic || 'the question'}, so let's recalibrate with a fresh prompt.`;
    return { sentiment: 'supportive', leadIn };
  }

  const leadIn = `I see what you're aiming for, though that misses the core mechanism behind ${session.currentTopic || 'the prompt'}. Let's recalibrate with a fresh question.`;
  return { sentiment: 'supportive', leadIn };
}

function selectLocalNextQuestion(session, lastEval, lastAnswerText) {
  const targetDifficulty = session.currentDifficulty || session.difficulty;
  const seeded = session.seededQuestions || [];
  const unusedSeeded = seeded.find(q => q && q.q && !isDuplicateQuestion(q.q, session.previousQuestions));
  const reaction = buildContextualReaction(session, lastEval, lastAnswerText);

  const currentQ = session.currentQuestion;
  const canFollowUp = currentQ && !currentQ.isFollowUp && (currentQ.followUpDepth || 0) < 1 && session.questionNumber < session.targetQuestions;

  if (canFollowUp && lastEval && (lastEval.verdict === 'partially_correct' || lastEval.verdict === 'correct')) {
    const topic = currentQ.topic || session.currentTopic;
    const qType = currentQ.questionType || session.interviewType;
    let followQuestion;
    if (qType === 'Coding' || currentQ.isCoding) {
      followQuestion = lastEval.verdict === 'correct'
        ? `To take this further on ${topic}, how would your solution handle edge cases like empty or extreme inputs, and could you optimize the time or space complexity any further?`
        : `Before we move on from ${topic}, could you trace through a concrete input example step by step and state the exact time and space complexity?`;
    } else if (qType === 'HR' || qType === 'Behavioral') {
      followQuestion = lastEval.verdict === 'correct'
        ? `Looking back on that experience in ${topic}, what measurable outcome did it produce and what would you do differently next time?`
        : `To round out your example on ${topic}, what specific actions did you personally take, and what was the final result or lesson learned?`;
    } else {
      followQuestion = lastEval.verdict === 'correct'
        ? `To test this at a higher bar on ${topic}, how would your approach change under high scale, concurrency, or strict reliability constraints?`
        : `Before we move on from ${topic}, could you walk me through a concrete real-world scenario or failure case where this design could break?`;
    }
    if (!isDuplicateQuestion(followQuestion, session.previousQuestions)) {
      return {
        isFollowUp: true,
        action: 'ask_followup',
        reactionSentiment: reaction.sentiment,
        questionType: qType,
        topic,
        difficulty: targetDifficulty,
        questionText: followQuestion,
        spokenResponse: `${reaction.leadIn} ${followQuestion}`,
        keywords: currentQ.keywords || [],
        modelAnswer: currentQ.modelAnswer || '',
        isCoding: Boolean(currentQ.isCoding),
        starterCode: currentQ.starterCode || null
      };
    }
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
      : `${reaction.leadIn} Moving on to ${unusedSeeded.category || session.currentTopic}. `;
    return {
      isFollowUp: false,
      action: 'move_next_topic',
      reactionSentiment: reaction.sentiment,
      questionType: session.interviewType,
      topic: unusedSeeded.category || session.currentTopic,
      difficulty: unusedSeeded.difficulty || targetDifficulty,
      questionText: unusedSeeded.q,
      spokenResponse: `${opener}${unusedSeeded.q}`,
      keywords: unusedSeeded.keywords || [],
      modelAnswer: unusedSeeded.modelAnswer || '',
      isCoding: Boolean(unusedSeeded.starterCode || session.interviewType === 'Coding'),
      starterCode: unusedSeeded.starterCode || null
    };
  }

  const bankItem = pickLocalBankCandidate(session, targetDifficulty);
  if (bankItem) {
    const opener = session.questionNumber === 0
      ? `Great, let's begin with ${bankItem.topic}. `
      : `${reaction.leadIn} Let's move on to ${bankItem.topic}. `;
    return {
      isFollowUp: false,
      action: 'move_next_topic',
      reactionSentiment: reaction.sentiment,
      questionType: bankItem.questionType,
      topic: bankItem.topic,
      difficulty: bankItem.difficulty,
      questionText: bankItem.questionText,
      spokenResponse: `${opener}${bankItem.questionText}`,
      keywords: bankItem.keywords,
      modelAnswer: bankItem.modelAnswer,
      isCoding: bankItem.isCoding,
      starterCode: bankItem.starterCode
    };
  }

  const tech = session.technology || session.role || 'Software Engineering';
  const topic = session.currentTopic || session.track;
  const fallbackQ = `Question ${session.questionNumber + 1} on ${topic} (${targetDifficulty}): In ${tech}, how would you design, debug, and verify a reliable solution for ${topic}, and what trade-offs would you watch?`;
  const opener = session.questionNumber === 0
    ? `Great, let's start with ${topic}. `
    : `${reaction.leadIn} Let's move to ${topic}. `;

  return {
    isFollowUp: false,
    action: 'move_next_topic',
    reactionSentiment: reaction.sentiment,
    questionType: session.interviewType,
    topic,
    difficulty: targetDifficulty,
    questionText: fallbackQ,
    spokenResponse: `${opener}${fallbackQ}`,
    keywords: [topic.toLowerCase(), tech.toLowerCase(), 'trade-off', 'testing', 'reliability'],
    modelAnswer: `Strong answers clearly define ${topic} in ${tech}, analyze trade-offs or complexity, handle edge cases, and give a concrete example.`,
    isCoding: session.interviewType === 'Coding',
    starterCode: null
  };
}

async function processCandidateTurn(session, payload, callGeminiJson, env, db) {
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

  if (!answerText && !codeText) {
    return {
      action: 'clarify',
      spokenText: "I didn't catch that clearly. Whenever you're ready, please share your answer or ask me to repeat the question.",
      sessionState: getClientSafeSessionState(session)
    };
  }

  session.transcript.push({
    id: 'turn_' + crypto.randomUUID(),
    speaker: 'candidate',
    type: session.phase === 'greeting' ? 'greeting-reply' : 'answer',
    text: answerText + (codeText ? `\n[Code submitted: ${codeText.slice(0, 120)}...]` : ''),
    timestamp: new Date().toISOString()
  });

  // 1. Strict No-Hints Check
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

  // 2. Repeat-Question Check (works in both greeting & questioning phases)
  if (isRepeatQuestionRequest(answerText)) {
    const greetingFallback = (session.transcript.find(t => t.speaker === 'interviewer' && t.type === 'greeting') || {}).text || buildGreetingMessage(session);
    const repeatText = session.currentQuestion
      ? `Of course. Here is the question again: ${session.currentQuestion.text}`
      : `Of course. ${greetingFallback}`;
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

  // 2b. Meta-interview question check (time left, question count, topic)
  if (isMetaInterviewQuestion(answerText)) {
    const metaText = buildMetaInterviewResponse(session, answerText);
    session.transcript.push({
      id: 'turn_' + crypto.randomUUID(),
      speaker: 'interviewer',
      type: 'clarify',
      text: metaText,
      timestamp: new Date().toISOString()
    });
    return {
      action: 'clarify',
      spokenText: metaText,
      sessionState: getClientSafeSessionState(session)
    };
  }

  const hasGemini = Boolean(String(env.GEMINI_API_KEY || '').trim());

  // 3. Greeting -> Question 1 Transition
  if (session.phase === 'greeting') {
    if (isClarificationRequest(answerText, codeText)) {
      const clarifyGreeting = `This is a ${session.difficulty}-level ${session.track} (${session.interviewType}) for ${session.role}${session.technology ? ` focusing on ${session.technology}` : ''}. I will ask one question at a time and follow up on your answers. Whenever you're ready for the first question, just say "I am ready".`;
      session.transcript.push({
        id: 'turn_' + crypto.randomUUID(),
        speaker: 'interviewer',
        type: 'clarify',
        text: clarifyGreeting,
        timestamp: new Date().toISOString()
      });
      return {
        action: 'clarify',
        spokenText: clarifyGreeting,
        sessionState: getClientSafeSessionState(session)
      };
    }

    if (!isReadyConfirmation(answerText)) {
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
Interview Type: ${session.interviewType} (${session.track})
Role: ${session.role}
Technology: ${session.technology || session.language || 'General'}
Topic: ${session.currentTopic}
Difficulty: ${session.currentDifficulty}
Experience: ${session.experience}
${session.company ? `Company Style: ${session.company}` : ''}
${session.resumeSummary ? `Resume Context: ${session.resumeSummary}` : ''}

The candidate just confirmed they are ready to begin.
Generate the FIRST focused interview question tailored to ${session.interviewType} for ${session.role} (${session.experience}).
Style: ${PERSONALITY_PROMPTS[session.avatar.interviewerPersonality]}
NEVER include hints or answers in the spoken prompt.

Return strictly valid JSON:
{
  "topic": "<topic name>",
  "difficulty": "${session.currentDifficulty}",
  "isCoding": ${session.interviewType === 'Coding'},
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
            questionType: session.interviewType,
            topic: parsed.topic || session.currentTopic,
            difficulty: ['Easy', 'Medium', 'Hard'].includes(parsed.difficulty) ? parsed.difficulty : session.currentDifficulty,
            questionText: String(parsed.questionText),
            spokenResponse: String(parsed.spokenResponse || parsed.questionText),
            keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
            modelAnswer: String(parsed.modelAnswer || ''),
            isCoding: Boolean(parsed.isCoding || session.interviewType === 'Coding'),
            starterCode: firstQ.starterCode || null
          };
        }
      } catch (e) {
        // Fallback cleanly to local selection
      }
    }

    session.questionNumber = 1;
    session.currentTopic = firstQ.topic;
    session.currentDifficulty = firstQ.difficulty || session.currentDifficulty;
    if (!session.topicsCovered.includes(firstQ.topic)) session.topicsCovered.push(firstQ.topic);
    session.previousQuestions.push(firstQ.questionText);
    session.currentQuestion = {
      id: 'q_' + crypto.randomUUID(),
      text: firstQ.questionText,
      questionType: firstQ.questionType || session.interviewType,
      topic: firstQ.topic,
      difficulty: session.currentDifficulty,
      isFollowUp: false,
      followUpDepth: 0,
      isCoding: Boolean(firstQ.isCoding),
      keywords: firstQ.keywords || [],
      modelAnswer: firstQ.modelAnswer || '',
      starterCode: firstQ.starterCode || null
    };

    if (db) {
      models.recordQuestion(db, session, session.currentQuestion, session.questionNumber);
    }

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

  // 4. Analyze whether candidate is asking a clarifying question before grading as an answer
  const activeQ = session.currentQuestion;
  if (activeQ && isClarificationRequest(answerText, codeText)) {
    let clarifyText = '';
    if (hasGemini) {
      try {
        const clarifyPrompt = `You are ${session.avatar.interviewerName}, conducting a ${session.interviewType} interview (${session.track}) for ${session.role}.
Current Question (Topic: ${activeQ.topic}, Difficulty: ${activeQ.difficulty}):
"${activeQ.text}"

The candidate just asked or said:
"""
${answerText.slice(0, 1200)}
"""

Analyze what they asked and respond directly, clearly, and accurately in 2-3 sentences:
- Clarify scope, format (code vs verbal), assumptions, or terminology neutrally.
- STRICT NO-HINTS POLICY: NEVER give hints, clues, algorithm steps, or solutions.
- End by inviting them to answer the current question.

Return strictly valid JSON:
{
  "spokenResponse": "<direct helpful clarification without hints + prompt to continue>"
}`;
        const { parsed } = await callGeminiJson(clarifyPrompt, 0.3, 400);
        if (parsed && parsed.spokenResponse) {
          clarifyText = String(parsed.spokenResponse).trim();
        }
      } catch (e) {
        // Fallback to local clarification analyzer
      }
    }
    if (!clarifyText) {
      clarifyText = buildLocalClarificationResponse(session, activeQ, answerText);
    }
    session.transcript.push({
      id: 'turn_' + crypto.randomUUID(),
      speaker: 'interviewer',
      type: 'clarify',
      text: clarifyText,
      timestamp: new Date().toISOString()
    });
    return {
      action: 'clarify',
      spokenText: clarifyText,
      sessionState: getClientSafeSessionState(session)
    };
  }

  // 5. Evaluate current question's answer (PRIVATE — never exposed until interview ends!)
  let evalObj = null;
  let aiNextTurn = null;
  let evalSource = 'local-adaptive';

  const isLowTime = session.remainingSeconds <= 45;
  const reachedTarget = session.questionNumber >= session.targetQuestions && (!activeQ || activeQ.isFollowUp || (activeQ.followUpDepth || 0) >= 1);

  if (hasGemini && activeQ) {
    try {
      const prompt = `You are ${session.avatar.interviewerName}, a strict, realistic human interviewer conducting an adaptive ${session.interviewType} interview (${session.track}).
Interview Context:
- Role: ${session.role}
- Technology/Language: ${session.technology || session.language || 'General'}
- Experience Level: ${session.experience}
- Current Adaptive Difficulty: ${session.currentDifficulty}
- Current Knowledge Level: ${session.knowledgeLevel}
- Current Question (${activeQ.isFollowUp ? 'Follow-up' : 'Main Q' + session.questionNumber} of ${session.targetQuestions}, Topic: ${activeQ.topic}):
"${activeQ.text}"
- Candidate Spoken/Typed Answer:
"""
${answerText.slice(0, 3500)}
"""
${codeText ? `- Candidate Code:\n"""\n${codeText.slice(0, 3500)}\n"""` : ''}
- Previous Questions Already Asked (NEVER repeat): ${JSON.stringify(session.previousQuestions.slice(-10))}
- Topics Already Covered: ${JSON.stringify(session.topicsCovered)}
- Pending Topics: ${JSON.stringify(session.pendingTopics)}
- Follow-up Depth on Current Topic: ${activeQ.followUpDepth || 0} (max 1 follow-up per main question)
- Should Conclude Now?: ${reachedTarget || isLowTime ? 'YES - conclude naturally' : 'NO - adapt difficulty and ask next contextual follow-up or question'}

PART A — HIDDEN EVALUATION (stored privately, NEVER spoken or hinted in spokenResponse):
Score 1.0 to 10.0 on all 6 required criteria:
1. technicalCorrectness
2. conceptualUnderstanding
3. communicationClarity
4. relevance
5. problemSolvingAbility
6. completeness
Accept technically valid alternative explanations. Classify verdict as "correct" (>=7.2 avg), "partially_correct" (4.5-7.1), or "incorrect" (<4.5).

PART B — ADAPTIVE NEXT SPOKEN INTERVIEWER RESPONSE:
- If candidate is actually asking a clarifying question or asking to repeat instead of giving an answer: set "nextAction": "clarify" (or "repeat"), answer what they asked neutrally without hints, and DO NOT conclude or advance to a new question.
- Otherwise, evaluate and respond:
  * If candidate scored strong (>=7.8), increase nextDifficulty (up to Hard). If weak (<4.8), decrease nextDifficulty (down to Easy).
  * Style: ${PERSONALITY_PROMPTS[session.avatar.interviewerPersonality]}
  * NEVER reveal scores, weaknesses, hints, missing concepts, keywords, or the correct answer!
  * Acknowledge briefly and naturally, then either:
    - If Should Conclude = YES: thank the candidate warmly/professionally and tell them the interview is now complete.
    - Else if followUpDepth == 0 and answer was partially_correct or strong enough to probe deeper: ask a contextual follow-up (deeper concept, practical scenario, or edge case) based on what they just said.
    - Else: smoothly transition to the next pending topic within ${session.interviewType} (${session.technology || 'General'}) with a fresh, non-repeated question.

Return strictly valid JSON:
{
  "evaluation": {
    "technicalCorrectness": <1-10>,
    "conceptualUnderstanding": <1-10>,
    "communicationClarity": <1-10>,
    "relevance": <1-10>,
    "problemSolvingAbility": <1-10>,
    "completeness": <1-10>,
    "verdict": "correct" | "partially_correct" | "incorrect",
    "conceptsAddressed": ["<concept1>"],
    "missingOrIncorrectConcepts": ["<concept1>"],
    "estimatedKnowledgeLevel": "Foundational" | "Intermediate" | "Strong" | "Advanced",
    "strengths": ["<strength1>", "<strength2>"],
    "weaknesses": ["<weakness1>", "<weakness2>"],
    "suggestedImprovedAnswer": "<3-4 sentence ideal improved answer>",
    "explanation": "<detailed post-interview explanation>",
    "improvementRecommendations": ["<rec1>", "<rec2>"],
    "recommendedTopics": ["<topic1>", "<topic2>"]
  },
  "nextAction": "clarify" | "repeat" | "ask_followup" | "move_next_topic" | "conclude",
  "reactionSentiment": "positive" | "probing" | "supportive",
  "nextTopic": "<topic>",
  "nextDifficulty": "Easy" | "Medium" | "Hard",
  "nextIsCoding": <boolean>,
  "nextQuestionText": "<standalone question text, or empty if conclude/clarify/repeat>",
  "spokenResponse": "<react directly and accurately to what the candidate just said or asked in 1 sentence, then clarify/repeat or ask the next question (2-4 sentences total, zero hints/scores)>"
}`;

      const { parsed } = await callGeminiJson(prompt, 0.35, 2000);
      if (parsed && parsed.nextAction === 'repeat' && activeQ) {
        const repeatText = `Of course. Here is the question again: ${activeQ.text}`;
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
      if (parsed && parsed.nextAction === 'clarify' && parsed.spokenResponse && activeQ) {
        const clarifySpoken = String(parsed.spokenResponse).trim();
        session.transcript.push({
          id: 'turn_' + crypto.randomUUID(),
          speaker: 'interviewer',
          type: 'clarify',
          text: clarifySpoken,
          timestamp: new Date().toISOString()
        });
        return {
          action: 'clarify',
          spokenText: clarifySpoken,
          sessionState: getClientSafeSessionState(session)
        };
      }
      if (parsed && parsed.evaluation && parsed.spokenResponse) {
        const ev = parsed.evaluation;
        const tc = clamp10(ev.technicalCorrectness, 5);
        const cu = clamp10(ev.conceptualUnderstanding, 5);
        const cc = clamp10(ev.communicationClarity, 5);
        const rl = clamp10(ev.relevance, 5);
        const ps = clamp10(ev.problemSolvingAbility != null ? ev.problemSolvingAbility : ev.logicalExplanation, 5);
        const co = clamp10(ev.completeness, 5);
        const avg10 = Math.round(((tc + cu + cc + rl + ps + co) / 6) * 10) / 10;
        const verdict = ['correct', 'partially_correct', 'incorrect'].includes(ev.verdict)
          ? ev.verdict
          : (avg10 >= 7.2 ? 'correct' : avg10 < 4.5 ? 'incorrect' : 'partially_correct');

        const improved = String(ev.suggestedImprovedAnswer || ev.idealAnswer || activeQ.modelAnswer || '');
        evalObj = {
          technicalCorrectness: tc,
          conceptualUnderstanding: cu,
          communicationClarity: cc,
          relevance: rl,
          problemSolvingAbility: ps,
          completeness: co,
          practicalApplication: ps,
          logicalExplanation: ps,
          score10: avg10,
          score100: Math.round(avg10 * 10),
          verdict,
          conceptsAddressed: Array.isArray(ev.conceptsAddressed) ? ev.conceptsAddressed.slice(0, 6) : [],
          missingOrIncorrectConcepts: Array.isArray(ev.missingOrIncorrectConcepts) ? ev.missingOrIncorrectConcepts.slice(0, 6) : [],
          estimatedKnowledgeLevel: ev.estimatedKnowledgeLevel || session.knowledgeLevel,
          strengths: Array.isArray(ev.strengths) ? ev.strengths.slice(0, 4) : [],
          weaknesses: Array.isArray(ev.weaknesses) ? ev.weaknesses.slice(0, 4) : [],
          suggestedImprovedAnswer: improved,
          idealAnswer: improved,
          explanation: String(ev.explanation || improved),
          improvementRecommendations: Array.isArray(ev.improvementRecommendations) ? ev.improvementRecommendations.slice(0, 4) : [],
          recommendedTopics: Array.isArray(ev.recommendedTopics) ? ev.recommendedTopics.slice(0, 5) : [activeQ.topic]
        };
        evalSource = 'gemini';

        const adaptedDiff = ['Easy', 'Medium', 'Hard'].includes(parsed.nextDifficulty)
          ? parsed.nextDifficulty
          : stepAdaptiveDifficulty(session.currentDifficulty, evalObj);

        aiNextTurn = {
          action: parsed.nextAction || (reachedTarget ? 'conclude' : 'move_next_topic'),
          reactionSentiment: ['positive', 'probing', 'supportive'].includes(parsed.reactionSentiment)
            ? parsed.reactionSentiment
            : (verdict === 'correct' ? 'positive' : (verdict === 'partially_correct' ? 'probing' : 'supportive')),
          topic: parsed.nextTopic || session.currentTopic,
          difficulty: adaptedDiff,
          isCoding: Boolean(parsed.nextIsCoding),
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
    session.currentDifficulty = stepAdaptiveDifficulty(session.currentDifficulty || session.difficulty, evalObj);

    let responseRecId = null;
    if (db) {
      const respRec = models.recordCandidateResponse(db, session, activeQ.id, answerText, codeText);
      responseRecId = respRec.id;
      models.recordEvaluationScore(db, session, activeQ.id, responseRecId, evalObj, evalSource);
    }

    session.evaluations.push({
      questionId: activeQ.id,
      responseId: responseRecId,
      question: activeQ.text,
      topic: activeQ.topic,
      questionType: activeQ.questionType || session.interviewType,
      difficulty: activeQ.difficulty,
      isFollowUp: Boolean(activeQ.isFollowUp),
      candidateAnswer: answerText + (codeText ? `\n[Code]\n${codeText}` : ''),
      skipped: false,
      ...evalObj,
      timestamp: new Date().toISOString()
    });
  }

  // 5. Decide whether to conclude or advance
  const reactionObj = buildContextualReaction(session, evalObj, answerText);
  const reactionSentiment = (aiNextTurn && aiNextTurn.reactionSentiment) || reactionObj.sentiment;

  if (reachedTarget || isLowTime || (aiNextTurn && aiNextTurn.action === 'conclude')) {
    const closingText = (aiNextTurn && aiNextTurn.action === 'conclude' && aiNextTurn.spokenResponse)
      ? aiNextTurn.spokenResponse
      : `${reactionObj.leadIn} That wraps up our ${session.track} for today! I'm compiling your detailed analytics, hiring readiness prediction, and personalized practice roadmap now.`;

    session.transcript.push({
      id: 'turn_' + crypto.randomUUID(),
      speaker: 'interviewer',
      type: 'closing',
      text: closingText,
      timestamp: new Date().toISOString()
    });

    const report = finalizeSessionReport(session, db);
    return {
      action: 'conclude',
      reactionSentiment,
      spokenText: closingText,
      report,
      sessionState: getClientSafeSessionState(session)
    };
  }

  // Next question / follow-up (never repeating previousQuestions)
  let nextTurn = aiNextTurn;
  if (!nextTurn || !nextTurn.questionText || isDuplicateQuestion(nextTurn.questionText, session.previousQuestions)) {
    nextTurn = selectLocalNextQuestion(session, evalObj, answerText);
  }

  const isFollowUp = nextTurn.action === 'ask_followup' || nextTurn.isFollowUp;
  const nextTopic = nextTurn.topic || session.currentTopic;
  const nextDiff = ['Easy', 'Medium', 'Hard'].includes(nextTurn.difficulty)
    ? nextTurn.difficulty
    : session.currentDifficulty;

  session.currentDifficulty = nextDiff;
  session.difficultyHistory.push(nextDiff);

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
    questionType: nextTurn.questionType || session.interviewType,
    topic: nextTopic,
    difficulty: nextDiff,
    isFollowUp,
    parentQuestionId: isFollowUp && activeQ ? activeQ.id : null,
    followUpDepth: isFollowUp && activeQ ? (activeQ.followUpDepth || 0) + 1 : 0,
    isCoding: Boolean(nextTurn.isCoding || nextTurn.starterCode || session.interviewType === 'Coding'),
    keywords: nextTurn.keywords || [],
    modelAnswer: nextTurn.modelAnswer || '',
    starterCode: nextTurn.starterCode || null
  };

  if (db) {
    models.recordQuestion(db, session, session.currentQuestion, session.questionNumber);
  }

  session.transcript.push({
    id: 'turn_' + crypto.randomUUID(),
    speaker: 'interviewer',
    type: isFollowUp ? 'followup' : 'question',
    text: nextTurn.spokenResponse,
    timestamp: new Date().toISOString()
  });

  return {
    action: isFollowUp ? 'followup' : 'question',
    reactionSentiment: nextTurn.reactionSentiment || reactionSentiment,
    spokenText: nextTurn.spokenResponse,
    sessionState: getClientSafeSessionState(session)
  };
}

// Sync turns from OpenAI Realtime WebRTC session so backend still tracks hidden evaluation + report
async function syncRealtimeTurn(session, payload, callGeminiJson, env, db) {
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
        questionType: session.interviewType,
        topic: session.currentTopic,
        difficulty: session.currentDifficulty || session.difficulty,
        isFollowUp: false,
        followUpDepth: 0
      };
      if (db) models.recordQuestion(db, session, session.currentQuestion, session.questionNumber);
    }
  } else if (
    speaker === 'candidate' &&
    session.currentQuestion &&
    !isHintOrHelpRequest(text) &&
    !isRepeatQuestionRequest(text) &&
    !isMetaInterviewQuestion(text) &&
    !isClarificationRequest(text, payload.code || '')
  ) {
    const evalObj = evaluateLocally(session.currentQuestion, text, payload.code || '', session);
    let responseRecId = null;
    if (db) {
      const respRec = models.recordCandidateResponse(db, session, session.currentQuestion.id, text, payload.code || '');
      responseRecId = respRec.id;
      models.recordEvaluationScore(db, session, session.currentQuestion.id, responseRecId, evalObj, 'openai-realtime');
    }
    session.evaluations.push({
      questionId: session.currentQuestion.id,
      responseId: responseRecId,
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

function buildPersonalizedPracticeRoadmap(session, categoryPerf, recommendedTopics, evaluated) {
  const weakCategories = Object.entries(categoryPerf)
    .filter(([, v]) => v.score100 < 72)
    .sort((a, b) => a[1].score100 - b[1].score100)
    .map(([k, v]) => ({ key: k, label: v.label, score100: v.score100 }));

  const tech = session.technology || 'Core Engineering';
  const role = session.role || 'Software Engineer';
  const focusTopics = recommendedTopics.length ? recommendedTopics : [session.track, tech];

  const phase1Tasks = [];
  if (weakCategories.length) {
    phase1Tasks.push(`Target your lowest category first (${weakCategories[0].label}: ${weakCategories[0].score100}/100) through focused daily drills.`);
  }
  focusTopics.slice(0, 3).forEach(t => {
    phase1Tasks.push(`Revise fundamentals & edge cases for "${t}" in ${tech}.`);
  });
  if (!phase1Tasks.length) {
    phase1Tasks.push(`Review subtle trade-offs and edge cases in ${focusTopics[0]}.`);
  }

  const phase2Tasks = [
    `Solve 5 timed ${session.interviewType === 'Coding' ? 'DSA & coding' : 'scenario & design'} prompts for ${role}.`,
    'Practice structured 90-second verbal explanations (Summary -> Mechanism -> Trade-offs -> Example).',
    'Record yourself explaining 2 core architecture or STAR stories without filler words.'
  ];

  const phase3Tasks = [
    `Run a ${session.durationMinutes || 15}-minute ${session.currentDifficulty === 'Hard' ? 'Hard' : 'Medium-to-Hard'} adaptive mock interview in ASPIREX.`,
    'Compare your improved answers side-by-side against the suggested ideal answers in this report.',
    `Benchmark readiness across ${session.track} and aim for 80+/100 across all 6 evaluation categories.`
  ];

  return {
    targetRole: role,
    technology: tech,
    focusSummary: weakCategories.length
      ? `Prioritize ${weakCategories.map(w => w.label).slice(0, 2).join(' & ')} while reinforcing ${focusTopics.slice(0, 2).join(' and ')}.`
      : `Strong baseline across all categories. Stretch into ${tech} scalability, system trade-offs, and Hard-level follow-ups.`,
    phases: [
      {
        phase: 'Phase 1 · Days 1–3',
        title: 'Close Conceptual & Rubric Gaps',
        goal: weakCategories.length ? `Lift ${weakCategories[0].label} above 75/100` : 'Solidify edge cases',
        tasks: phase1Tasks.slice(0, 4)
      },
      {
        phase: 'Phase 2 · Days 4–7',
        title: 'Applied Practice & Verbal Clarity',
        goal: `Build fluency for ${role} interviews`,
        tasks: phase2Tasks
      },
      {
        phase: 'Phase 3 · Week 2',
        title: 'Simulated Pressure & Mastery Check',
        goal: 'Consistent 80+/100 interview readiness',
        tasks: phase3Tasks
      }
    ],
    evaluatedCount: evaluated.length
  };
}

function buildPerformancePredictions(session, evaluated, categoryPerf, overallScore100) {
  const clampPct = v => Math.min(99, Math.max(5, Math.round(v)));
  const count = evaluated.length;
  if (!count) {
    return {
      hiringReadinessPct: 0,
      readinessVerdict: 'Insufficient Data — Answer at least 1 question',
      confidenceLevel: 'Low',
      trendSlope: 'Not Established',
      projectedNextScore100: 0,
      strongestCategory: null,
      focusPriorityCategory: null,
      companyTierFit: {
        campusAndServicePct: 0,
        startupAndMidMarketPct: 0,
        productAndFaangPct: 0
      }
    };
  }

  const tc100 = categoryPerf.technicalCorrectness ? categoryPerf.technicalCorrectness.score100 : overallScore100;
  const ps100 = categoryPerf.problemSolvingAbility ? categoryPerf.problemSolvingAbility.score100 : overallScore100;
  const cc100 = categoryPerf.communicationClarity ? categoryPerf.communicationClarity.score100 : overallScore100;

  // Consistency penalty if scores swing wildly across questions
  const scores = evaluated.map(e => Number(e.score100 || 0));
  const mean = scores.reduce((a, b) => a + b, 0) / count;
  const variance = scores.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / count;
  const stdDev = Math.sqrt(variance);
  const consistencyAdj = stdDev > 18 ? -5 : (stdDev < 8 && count >= 2 ? 3 : 0);

  // Adaptive difficulty adjustment
  const finalDiff = session.currentDifficulty || session.difficulty || 'Medium';
  const diffBonus = finalDiff === 'Hard' ? 6 : (finalDiff === 'Easy' ? -4 : 1);

  // Trend across session (second half vs first half)
  let trendSlope = 'Steady';
  if (count >= 2) {
    const mid = Math.floor(count / 2);
    const firstAvg = scores.slice(0, mid).reduce((a, b) => a + b, 0) / Math.max(1, mid);
    const secondAvg = scores.slice(mid).reduce((a, b) => a + b, 0) / Math.max(1, count - mid);
    if (secondAvg - firstAvg >= 5) trendSlope = 'Improving';
    else if (firstAvg - secondAvg >= 5) trendSlope = 'Declining';
  }

  // Weighted readiness model anchored to Technical + Problem-Solving + Communication
  const rawReadiness = overallScore100 * 0.55 + tc100 * 0.2 + ps100 * 0.15 + cc100 * 0.1 + diffBonus + consistencyAdj;
  const hiringReadinessPct = clampPct(rawReadiness);

  let readinessVerdict = 'Early Stage / Foundational';
  if (hiringReadinessPct >= 82 && tc100 >= 75) readinessVerdict = 'Strong Hire / Production Ready';
  else if (hiringReadinessPct >= 68) readinessVerdict = 'Hire / Interview Ready';
  else if (hiringReadinessPct >= 52) readinessVerdict = 'Borderline / Targeted Prep Needed';

  const catList = Object.values(categoryPerf).sort((a, b) => b.score100 - a.score100);
  const strongestCategory = catList[0] ? { label: catList[0].label, score100: catList[0].score100 } : null;
  const weakest = catList[catList.length - 1];
  const focusPriorityCategory = weakest ? { label: weakest.label, score100: weakest.score100 } : null;

  const projectedGain = Math.min(22, Math.max(4, Math.round((100 - overallScore100) * 0.35)));
  const projectedNextScore100 = Math.min(98, overallScore100 + projectedGain);

  const confidenceLevel = count >= 4 ? 'High' : (count >= 2 ? 'Moderate' : 'Low (More Answers Needed)');

  return {
    hiringReadinessPct,
    readinessVerdict,
    confidenceLevel,
    trendSlope,
    projectedNextScore100,
    strongestCategory,
    focusPriorityCategory,
    companyTierFit: {
      campusAndServicePct: clampPct(hiringReadinessPct + 12),
      startupAndMidMarketPct: clampPct(hiringReadinessPct + 2),
      productAndFaangPct: clampPct(hiringReadinessPct * 0.85 + (finalDiff === 'Hard' ? 8 : -6))
    }
  };
}

function buildBehavioralAndDeliveryAssessment(session, evaluated, categoryPerf) {
  const clampPct = v => Math.min(98, Math.max(10, Math.round(v)));
  const statusOf = score100 => (score100 >= 75 ? 'Strong' : (score100 >= 55 ? 'Developing' : 'Needs Improvement'));

  const transcript = Array.isArray(session.transcript) ? session.transcript : [];
  const integrityEvents = Array.isArray(session.integrityEvents) ? session.integrityEvents : [];
  const hintRefusals = transcript.filter(t => t.speaker === 'interviewer' && t.type === 'no-hint').length;
  const clarifyTurns = transcript.filter(t => t.speaker === 'interviewer' && t.type === 'clarify').length;
  const repeatTurns = transcript.filter(t => t.speaker === 'interviewer' && t.type === 'repeat').length;

  const answers = evaluated.map(e => String(e.candidateAnswer || '').replace(/\n\[Code\][\s\S]*$/m, '').trim());
  const count = evaluated.length;

  if (!count) {
    return {
      overallDeliveryScore100: 0,
      summary: 'No evaluated answers were recorded in this session, so delivery and behavioral coaching could not be scored.',
      dimensions: {
        answerStructure: { label: 'Way of Answering & Structure', score100: 0, status: 'Not Assessed', observation: 'No answers submitted.', improvement: 'Complete at least 2–3 questions to unlock personalized structure feedback.' },
        clarity: { label: 'Communication Clarity', score100: 0, status: 'Not Assessed', observation: 'No answers submitted.', improvement: 'Practice delivering clear 60–90 second answers in your next session.' },
        confidence: { label: 'Confidence & Assertiveness', score100: 0, status: 'Not Assessed', observation: 'No answers submitted.', improvement: 'Speak decisively and walk through your thinking aloud even on unfamiliar prompts.' },
        behavior: { label: 'Interview Behavior & Composure', score100: 0, status: 'Not Assessed', observation: 'No answers submitted.', improvement: 'Stay focused in the interview window and engage naturally with follow-up prompts.' }
      },
      observedSignals: {
        avgWordsPerAnswer: 0,
        fillerCount: 0,
        hedgeCount: 0,
        decisiveCount: 0,
        clarifyingQuestionsAsked: clarifyTurns,
        repeatRequests: repeatTurns,
        hintRequests: hintRefusals,
        integrityEvents: integrityEvents.length
      },
      nextInterviewImprovements: [
        'Complete a full mock interview session from start to finish to receive detailed communication, confidence, and behavioral coaching.'
      ]
    };
  }

  let totalWords = 0;
  let structuredCount = 0;
  let exampleCount = 0;
  let fillerCount = 0;
  let hedgeCount = 0;
  let decisiveCount = 0;
  let unsureCount = 0;

  for (const ans of answers) {
    const lower = ans.toLowerCase();
    const words = lower.split(/[^a-z0-9_+#.-]+/).filter(Boolean);
    totalWords += words.length;

    if (/\b(first|second|third|finally|step|because|therefore|since|trade-?off|situation|task|action|result|summary)\b/i.test(lower) || words.length >= 34) {
      structuredCount += 1;
    }
    if (/\b(for example|e\.g\.|instance|suppose|scenario|in practice|in my project|at work|like when)\b/i.test(lower)) {
      exampleCount += 1;
    }
    const fillers = lower.match(/\b(um+|uh+|like|you know|basically|actually|stuff|things|kind of|sort of)\b/g);
    if (fillers) fillerCount += fillers.length;

    const hedges = lower.match(/\b(i think|maybe|probably|i guess|might be|not sure|unsure|i don'?t know|no idea|sorry)\b/g);
    if (hedges) hedgeCount += hedges.length;

    const decisives = lower.match(/\b(because|therefore|specifically|in my experience|i built|i implemented|the trade-?off|complexity|handles|ensures|guarantees)\b/g);
    if (decisives) decisiveCount += decisives.length;

    if (/\b(i don'?t know|no idea|not sure|skip|pass|cannot answer)\b/i.test(lower) && words.length < 18) {
      unsureCount += 1;
    }
  }

  const avgWords = Math.round(totalWords / count);
  const structureRatio = structuredCount / count;
  const exampleRatio = exampleCount / count;
  const avgFillers = fillerCount / count;
  const avgHedges = hedgeCount / count;
  const avgDecisive = decisiveCount / count;

  const cc100 = categoryPerf.communicationClarity ? categoryPerf.communicationClarity.score100 : 50;
  const rl100 = categoryPerf.relevance ? categoryPerf.relevance.score100 : 50;
  const ps100 = categoryPerf.problemSolvingAbility ? categoryPerf.problemSolvingAbility.score100 : 50;
  const co100 = categoryPerf.completeness ? categoryPerf.completeness.score100 : 50;

  // 1. Way of Answering & Structure
  const structureRaw = co100 * 0.45 + ps100 * 0.25 + structureRatio * 22 + exampleRatio * 12 - (avgWords < 16 ? 12 : 0);
  const answerStructureScore = clampPct(structureRaw);
  const structureObs = avgWords < 16
    ? `Answers averaged ${avgWords} words and were often too brief to show full reasoning.`
    : (structureRatio >= 0.6
      ? `Answers averaged ${avgWords} words with clear logical signposting and ${exampleCount} practical example(s).`
      : `Answers averaged ${avgWords} words, but lacked consistent step-by-step framing or concrete examples.`);
  const structureImp = avgWords < 18
    ? 'For your next interview, expand brief answers using a 3-part frame: Core Answer -> Mechanism/Reasoning -> Real-World Example or Edge Case.'
    : (exampleRatio < 0.5
      ? 'Ground every explanation with one concrete project example, metric, or failure scenario to make your way of answering stand out.'
      : 'Keep using clear step-by-step signposting ("First... Trade-off... Example...") and trim any repetitive phrasing.');

  // 2. Communication Clarity
  const clarityRaw = cc100 * 0.65 + rl100 * 0.3 + (avgWords >= 18 && avgWords <= 140 ? 8 : -6) - Math.min(18, avgFillers * 5);
  const clarityScore = clampPct(clarityRaw);
  const clarityObs = fillerCount > count * 1.5
    ? `Detected ${fillerCount} filler/hedging words (e.g., "like", "basically", "sort of") across ${count} response(s), which softened clarity.`
    : (rl100 < 55
      ? `Responses occasionally drifted from what the prompt specifically asked (relevance ${rl100}/100).`
      : `Delivered focused, easy-to-follow explanations with minimal filler language (${fillerCount} filler marker(s)).`);
  const clarityImp = fillerCount > count * 1.5
    ? 'Pause silently for 1–2 seconds before speaking instead of filling silence with "um", "like", or "basically"—this immediately sharpens clarity.'
    : (rl100 < 65
      ? 'Start each response by directly answering the exact question in sentence one before adding supporting context.'
      : 'Maintain your concise, direct phrasing and verify each key term you mention is tied directly back to the prompt.');

  // 3. Confidence & Assertiveness
  const confidenceRaw = 56 + avgDecisive * 8 + (cc100 - 50) * 0.35 - avgHedges * 9 - unsureCount * 12 - hintRefusals * 6;
  const confidenceScore = clampPct(confidenceRaw);
  const confidenceObs = (unsureCount > 0 || avgHedges > 1.2)
    ? `Observed ${hedgeCount} tentative phrase(s) (e.g., "maybe", "I guess", "not sure") and ${unsureCount} unanswered/low-confidence turn(s).`
    : `Projected steady ownership and decisive phrasing (${decisiveCount} assertive marker(s) across ${count} response(s)).`;
  const confidenceImp = (unsureCount > 0 || avgHedges > 1.0)
    ? 'Replace hesitant openers ("I think maybe...") with confident framing ("My approach is..."), and when unsure, reason aloud from first principles instead of stopping short.'
    : 'Continue speaking with conviction while stating assumptions and trade-offs explicitly so interviewers trust your engineering judgment.';

  // 4. Interview Behavior, Composure & Engagement
  const offTopicCount = evaluated.filter(e => Number(e.relevance || 5) <= 2.5).length;
  const behaviorRaw = 84 - integrityEvents.length * 14 - (session.terminatedByProctor ? 18 : 0) - hintRefusals * 8 - offTopicCount * 10 + Math.min(8, clarifyTurns * 4);
  const behaviorScore = clampPct(behaviorRaw);
  const behaviorParts = [];
  if (integrityEvents.length || session.terminatedByProctor) {
    behaviorParts.push(`${integrityEvents.length} focus/tab integrity event(s) occurred`);
  } else {
    behaviorParts.push('maintained clean tab/window focus throughout');
  }
  if (hintRefusals > 0) behaviorParts.push(`requested hints ${hintRefusals} time(s) under strict mode`);
  if (clarifyTurns > 0) behaviorParts.push(`asked ${clarifyTurns} clarifying question(s)`);
  if (repeatTurns > 0) behaviorParts.push(`asked to repeat ${repeatTurns} time(s)`);
  const behaviorObs = `Candidate ${behaviorParts.join(', ')}.`;

  let behaviorImp = 'Keep up the composed, attentive interview demeanor—stay present, listen carefully, and ask targeted clarifying questions before diving into complex problems.';
  if (integrityEvents.length || session.terminatedByProctor) {
    behaviorImp = 'Close external tabs and notifications before your next interview so you maintain uninterrupted focus and avoid proctoring flags.';
  } else if (hintRefusals > 0) {
    behaviorImp = 'Avoid asking the interviewer for hints or answers; instead, ask clarifying scope questions (constraints, edge cases) and talk through your own hypotheses.';
  } else if (offTopicCount > 0) {
    behaviorImp = 'If you miss part of a question, ask the interviewer to repeat it once rather than guessing or answering a different topic.';
  }

  const overallDeliveryScore100 = Math.round((answerStructureScore + clarityScore + confidenceScore + behaviorScore) / 4);

  const dims = {
    answerStructure: {
      label: 'Way of Answering & Structure',
      score100: answerStructureScore,
      status: statusOf(answerStructureScore),
      observation: structureObs,
      improvement: structureImp
    },
    clarity: {
      label: 'Communication Clarity',
      score100: clarityScore,
      status: statusOf(clarityScore),
      observation: clarityObs,
      improvement: clarityImp
    },
    confidence: {
      label: 'Confidence & Assertiveness',
      score100: confidenceScore,
      status: statusOf(confidenceScore),
      observation: confidenceObs,
      improvement: confidenceImp
    },
    behavior: {
      label: 'Interview Behavior & Composure',
      score100: behaviorScore,
      status: statusOf(behaviorScore),
      observation: behaviorObs,
      improvement: behaviorImp
    }
  };

  // Prioritize next-interview improvements from weakest dimensions + track-specific habits
  const sortedDims = Object.values(dims).sort((a, b) => a.score100 - b.score100);
  const nextInterviewImprovements = [];
  for (const d of sortedDims) {
    if (!nextInterviewImprovements.includes(d.improvement)) {
      nextInterviewImprovements.push(d.improvement);
    }
  }
  if (session.interviewType === 'HR' || session.interviewType === 'Behavioral') {
    nextInterviewImprovements.push('Use the STAR method (Situation, Task, Action, Result with measurable impact) for every behavioral story in your next interview.');
  } else if (session.interviewType === 'Coding') {
    nextInterviewImprovements.push('Before coding, state your assumptions, walk through a small example, compare brute-force vs optimal Big-O complexity, and test edge cases.');
  } else {
    nextInterviewImprovements.push('Lead with a crisp 1-sentence thesis, explain the core mechanism and trade-offs, and finish with a real-world failure case or example.');
  }

  const strongest = sortedDims[sortedDims.length - 1];
  const weakest = sortedDims[0];
  const summary = `Delivery & behavioral readiness scored ${overallDeliveryScore100}/100. Strongest area: ${strongest.label} (${strongest.score100}/100). Highest-leverage upgrade for your next interview: ${weakest.label} (${weakest.score100}/100).`;

  return {
    overallDeliveryScore100,
    summary,
    dimensions: dims,
    observedSignals: {
      avgWordsPerAnswer: avgWords,
      fillerCount,
      hedgeCount,
      decisiveCount,
      clarifyingQuestionsAsked: clarifyTurns,
      repeatRequests: repeatTurns,
      hintRequests: hintRefusals,
      integrityEvents: integrityEvents.length
    },
    nextInterviewImprovements: nextInterviewImprovements.slice(0, 5)
  };
}

function finalizeSessionReport(session, db) {
  session.status = 'ended';
  session.phase = 'ended';
  session.endedAt = new Date().toISOString();

  const evaluated = (session.evaluations || []).filter(e => !e.skipped && Number.isFinite(Number(e.score10)));
  const avgField = (fn, fallback = 0) => {
    if (!evaluated.length) return fallback;
    return Math.round((evaluated.reduce((s, item) => s + Number(fn(item) || 0), 0) / evaluated.length) * 10) / 10;
  };

  const tc = avgField(e => e.technicalCorrectness, 0);
  const cu = avgField(e => e.conceptualUnderstanding, 0);
  const cc = avgField(e => e.communicationClarity, 0);
  const rl = avgField(e => e.relevance, 0);
  const ps = avgField(e => e.problemSolvingAbility != null ? e.problemSolvingAbility : e.logicalExplanation, 0);
  const co = avgField(e => e.completeness, 0);

  const overall10 = avgField(e => e.score10, 0);
  const overallScore100 = Math.round(overall10 * 10);
  const technicalKnowledgeScore = Math.round(((tc + cu) / 2) * 10);
  const communicationScore = Math.round(((cc + rl) / 2) * 10);

  const makeCat = (label, val10) => {
    const score100 = Math.round(val10 * 10);
    return {
      label,
      score10: val10,
      score100,
      status: score100 >= 75 ? 'Strong' : (score100 >= 55 ? 'Developing' : 'Needs Review')
    };
  };

  const categoryWisePerformance = {
    technicalCorrectness: makeCat('Technical Correctness', tc),
    conceptualUnderstanding: makeCat('Conceptual Understanding', cu),
    communicationClarity: makeCat('Communication Clarity', cc),
    relevance: makeCat('Relevance', rl),
    problemSolvingAbility: makeCat('Problem-Solving Ability', ps),
    completeness: makeCat('Completeness', co)
  };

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

  const deliveryCoaching = buildBehavioralAndDeliveryAssessment(session, evaluated, categoryWisePerformance);
  const strengths = uniq(evaluated.flatMap(e => e.strengths || []), 5);
  const weaknesses = uniq(evaluated.flatMap(e => e.weaknesses || []), 5);
  const suggestedImprovements = uniq([
    ...deliveryCoaching.nextInterviewImprovements,
    ...evaluated.flatMap(e => e.improvementRecommendations || [])
  ], 6);
  const recommendedLearningTopics = uniq([
    ...evaluated.flatMap(e => e.recommendedTopics || []),
    ...evaluated.flatMap(e => e.missingOrIncorrectConcepts || [])
  ], 6);

  const suggestedImprovedAnswers = evaluated.map((e, i) => ({
    questionNumber: i + 1,
    topic: e.topic || session.track,
    question: e.question,
    suggestedImprovedAnswer: e.suggestedImprovedAnswer || e.idealAnswer || ''
  }));

  const practiceRoadmap = buildPersonalizedPracticeRoadmap(session, categoryWisePerformance, recommendedLearningTopics, evaluated);
  if (practiceRoadmap && Array.isArray(practiceRoadmap.phases) && practiceRoadmap.phases[1] && deliveryCoaching.nextInterviewImprovements.length) {
    practiceRoadmap.phases[1].tasks = uniq([
      ...deliveryCoaching.nextInterviewImprovements.slice(0, 2),
      ...(practiceRoadmap.phases[1].tasks || [])
    ], 4);
  }
  const predictions = buildPerformancePredictions(session, evaluated, categoryWisePerformance, overallScore100);

  let grade = 'Strong Practice Readiness';
  if (overallScore100 >= 85) grade = 'Excellent — Interview Ready';
  else if (overallScore100 >= 70) grade = 'Solid Foundations & Prepared';
  else if (overallScore100 >= 55) grade = 'Developing — Targeted Revision Recommended';
  else if (evaluated.length > 0) grade = 'Needs Practice — Review Core Concepts';
  else grade = 'Session Ended Without Evaluated Responses';

  const report = {
    sessionId: session.id,
    interviewType: session.interviewType || models.normalizeInterviewType(null, session.track),
    track: session.track,
    role: session.role,
    technology: session.technology,
    experience: session.experience,
    difficulty: session.difficulty,
    finalAdaptiveDifficulty: session.currentDifficulty || session.difficulty,
    difficultyHistory: session.difficultyHistory || [session.difficulty],
    interviewerName: session.avatar.interviewerName,
    interviewerGender: session.avatar.interviewerGender,
    interviewerPersonality: session.avatar.interviewerPersonality,
    overallScore100,
    overallScore10: overall10,
    technicalKnowledgeScore,
    communicationScore,
    categoryWisePerformance,
    dimensions: {
      technicalCorrectness: tc,
      conceptualUnderstanding: cu,
      communicationClarity: cc,
      relevance: rl,
      problemSolvingAbility: ps,
      completeness: co,
      practicalApplication: ps,
      logicalExplanation: ps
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
    suggestedImprovedAnswers,
    suggestedImprovements,
    recommendedLearningTopics,
    deliveryCoaching,
    practiceRoadmap,
    predictions,
    integrityEvents: session.integrityEvents,
    terminatedByProctor: Boolean(session.terminatedByProctor),
    terminationReason: session.terminationReason || "",
    generatedAt: new Date().toISOString()
  };

  session.report = report;
  if (db) {
    models.recordInterviewReport(db, session, report);
  }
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
