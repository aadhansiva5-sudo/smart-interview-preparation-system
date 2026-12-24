const https = require('https');

/**
 * Generates contextual follow-up questions & 5-dimension AI evaluations for Voice and Text Mock Interviews.
 * Uses Gemini API when configured and falls back cleanly with honest labeling (`evaluationSource: 'fallback'`).
 */

function isGeminiConfigured() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  return Boolean(apiKey && apiKey !== 'your_gemini_api_key_here' && !apiKey.startsWith('AIzaSy_demo'));
}

function callGeminiJSON(promptText, timeoutMs = 6000) {
  return new Promise((resolve) => {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) return resolve(null);

    const postData = JSON.stringify({
      contents: [{ parts: [{ text: promptText }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.25 }
    });

    const modelName = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    const options = {
      hostname: 'generativelanguage.googleapis.com',
      path: `/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${apiKey}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: timeoutMs
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode !== 200) return resolve(null);
        try {
          const parsed = JSON.parse(data);
          const rawText = parsed?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          const cleanJsonStr = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
          const obj = JSON.parse(cleanJsonStr);
          return resolve(obj && typeof obj === 'object' ? obj : null);
        } catch {
          return resolve(null);
        }
      });
    });

    req.on('error', () => resolve(null));
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
    req.write(postData);
    req.end();
  });
}

function clampInt(v, min, max, fallbackVal = min) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallbackVal;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function clampScore(v, fallbackVal = 0) {
  return clampInt(v, 0, 100, fallbackVal);
}

const QUESTION_STOPWORDS = new Set([
  'explain', 'what', 'when', 'where', 'which', 'would', 'could', 'should', 'about',
  'between', 'difference', 'describe', 'with', 'your', 'that', 'this', 'have', 'from',
  'into', 'using', 'does', 'work', 'mean', 'example', 'tell', 'give', 'please',
  'project', 'handle', 'approach', 'scenario', 'system', 'application', 'design'
]);

const TOPIC_SYNONYMS = {
  oop: ['class', 'object', 'inheritance', 'polymorphism', 'encapsulation', 'abstraction', 'override', 'overload', 'method', 'instance', 'interface'],
  rest: ['http', 'get', 'post', 'put', 'patch', 'delete', 'stateless', 'json', 'endpoint', 'status', 'resource', 'client', 'server', 'uri'],
  api: ['endpoint', 'http', 'request', 'response', 'status', 'json', 'rest', 'graphql', 'rate', 'latency', 'client', 'server'],
  sql: ['table', 'row', 'column', 'join', 'index', 'query', 'schema', 'normalization', 'primary', 'foreign', 'acid', 'transaction', 'btree'],
  database: ['index', 'query', 'sql', 'nosql', 'transaction', 'acid', 'atomicity', 'consistency', 'isolation', 'durability', 'sharding', 'replication', 'cache'],
  index: ['btree', 'lookup', 'read', 'write', 'insert', 'update', 'delete', 'scan', 'composite', 'storage', 'latency'],
  node: ['event loop', 'non-blocking', 'async', 'promise', 'microtask', 'macrotask', 'callback', 'libuv', 'single', 'thread', 'stream'],
  async: ['promise', 'await', 'callback', 'event loop', 'concurrent', 'non-blocking', 'microtask', 'queue', 'thread', 'race'],
  react: ['component', 'state', 'props', 'hook', 'useeffect', 'usestate', 'virtual', 'dom', 'render', 'reconcile', 'ssr', 'csr', 'hydration'],
  ssr: ['server', 'client', 'hydration', 'seo', 'ttfb', 'html', 'render', 'crawler', 'bundle'],
  csr: ['client', 'browser', 'javascript', 'bundle', 'spa', 'hydration', 'seo', 'render'],
  jwt: ['token', 'header', 'payload', 'signature', 'stateless', 'refresh', 'cookie', 'httponly', 'expiry', 'secret', 'xss', 'csrf'],
  auth: ['token', 'session', 'cookie', 'jwt', 'oauth', 'rbac', 'password', 'hash', 'salt', 'csrf', 'xss', 'httponly'],
  closure: ['lexical', 'scope', 'outer', 'inner', 'function', 'variable', 'memory', 'encapsulate', 'state'],
  complexity: ['time', 'space', 'big-o', 'o(n)', 'o(1)', 'o(log', 'logarithmic', 'linear', 'memory', 'tradeoff', 'trade-off'],
  array: ['index', 'contiguous', 'pointer', 'hash', 'map', 'sort', 'slice', 'complexity', 'o(n)'],
  docker: ['container', 'image', 'layer', 'dockerfile', 'isolation', 'portability', 'compose', 'orchestration', 'kubernetes'],
  cache: ['redis', 'ttl', 'eviction', 'lru', 'hit', 'miss', 'invalidation', 'stale', 'latency', 'throughput']
};

const GENERAL_TECH_TERMS = [
  'architecture', 'security', 'database', 'performance', 'api', 'state', 'process',
  'async', 'index', 'function', 'class', 'object', 'inheritance', 'polymorphism',
  'encapsulation', 'abstraction', 'design', 'service', 'cache', 'latency', 'complexity',
  'token', 'jwt', 'cookie', 'acid', 'transaction', 'sql', 'nosql', 'docker', 'react',
  'dom', 'closure', 'queue', 'stack', 'tree', 'graph', 'scalable', 'tradeoff', 'trade-off',
  'protocol', 'http', 'https', 'rest', 'memory', 'cpu', 'thread', 'concurrency', 'server',
  'client', 'validation', 'error', 'exception', 'testing', 'middleware', 'schema', 'normalize'
];

function formatRubricEvaluation({
  technicalCorrectness,
  relevance,
  clarity,
  completeness,
  strengths,
  improvements,
  feedback,
  improvedSampleAnswer,
  evaluationSource = 'fallback',
  irrelevant = false
}) {
  const tc = clampInt(technicalCorrectness, 0, 4, 0);
  const rel = clampInt(relevance, 0, 2, 0);
  const cla = clampInt(clarity, 0, 2, 0);
  const comp = clampInt(completeness, 0, 2, 0);
  const total10 = tc + rel + cla + comp; // 0..10 exact sum
  const score100 = Math.min(100, total10 * 10);

  const accuracyPct = Math.round((tc / 4) * 100);
  const relevancePct = rel * 50;
  const communicationPct = cla * 50;
  const completenessPct = comp * 50;
  const conceptPct = Math.round(accuracyPct * 0.7 + relevancePct * 0.3);

  const cleanStrengths = Array.isArray(strengths)
    ? strengths.map(s => String(s || '').trim()).filter(Boolean).slice(0, 4)
    : [];
  const cleanImprovements = Array.isArray(improvements)
    ? improvements.map(s => String(s || '').trim()).filter(Boolean).slice(0, 4)
    : [];

  return {
    score: total10,
    scoreOutOf10: total10,
    score100,
    category_scores: {
      technicalCorrectness: tc,
      relevance: rel,
      clarity: cla,
      completeness: comp
    },
    strengths: cleanStrengths,
    improvements: cleanImprovements,
    feedback: String(feedback || '').trim(),
    improved_sample_answer: String(improvedSampleAnswer || '').trim(),
    suggestedAnswer: String(improvedSampleAnswer || '').trim(),
    irrelevant: Boolean(irrelevant),
    // Percentage metrics retained for explainableFeedbackService & session dimension averages
    relevance: relevancePct,
    accuracy: accuracyPct,
    conceptUnderstanding: conceptPct,
    communication: communicationPct,
    completeness: completenessPct,
    evaluationSource
  };
}

/**
 * Deterministic NLP evaluator computing the strict 10-mark rubric
 * (Technical Correctness 0-4, Relevance 0-2, Clarity 0-2, Completeness 0-2) + strengths, improvements, and sample improved answer.
 * Evaluates strictly on answer content (never accent, gender, or voice traits).
 */
function runFallbackNLPEvaluation(question, answer, interviewType = 'Technical', targetRole = 'Full Stack Developer') {
  const cleanAns = String(answer || '').trim();
  const words = cleanAns.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const lowerQ = String(question || '').toLowerCase();
  const lowerA = cleanAns.toLowerCase();
  const suggested = buildSuggestedAnswerHint(question, targetRole, interviewType);

  // Detect gibberish / meaningless input
  const alphaWords = lowerA.replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(w => w.length >= 2);
  const hasKeyboardSmash = alphaWords.some(w => /[bcdfghjklmnpqrstvwxyz]{6,}/i.test(w)) || /(.)\1{4,}/.test(lowerA);

  if (wordCount < 4 || alphaWords.length < 3 || hasKeyboardSmash) {
    return formatRubricEvaluation({
      technicalCorrectness: 0,
      relevance: 0,
      clarity: wordCount >= 3 && !hasKeyboardSmash ? 1 : 0,
      completeness: 0,
      irrelevant: true,
      strengths: [],
      improvements: [
        'Provide a complete, meaningful explanation instead of fragments or short phrases.',
        'Directly define the core concept asked in the question and include one concrete example.'
      ],
      feedback: 'The response is too brief or unclear to demonstrate understanding of the question.',
      improvedSampleAnswer: suggested,
      evaluationSource: 'fallback'
    });
  }

  // Extract question keywords and expected topic concepts
  const qKeywords = Array.from(new Set(
    lowerQ
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 3 && !QUESTION_STOPWORDS.has(w))
  ));
  const qOverlap = qKeywords.filter(k => lowerA.includes(k));

  const relatedVocab = new Set();
  for (const [topicKey, syns] of Object.entries(TOPIC_SYNONYMS)) {
    if (lowerQ.includes(topicKey) || syns.some(s => lowerQ.includes(s))) {
      relatedVocab.add(topicKey);
      syns.forEach(s => relatedVocab.add(s));
    }
  }
  const semanticHits = Array.from(relatedVocab).filter(term => lowerA.includes(term));
  const generalTechHits = GENERAL_TECH_TERMS.filter(t => lowerA.includes(t));

  const isHR = String(interviewType || '').toLowerCase() === 'hr' || String(interviewType || '').toLowerCase() === 'behavioral';
  const hrSignals = (lowerA.match(/\b(team|led|resolved|learned|challenge|result|improved|goal|ownership|feedback|project|deadline|collaborated|impact|metric)\b/gi) || []);

  const hasTopicGrounding = isHR
    ? (qOverlap.length >= 1 || hrSignals.length >= 2)
    : (qOverlap.length >= 1 || semanticHits.length >= 1);

  const hasConcreteExample = /\b(for example|for instance|e\.g\.|suppose|consider|in my project|such as|because|therefore|unlike|whereas|trade-off|tradeoff|however)\b/i.test(cleanAns);
  const hasMultiSentenceStructure = /[.!?].+\w|^\s*(first|second|1\.|2\.)/im.test(cleanAns) || wordCount >= 22;

  // Strongly off-topic / irrelevant detection
  if (!hasTopicGrounding && generalTechHits.length === 0) {
    return formatRubricEvaluation({
      technicalCorrectness: 0,
      relevance: 0,
      clarity: wordCount >= 6 ? 1 : 0,
      completeness: 0,
      irrelevant: true,
      strengths: [],
      improvements: [
        'Your response did not address the asked topic. Focus directly on the core concept in the question.',
        'Include relevant technical terminology and a short practical example tied to the prompt.'
      ],
      feedback: 'The response appears off-topic and does not address the interviewer question.',
      improvedSampleAnswer: suggested,
      evaluationSource: 'fallback'
    });
  }

  // Compute strict category scores (0-4, 0-2, 0-2, 0-2)
  let relevance = 0;
  if (isHR) {
    relevance = (qOverlap.length >= 1 && hrSignals.length >= 2) || hrSignals.length >= 3 ? 2 : (hrSignals.length >= 1 || qOverlap.length >= 1 ? 1 : 0);
  } else if (semanticHits.length >= 2 || (qOverlap.length >= 1 && (semanticHits.length >= 1 || generalTechHits.length >= 2)) || qOverlap.length >= 2) {
    relevance = 2;
  } else if (hasTopicGrounding || generalTechHits.length >= 1) {
    relevance = 1;
  }

  let technicalCorrectness = 0;
  if (isHR) {
    if (hrSignals.length >= 3 && wordCount >= 35 && hasConcreteExample) technicalCorrectness = 4;
    else if (hrSignals.length >= 2 && wordCount >= 20) technicalCorrectness = 3;
    else if (hrSignals.length >= 1 || wordCount >= 12) technicalCorrectness = 2;
    else technicalCorrectness = 1;
  } else {
    const depthSignalCount = semanticHits.length + Math.min(2, qOverlap.length) + Math.min(2, generalTechHits.length);
    if (depthSignalCount >= 5 && wordCount >= 28 && relevance === 2) {
      technicalCorrectness = 4;
    } else if (depthSignalCount >= 3 && wordCount >= 16 && relevance >= 1) {
      technicalCorrectness = 3;
    } else if (depthSignalCount >= 1 && relevance >= 1) {
      technicalCorrectness = 2;
    } else {
      technicalCorrectness = 1;
    }
  }

  let clarity = 0;
  if (wordCount >= 18 && hasMultiSentenceStructure && relevance >= 1) {
    clarity = 2;
  } else if (wordCount >= 7) {
    clarity = 1;
  }

  let completeness = 0;
  if (wordCount >= 28 && hasConcreteExample && relevance === 2 && technicalCorrectness >= 3) {
    completeness = 2;
  } else if (wordCount >= 14 && (hasConcreteExample || technicalCorrectness >= 3 || semanticHits.length >= 2)) {
    completeness = 1;
  }

  const strengths = [];
  if (relevance === 2) strengths.push('Directly addressed the core question topic without drifting.');
  else if (relevance === 1) strengths.push('Touched on the asked topic with relevant initial context.');

  if (technicalCorrectness >= 3) {
    const usedTerms = (semanticHits.length > 0 ? semanticHits : generalTechHits).slice(0, 4);
    strengths.push(
      usedTerms.length > 0
        ? `Used accurate technical concepts (${usedTerms.join(', ')}) appropriately.`
        : 'Demonstrated solid conceptual accuracy.'
    );
  } else if (technicalCorrectness === 2) {
    strengths.push('Identified basic concepts related to the prompt.');
  }

  if (clarity === 2) strengths.push('Communicated clearly in a structured, easy-to-follow flow.');
  if (completeness === 2) strengths.push('Included practical context, reasoning, or concrete trade-offs.');

  if (strengths.length === 0) {
    strengths.push('Made an initial attempt at framing a response.');
  }

  const improvements = [];
  if (relevance < 2) {
    improvements.push('Anchor the opening sentence directly on the key concept requested in the question.');
  }
  if (technicalCorrectness < 3) {
    improvements.push('Add deeper technical mechanisms, core rules, or system internals rather than high-level definitions alone.');
  }
  if (completeness < 2) {
    improvements.push('Include a concrete real-world example, edge case, or architectural trade-off.');
  }
  if (clarity < 2) {
    improvements.push('Structure your explanation in 2–4 concise, well-connected sentences.');
  }
  if (improvements.length === 0) {
    improvements.push('Consider mentioning measurable production metrics or subtle scale constraints to stand out even further.');
  }

  const totalScore = technicalCorrectness + relevance + clarity + completeness;
  let feedback = '';
  if (totalScore >= 8) {
    feedback = 'Strong answer! You stayed focused on the prompt, explained key mechanisms accurately, and supported your explanation well.';
  } else if (totalScore >= 5) {
    feedback = 'Good partial answer. You covered the basic concept accurately, though adding concrete implementation details and an example will raise your score.';
  } else {
    feedback = 'Partially relevant response, but lacking technical depth and completeness. Expand on how the mechanism works and share a real example.';
  }

  return formatRubricEvaluation({
    technicalCorrectness,
    relevance,
    clarity,
    completeness,
    irrelevant: false,
    strengths,
    improvements,
    feedback,
    improvedSampleAnswer: suggested,
    evaluationSource: 'fallback'
  });
}

function buildSuggestedAnswerHint(question, targetRole, interviewType) {
  const q = String(question || '').toLowerCase();
  if (q.includes('oop') || q.includes('inheritance') || q.includes('class')) {
    return 'Define the four OOP pillars (Encapsulation, Abstraction, Inheritance, Polymorphism), show how classes model state + behavior, and share one practical subclass override example.';
  }
  if (q.includes('ssr') || q.includes('csr')) {
    return 'Contrast initial HTML rendering location, SEO impact, Time-to-First-Byte vs client hydration cost, and specify when SSR (content/SEO apps) beats CSR (interactive dashboards).';
  }
  if (q.includes('index') || q.includes('database') || q.includes('sql') || q.includes('acid')) {
    return 'Explain B-Tree / lookup speedup on read queries alongside write-amplification and storage overhead trade-offs on INSERT/UPDATE/DELETE.';
  }
  if (q.includes('event loop') || q.includes('async') || q.includes('node')) {
    return 'Trace call stack -> microtask queue (Promises) -> macrotask/libuv callback phases, showing how non-blocking I/O handles concurrency on a single main thread.';
  }
  if (q.includes('jwt') || q.includes('auth') || q.includes('cors')) {
    return 'Explain stateless vs stateful trade-offs, short-lived access tokens + HttpOnly refresh cookies, CSRF/XSS mitigations, and strict signature/origin validation.';
  }
  if (interviewType === 'HR') {
    return 'Use the STAR framework: concise Situation/Task (20%), concrete individual Actions (50%), and measurable Results/learning outcomes (30%).';
  }
  return `Structure your ${targetRole} explanation cleanly: 1) Core definition & why it exists, 2) Internal workflow/example, 3) Practical trade-offs and edge cases.`;
}

/**
 * Generates a contextual, non-repetitive follow-up question referencing the student's actual answer.
 */
function buildDeterministicFollowUp(questionText, studentAnswer, askedQuestions = [], targetRole = 'Full Stack Developer', interviewType = 'Technical') {
  const ans = String(studentAnswer || '').trim();
  const lowerA = ans.toLowerCase();
  const lowerQ = String(questionText || '').toLowerCase();
  const askedSet = new Set((askedQuestions || []).map(q => String(q || '').trim().toLowerCase()));

  const isDuplicate = (candidate) => {
    const cLower = candidate.toLowerCase();
    for (const prev of askedSet) {
      if (prev.includes(cLower.slice(0, 28)) || cLower.includes(prev.slice(0, 28))) return true;
    }
    return false;
  };

  // Topic-aware contextual follow-up rules based on what the student said
  const contextualCandidates = [];

  if (lowerA.includes('class') || lowerA.includes('object') || lowerA.includes('oop') || lowerQ.includes('oop')) {
    contextualCandidates.push({
      ack: 'You highlighted classes and objects clearly.',
      q: 'Good. Building on that, can you explain inheritance versus composition with a practical software example?',
      topic: 'OOP Inheritance & Composition'
    });
    contextualCandidates.push({
      ack: 'Nice summary of object-oriented structure.',
      q: 'How would polymorphism help you avoid long conditional chains when adding a new behavior class?',
      topic: 'Polymorphism'
    });
  }
  if (lowerA.includes('jwt') || lowerA.includes('token') || lowerA.includes('cookie') || lowerA.includes('session')) {
    contextualCandidates.push({
      ack: 'You covered the core authentication flow well.',
      q: 'If an access token is compromised before expiry, how would you invalidate sessions or handle refresh token rotation securely?',
      topic: 'Auth Revocation & Security'
    });
  }
  if (lowerA.includes('index') || lowerA.includes('sql') || lowerA.includes('acid') || lowerA.includes('database')) {
    contextualCandidates.push({
      ack: 'Good point on relational query behavior.',
      q: 'Suppose write throughput slows down after adding multiple indexes — how would you diagnose and decide which composite index to keep?',
      topic: 'Database Indexing Trade-offs'
    });
  }
  if (lowerA.includes('react') || lowerA.includes('dom') || lowerA.includes('ssr') || lowerA.includes('cache') || lowerA.includes('state')) {
    contextualCandidates.push({
      ack: 'That gives a clear picture of rendering and state.',
      q: 'How would you prevent unnecessary re-renders or stale cache data as the component tree scales?',
      topic: 'Frontend Performance & Caching'
    });
  }
  if (lowerA.includes('async') || lowerA.includes('event loop') || lowerA.includes('queue') || lowerA.includes('promise')) {
    contextualCandidates.push({
      ack: 'Good explanation of non-blocking execution.',
      q: 'What happens to the event loop if a CPU-intensive loop runs directly inside an async route handler, and how would you offload it?',
      topic: 'Event Loop Blocking & Workers'
    });
  }
  if (lowerA.includes('docker') || lowerA.includes('kubernetes') || lowerA.includes('microservice')) {
    contextualCandidates.push({
      ack: 'Solid framing around containerized services.',
      q: 'When one microservice experiences a latency spike, how do circuit breakers or timeouts stop cascading failures?',
      topic: 'Distributed Resilience'
    });
  }
  if (interviewType === 'HR' || lowerA.includes('team') || lowerA.includes('conflict') || lowerA.includes('project')) {
    contextualCandidates.push({
      ack: 'Thanks for sharing that experience.',
      q: 'Looking back, what specific metric or outcome showed your approach worked, and what would you do differently next time?',
      topic: 'Behavioral Reflection'
    });
  }

  for (const cand of contextualCandidates) {
    if (!isDuplicate(cand.q)) {
      return {
        isFollowUp: true,
        acknowledgement: cand.ack,
        questionText: cand.q,
        topic: cand.topic,
        source: 'fallback'
      };
    }
  }

  // Brief-answer probe referencing the exact previous topic cleanly
  const genericFollow = `Thanks for sharing your perspective on that. Can you walk through a concrete example or edge case where this approach could fail in a real ${targetRole} system?`;
  if (!isDuplicate(genericFollow)) {
    return {
      isFollowUp: true,
      acknowledgement: 'Thanks for your answer.',
      questionText: genericFollow,
      topic: 'Practical Application & Edge Cases',
      source: 'fallback'
    };
  }

  return null;
}

/**
 * Evaluates a single interview response across 5 criteria and optionally produces a contextual follow-up question.
 */
async function evaluateMockAnswerWithAI({
  targetRole = 'Full Stack Developer',
  interviewType = 'Technical',
  difficulty = 'Medium',
  questionText,
  studentAnswer,
  askedQuestions = [],
  requestFollowUp = false
}) {
  const answerStr = String(studentAnswer || '').trim();

  if (answerStr.length < 5) {
    return {
      evaluation: formatRubricEvaluation({
        technicalCorrectness: 0,
        relevance: 0,
        clarity: 0,
        completeness: 0,
        irrelevant: true,
        strengths: [],
        improvements: [
          'Your answer is too short to evaluate. Please speak or type a full explanation.',
          'Cover the core definition, how it works, and a brief practical example.'
        ],
        feedback: 'Answer is too brief or incomplete. Please elaborate clearly on the question.',
        improvedSampleAnswer: buildSuggestedAnswerHint(questionText, targetRole, interviewType),
        evaluationSource: 'fallback'
      }),
      followUp: requestFollowUp
        ? {
            isFollowUp: true,
            acknowledgement: 'Your previous response was very brief.',
            questionText: 'Could you expand on the core idea here with one concrete example?',
            topic: 'Clarification Follow-Up',
            source: 'fallback'
          }
        : null
    };
  }

  if (isGeminiConfigured()) {
    const prompt = `
You are an experienced, unbiased technical interviewer conducting a ${interviewType} mock interview for a '${targetRole}' (${difficulty} difficulty).
Evaluate ONLY the intellectual and communication content of the written answer. NEVER judge accent, gender, or voice characteristics.

Previous Questions Already Asked (NEVER repeat or rephrase these):
${JSON.stringify((askedQuestions || []).slice(-8))}

Current Question: "${questionText}"
Candidate Answer: "${answerStr}"

Evaluate strictly using this exact 10-mark rubric:
- technicalCorrectness: integer 0 to 4 (conceptual accuracy and engineering precision)
- relevance: integer 0 to 2 (directly addresses what was asked; score 0 if off-topic or gibberish)
- clarity: integer 0 to 2 (clear structure and articulation)
- completeness: integer 0 to 2 (depth, edge cases, practical example or trade-offs)

${requestFollowUp ? 'Also generate ONE smart, concise, spoken-friendly follow-up question that directly references something specific the candidate said in their answer (without repeating previous questions).' : 'Set followUpQuestion to null.'}

Return ONLY valid JSON matching:
{
  "category_scores": {
    "technicalCorrectness": integer 0-4,
    "relevance": integer 0-2,
    "clarity": integer 0-2,
    "completeness": integer 0-2
  },
  "strengths": ["concise bullet 1", "concise bullet 2"],
  "improvements": ["specific improvement 1", "specific improvement 2"],
  "feedback": "concise 2-sentence constructive evaluation grounded strictly in what the candidate said",
  "improved_sample_answer": "concise ideal 2-3 sentence model answer",
  "followUpAcknowledgement": "brief 1-sentence natural interviewer acknowledgement",
  "followUpQuestion": ${requestFollowUp ? '"specific contextual follow-up question string"' : 'null'}
}
`.trim();

    const aiOut = await callGeminiJSON(prompt, 7500);
    if (aiOut && typeof aiOut.feedback === 'string') {
      const cs = aiOut.category_scores && typeof aiOut.category_scores === 'object' ? aiOut.category_scores : {};
      const tc = clampInt(cs.technicalCorrectness ?? aiOut.technicalCorrectness, 0, 4, 2);
      const rel = clampInt(cs.relevance ?? aiOut.relevance, 0, 2, 1);
      const cla = clampInt(cs.clarity ?? aiOut.clarity ?? aiOut.communication, 0, 2, 1);
      const comp = clampInt(cs.completeness ?? aiOut.completeness, 0, 2, 1);

      const evaluation = formatRubricEvaluation({
        technicalCorrectness: tc,
        relevance: rel,
        clarity: cla,
        completeness: comp,
        irrelevant: rel === 0 && tc === 0,
        strengths: Array.isArray(aiOut.strengths) ? aiOut.strengths : [],
        improvements: Array.isArray(aiOut.improvements) ? aiOut.improvements : [],
        feedback: aiOut.feedback.trim(),
        improvedSampleAnswer:
          (typeof aiOut.improved_sample_answer === 'string' && aiOut.improved_sample_answer.trim()) ||
          (typeof aiOut.suggestedAnswer === 'string' && aiOut.suggestedAnswer.trim()) ||
          buildSuggestedAnswerHint(questionText, targetRole, interviewType),
        evaluationSource: 'gemini'
      });

      let followUp = null;
      if (requestFollowUp && typeof aiOut.followUpQuestion === 'string' && aiOut.followUpQuestion.trim().length > 10) {
        const cand = aiOut.followUpQuestion.trim();
        const alreadyAsked = (askedQuestions || []).some(q => String(q).toLowerCase().includes(cand.toLowerCase().slice(0, 28)));
        if (!alreadyAsked) {
          followUp = {
            isFollowUp: true,
            acknowledgement: typeof aiOut.followUpAcknowledgement === 'string' ? aiOut.followUpAcknowledgement.trim() : 'Thank you.',
            questionText: cand,
            topic: 'Contextual AI Follow-Up',
            source: 'gemini'
          };
        }
      }

      if (requestFollowUp && !followUp) {
        followUp = buildDeterministicFollowUp(questionText, answerStr, askedQuestions, targetRole, interviewType);
      }

      return { evaluation, followUp };
    }
  }

  // Fallback NLP evaluation (honestly marked as 'fallback')
  const evaluation = runFallbackNLPEvaluation(questionText, answerStr, interviewType, targetRole);
  evaluation.evaluationSource = 'fallback';
  const followUp = requestFollowUp
    ? buildDeterministicFollowUp(questionText, answerStr, askedQuestions, targetRole, interviewType)
    : null;

  return { evaluation, followUp };
}

module.exports = {
  evaluateMockAnswerWithAI,
  runFallbackNLPEvaluation,
  buildSuggestedAnswerHint,
  buildDeterministicFollowUp
};
