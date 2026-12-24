const crypto = require('crypto');
const { dbAsync } = require('../db');
const { getStudentSkillProfile, upsertStudentSkills } = require('./skillProfileService');
const { BASE_CAREER_COMPANIES: COMPANY_CATALOG } = require('./companyCatalogData');

const INTEGRITY_DISCLAIMER =
  'Based on verified public engineering role descriptions, official company careers links, and clearly labeled historical preparation patterns. PrepSmart does not claim access to confidential interview questions or invent live job openings, salary packages, or hiring deadlines.';

/**
 * Curated Company Catalog loaded from companyCatalogData.js (30 companies across IT Services, Product-Based, Startups, and Core/Non-IT).
 */
const _UNUSED_LEGACY_START = [/*
  {
    slug: 'tcs',
    name: 'Tata Consultancy Services (TCS)',
    industry: 'IT Services & Consulting',
    company_type: 'Enterprise IT & Digital Consulting',
    headquarters: 'Mumbai, India',
    overview:
      'Global IT services, consulting, and business solutions organization serving enterprise cloud, banking, retail, and engineering transformation programs worldwide.',
    verified_source_note:
      'Verified Public Role Scope: Entry-level engineering tracks cover software development, enterprise SQL/databases, Java/Python fundamentals, and client system integration.',
    historical_pattern_note:
      'Historical Preparation Pattern: Campus hiring has historically used a multi-section Aptitude + Programming Logic + 1–2 Hands-on Coding round structure before Technical and HR discussions.',
    roles: [
      {
        title: 'Systems Engineer / Ninja Track',
        resumeRoleMapping: 'Full Stack Developer',
        summary: 'Entry software engineering focused on application maintenance, backend APIs, database queries, and QA automation.',
        requiredSkills: ['Java', 'Python', 'SQL', 'OOP', 'Data Structures', 'Git'],
        preferredSkills: ['HTML/CSS', 'JavaScript', 'DBMS', 'REST API']
      },
      {
        title: 'Digital / Prime Software Engineer',
        resumeRoleMapping: 'Full Stack Developer',
        summary: 'Full-stack and cloud modernization role emphasizing clean algorithmic problem solving, API design, and relational data modeling.',
        requiredSkills: ['Python', 'Java', 'Algorithms', 'Arrays', 'Strings', 'SQL', 'DBMS', 'OOP'],
        preferredSkills: ['React', 'Node.js', 'Docker', 'REST API', 'Cloud Fundamentals']
      }
    ],
    aptitudeTopics: ['Quantitative Aptitude', 'Logical Reasoning', 'Verbal Ability', 'Data Interpretation'],
    codingTopics: ['Basics', 'Arrays', 'Strings', 'Math'],
    technicalTopics: ['C', 'Java', 'Python', 'SQL', 'DBMS', 'OOP'],
    hrThemes: [
      'Why TCS and adaptability to multi-domain enterprise projects',
      'Relocation, shift flexibility, and team collaboration examples',
      'Explaining academic final-year project architecture clearly',
      'Handling tight sprint deadlines or unfamiliar tech stacks'
    ],
    mockPattern: {
      aptitudeCount: 5,
      technicalCount: 5,
      recommendedCodingTopic: 'Arrays',
      durationMinutes: 15,
      difficultyMix: 'Easy to Medium'
    }
  },
  {
    slug: 'infosys',
    name: 'Infosys',
    industry: 'IT Services & Consulting',
    company_type: 'Global Digital Consulting',
    headquarters: 'Bengaluru, India',
    overview:
      'Multinational information technology and consulting company delivering cloud engineering, enterprise ERP, AI/automation platforms, and software engineering services.',
    verified_source_note:
      'Verified Public Role Scope: Early-career roles emphasize structured reasoning, object-oriented design, database normalization, and foundation coding proficiency.',
    historical_pattern_note:
      'Historical Preparation Pattern: Historically combines Quantitative, Analytical Reasoning, and Pseudocode/Verbal screening with Specialist Coding assessments for SP/DSE tracks.',
    roles: [
      {
        title: 'Systems Engineer',
        resumeRoleMapping: 'Backend Engineer',
        summary: 'Software engineering & enterprise system delivery using Java/Python, SQL, and modular software testing.',
        requiredSkills: ['Java', 'Python', 'SQL', 'DBMS', 'OOP', 'Logical Reasoning'],
        preferredSkills: ['JavaScript', 'HTML/CSS', 'Git', 'REST API']
      },
      {
        title: 'Specialist Programmer (SP)',
        resumeRoleMapping: 'Backend Engineer',
        summary: 'High-ownership full-stack and algorithmic engineering track tackling distributed data flows and backend scalability.',
        requiredSkills: ['Algorithms', 'Dynamic Programming', 'Arrays', 'Strings', 'SQL', 'OOP', 'Java', 'Python'],
        preferredSkills: ['Docker', 'REST API', 'Microservices', 'Git']
      }
    ],
    aptitudeTopics: ['Logical Reasoning', 'Quantitative Aptitude', 'Verbal Ability'],
    codingTopics: ['Arrays', 'Strings', 'Algorithms', 'Dynamic Programming'],
    technicalTopics: ['Java', 'Python', 'SQL', 'DBMS', 'OOP', 'JavaScript'],
    hrThemes: [
      'Continuous learning agility and training readiness (InfyTQ-style adaptability)',
      'Resolving disagreements during team hackathons or projects',
      'Walkthrough of debugging a stubborn defect in college projects',
      'Career goals across full-stack, cloud, or data engineering tracks'
    ],
    mockPattern: {
      aptitudeCount: 5,
      technicalCount: 5,
      recommendedCodingTopic: 'Algorithms',
      durationMinutes: 15,
      difficultyMix: 'Easy to Medium'
    }
  },
  {
    slug: 'amazon',
    name: 'Amazon',
    industry: 'Cloud & E-Commerce Tech',
    company_type: 'Global Product & Cloud Platform',
    headquarters: 'Seattle, USA',
    overview:
      'Global technology leader spanning e-commerce, AWS cloud infrastructure, distributed storage, logistics optimization, and consumer AI services.',
    verified_source_note:
      'Verified Public Role Scope: Public SDE job descriptions highlight Data Structures & Algorithms, scalable object-oriented code, Linux/cloud basics, and Amazon Leadership Principles.',
    historical_pattern_note:
      'Historical Preparation Pattern: Historically features timed Online Assessments with Medium/Hard DSA coding problems plus Leadership Principle behavioral rounds alongside CS core.',
    roles: [
      {
        title: 'SDE I (New Grad / University Hire)',
        resumeRoleMapping: 'Backend Engineer',
        summary: 'Builds resilient backend microservices, APIs, and distributed workflows with strong time/space complexity discipline.',
        requiredSkills: ['Algorithms', 'Arrays', 'Strings', 'Dynamic Programming', 'Java', 'Python', 'OOP', 'System Design', 'SQL'],
        preferredSkills: ['AWS', 'Docker', 'REST API', 'Git', 'Unit Testing']
      },
      {
        title: 'Cloud Support Associate (AWS)',
        resumeRoleMapping: 'DevOps & Cloud Engineer',
        summary: 'Troubleshoots cloud networking, compute, Linux workloads, databases, and customer production architectures.',
        requiredSkills: ['Linux', 'Python', 'SQL', 'DBMS', 'Networking', 'AWS'],
        preferredSkills: ['Docker', 'Git', 'REST API', 'CI/CD']
      }
    ],
    aptitudeTopics: ['Logical Reasoning', 'Data Interpretation'],
    codingTopics: ['Arrays', 'Strings', 'Algorithms', 'Dynamic Programming'],
    technicalTopics: ['OOP', 'DBMS', 'SQL', 'Java', 'Python'],
    hrThemes: [
      'Customer Obsession: prioritizing end-user reliability over shortcuts',
      'Ownership & Bias for Action when facing ambiguous requirements',
      'Dive Deep: root-cause analysis using concrete metrics and logs',
      'Disagree and Commit in engineering design trade-offs'
    ],
    mockPattern: {
      aptitudeCount: 4,
      technicalCount: 6,
      recommendedCodingTopic: 'Dynamic Programming',
      durationMinutes: 20,
      difficultyMix: 'Medium to Hard'
    }
  },
  {
    slug: 'google',
    name: 'Google',
    industry: 'Search, Cloud & AI Tech',
    company_type: 'Global Product & AI Engineering',
    headquarters: 'Mountain View, USA',
    overview:
      'Global technology organization developing web search, Android, YouTube, Google Cloud, workspace collaboration tools, and frontier machine learning systems.',
    verified_source_note:
      'Verified Public Role Scope: University engineering descriptions prioritize clean problem decomposition, optimal algorithmic complexity, code readability, and CS fundamentals.',
    historical_pattern_note:
      'Historical Preparation Pattern: Historically centers on algorithmic coding rounds evaluating edge-case rigor, code maintainability, CS fundamentals, and Googleyness/leadership collaboration.',
    roles: [
      {
        title: 'Software Engineer (University Grad)',
        resumeRoleMapping: 'Backend Engineer',
        summary: 'Designs scalable algorithms, backend services, and high-throughput web/mobile systems in Python, Java, or C++.',
        requiredSkills: ['Algorithms', 'Arrays', 'Strings', 'Dynamic Programming', 'Python', 'Java', 'OOP', 'Git'],
        preferredSkills: ['System Design', 'SQL', 'TypeScript', 'Docker', 'Unit Testing']
      },
      {
        title: 'Associate Product Manager (APM)',
        resumeRoleMapping: 'Product Manager',
        summary: 'Drives product metrics, analytical estimation, user empathy, and technical prioritization alongside engineering teams.',
        requiredSkills: ['Data Interpretation', 'SQL', 'Python', 'Communication', 'Analytics'],
        preferredSkills: ['JavaScript', 'Machine Learning', 'A/B Testing']
      }
    ],
    aptitudeTopics: ['Logical Reasoning', 'Data Interpretation', 'Quantitative Aptitude'],
    codingTopics: ['Algorithms', 'Dynamic Programming', 'Arrays', 'Strings'],
    technicalTopics: ['Python', 'Java', 'C', 'OOP', 'SQL'],
    hrThemes: [
      'Navigating ambiguity when product specifications change mid-sprint',
      'Collaborative code review and receiving constructive feedback',
      'Balancing algorithmic elegance with practical delivery timelines',
      'Inclusive leadership in cross-functional student or open-source teams'
    ],
    mockPattern: {
      aptitudeCount: 4,
      technicalCount: 6,
      recommendedCodingTopic: 'Algorithms',
      durationMinutes: 20,
      difficultyMix: 'Medium to Hard'
    }
  },
  {
    slug: 'microsoft',
    name: 'Microsoft',
    industry: 'Enterprise Cloud & AI',
    company_type: 'Enterprise Software & Cloud',
    headquarters: 'Redmond, USA',
    overview:
      'Global software and cloud infrastructure provider powering Azure, Microsoft 365, developer tooling (VS Code/GitHub), and enterprise AI solutions.',
    verified_source_note:
      'Verified Public Role Scope: Entry SWE roles focus on solid OOP architecture, clean code without bugs, relational/cloud data patterns, and collaborative engineering.',
    historical_pattern_note:
      'Historical Preparation Pattern: Historically utilizes online coding assessments followed by technical problem-solving, CS core (OS/DBMS/OOP), and growth-mindset behavioral interviews.',
    roles: [
      {
        title: 'Software Engineer (SWE)',
        resumeRoleMapping: 'Full Stack Developer',
        summary: 'Develops full-stack cloud tools, APIs, and modular services with strong emphasis on OOP principles and automated testing.',
        requiredSkills: ['OOP', 'Arrays', 'Strings', 'Algorithms', 'Java', 'Python', 'SQL', 'Git'],
        preferredSkills: ['TypeScript', 'React', 'Docker', 'REST API', 'Unit Testing']
      },
      {
        title: 'Data & Applied Scientist',
        resumeRoleMapping: 'Data Scientist',
        summary: 'Applies statistical modeling, Python data pipelines, and SQL experimentation to production telemetry and AI features.',
        requiredSkills: ['Python', 'SQL', 'Data Analysis', 'Statistics', 'Machine Learning', 'Algorithms'],
        preferredSkills: ['Pandas', 'Deep Learning', 'Azure', 'Git']
      }
    ],
    aptitudeTopics: ['Logical Reasoning', 'Data Interpretation', 'Quantitative Aptitude'],
    codingTopics: ['Arrays', 'Strings', 'Algorithms', 'Dynamic Programming'],
    technicalTopics: ['OOP', 'DBMS', 'SQL', 'Java', 'Python', 'C'],
    hrThemes: [
      'Growth Mindset: learning rapidly after a technical mistake or failed deployment',
      'Designing accessible, maintainable software for diverse users',
      'Explaining trade-offs between memory efficiency and code clarity',
      'Cross-team collaboration on shared GitHub/sprint repositories'
    ],
    mockPattern: {
      aptitudeCount: 4,
      technicalCount: 6,
      recommendedCodingTopic: 'Strings',
      durationMinutes: 18,
      difficultyMix: 'Medium'
    }
  },
  {
    slug: 'wipro',
    name: 'Wipro',
    industry: 'IT Services & Consulting',
    company_type: 'Global IT Services',
    headquarters: 'Bengaluru, India',
    overview:
      'Technology services and consulting company providing cloud, cybersecurity, infrastructure modernization, and enterprise software engineering globally.',
    verified_source_note:
      'Verified Public Role Scope: Graduate project engineering tracks test foundational C/Java/Python syntax, aptitude fluency, verbal clarity, and relational SQL queries.',
    historical_pattern_note:
      'Historical Preparation Pattern: Historically runs an Aptitude + Written Communication + 2-problem Coding assessment before Technical and HR interviews.',
    roles: [
      {
        title: 'Project Engineer (NLTH / Elite)',
        resumeRoleMapping: 'Full Stack Developer',
        summary: 'Supports enterprise software builds, API scripting, test automation, and SQL data workflows.',
        requiredSkills: ['C', 'Java', 'Python', 'SQL', 'OOP', 'Quantitative Aptitude'],
        preferredSkills: ['HTML/CSS', 'JavaScript', 'DBMS', 'Git']
      }
    ],
    aptitudeTopics: ['Quantitative Aptitude', 'Logical Reasoning', 'Verbal Ability'],
    codingTopics: ['Basics', 'Arrays', 'Strings', 'Math'],
    technicalTopics: ['C', 'Java', 'Python', 'SQL', 'DBMS', 'HTML/CSS'],
    hrThemes: [
      'Willingness to learn enterprise frameworks across domains',
      'Communicating technical project steps to non-technical stakeholders',
      'Academic consistency and teamwork during lab/capstone projects',
      'Reliability and professional workplace ethics'
    ],
    mockPattern: {
      aptitudeCount: 5,
      technicalCount: 5,
      recommendedCodingTopic: 'Basics',
      durationMinutes: 15,
      difficultyMix: 'Easy to Medium'
    }
  },
  {
    slug: 'accenture',
    name: 'Accenture',
    industry: 'Technology Consulting',
    company_type: 'Consulting & Digital Engineering',
    headquarters: 'Dublin, Ireland',
    overview:
      'Global professional services and technology consulting firm specializing in enterprise cloud migration, web engineering, analytics, and managed platforms.',
    verified_source_note:
      'Verified Public Role Scope: Technology analyst & Associate Software Engineer roles emphasize pseudocode reasoning, web fundamentals, DBMS/SQL, and communication agility.',
    historical_pattern_note:
      'Historical Preparation Pattern: Historically screens through Cognitive/Technical MCQs (pseudocode, cloud/networking, MS/office/verbal) plus an optional Coding round.',
    roles: [
      {
        title: 'Associate Software Engineer (ASE)',
        resumeRoleMapping: 'Full Stack Developer',
        summary: 'Develops web components, SQL queries, and backend integrations inside agile client delivery teams.',
        requiredSkills: ['Java', 'Python', 'SQL', 'HTML/CSS', 'JavaScript', 'OOP'],
        preferredSkills: ['React', 'Git', 'REST API', 'DBMS']
      },
      {
        title: 'Advanced App Engineering Analyst',
        resumeRoleMapping: 'Full Stack Developer',
        summary: 'Hands-on application architecture, cloud deployment basics, and end-to-end full-stack delivery.',
        requiredSkills: ['JavaScript', 'React', 'Node.js', 'SQL', 'Arrays', 'Strings', 'OOP'],
        preferredSkills: ['Docker', 'TypeScript', 'AWS', 'CI/CD']
      }
    ],
    aptitudeTopics: ['Logical Reasoning', 'Verbal Ability', 'Quantitative Aptitude'],
    codingTopics: ['Basics', 'Arrays', 'Strings'],
    technicalTopics: ['HTML/CSS', 'JavaScript', 'Python', 'Java', 'SQL', 'OOP'],
    hrThemes: [
      'Client-first mindset and structured STAR storytelling',
      'Handling ambiguity when business requirements shift',
      'Team conflict resolution and active listening',
      'Motivation for technology consulting vs pure R&D'
    ],
    mockPattern: {
      aptitudeCount: 5,
      technicalCount: 5,
      recommendedCodingTopic: 'Strings',
      durationMinutes: 15,
      difficultyMix: 'Easy to Medium'
    }
  },
  {
    slug: 'flipkart',
    name: 'Flipkart',
    industry: 'E-Commerce & Fintech',
    company_type: 'Indian Consumer Tech Product',
    headquarters: 'Bengaluru, India',
    overview:
      'Major Indian e-commerce marketplace and supply-chain engineering platform running high-concurrency catalog, checkout, logistics, and payments systems.',
    verified_source_note:
      'Verified Public Role Scope: SDE & Analyst postings emphasize DSA fluency, machine-coding/OOP modularity, REST services, and SQL scale optimization.',
    historical_pattern_note:
      'Historical Preparation Pattern: Campus hiring & GRiD-style tracks historically focus heavily on Problem Solving/DSA coding, low-level OOP design, and DBMS concurrency.',
    roles: [
      {
        title: 'SDE I (Backend / Frontend)',
        resumeRoleMapping: 'Full Stack Developer',
        summary: 'Engineers low-latency marketplace APIs, clean React/UI interfaces, and reliable high-traffic transactional services.',
        requiredSkills: ['Algorithms', 'Arrays', 'Strings', 'Dynamic Programming', 'JavaScript', 'Node.js', 'SQL', 'OOP'],
        preferredSkills: ['React', 'Redis', 'Docker', 'REST API', 'System Design']
      },
      {
        title: 'Business / Data Analyst',
        resumeRoleMapping: 'Data Scientist',
        summary: 'Analyzes funnel conversion, supply-chain bottlenecks, and cohort retention using SQL, Python, and structured metrics.',
        requiredSkills: ['SQL', 'Python', 'Data Interpretation', 'Quantitative Aptitude', 'Data Analysis'],
        preferredSkills: ['Pandas', 'Statistics', 'DBMS']
      }
    ],
    aptitudeTopics: ['Data Interpretation', 'Quantitative Aptitude', 'Logical Reasoning'],
    codingTopics: ['Arrays', 'Strings', 'Algorithms', 'Dynamic Programming'],
    technicalTopics: ['OOP', 'DBMS', 'SQL', 'JavaScript', 'Java', 'Python'],
    hrThemes: [
      'Building resilient features under flash-sale traffic spikes',
      'Low-level OOP extensibility (designing clean classes before coding)',
      'Data-driven decision making using funnel/latency metrics',
      'Ownership from prototype to production debugging'
    ],
    mockPattern: {
      aptitudeCount: 4,
      technicalCount: 6,
      recommendedCodingTopic: 'Arrays',
      durationMinutes: 18,
      difficultyMix: 'Medium to Hard'
    }
  }
*/];
void _UNUSED_LEGACY_START;

function safeJsonParse(raw, fallback) {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

let seededOnce = false;
async function ensureCompaniesSeeded() {
  if (seededOnce) return;
  for (const c of COMPANY_CATALOG) {
    await dbAsync.run(
      `INSERT INTO companies
         (slug, name, industry, company_type, headquarters, overview, verified_source_note, historical_pattern_note,
          roles_json, aptitude_topics_json, coding_topics_json, technical_topics_json, hr_themes_json, mock_pattern_json,
          category, careers_url, locations_json, work_modes_json, experience_levels_json, eligibility_note, logo_badge)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(slug) DO UPDATE SET
         name = excluded.name,
         industry = excluded.industry,
         company_type = excluded.company_type,
         headquarters = excluded.headquarters,
         overview = excluded.overview,
         verified_source_note = excluded.verified_source_note,
         historical_pattern_note = excluded.historical_pattern_note,
         roles_json = excluded.roles_json,
         aptitude_topics_json = excluded.aptitude_topics_json,
         coding_topics_json = excluded.coding_topics_json,
         technical_topics_json = excluded.technical_topics_json,
         hr_themes_json = excluded.hr_themes_json,
         mock_pattern_json = excluded.mock_pattern_json,
         category = excluded.category,
         careers_url = excluded.careers_url,
         locations_json = excluded.locations_json,
         work_modes_json = excluded.work_modes_json,
         experience_levels_json = excluded.experience_levels_json,
         eligibility_note = excluded.eligibility_note,
         logo_badge = excluded.logo_badge`,
      [
        c.slug,
        c.name,
        c.industry,
        c.company_type,
        c.headquarters,
        c.overview,
        c.verified_source_note,
        c.historical_pattern_note,
        JSON.stringify(c.roles),
        JSON.stringify(c.aptitudeTopics),
        JSON.stringify(c.codingTopics),
        JSON.stringify(c.technicalTopics),
        JSON.stringify(c.hrThemes),
        JSON.stringify(c.mockPattern),
        c.category || 'Product-Based',
        c.careersUrl || '',
        JSON.stringify(c.locations || []),
        JSON.stringify(c.workModes || ['On-site']),
        JSON.stringify(c.experienceLevels || ['Fresher']),
        c.eligibilityNote || '',
        JSON.stringify(c.logoBadge || { initials: c.name.slice(0, 3).toUpperCase(), color: '#2563eb' })
      ]
    );
  }
  seededOnce = true;
}

function hydrateCompanyRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category || 'Product-Based',
    industry: row.industry,
    companyType: row.company_type,
    headquarters: row.headquarters,
    careersUrl: row.careers_url || '',
    locations: safeJsonParse(row.locations_json, []),
    workModes: safeJsonParse(row.work_modes_json, ['On-site']),
    experienceLevels: safeJsonParse(row.experience_levels_json, ['Fresher']),
    eligibilityNote: row.eligibility_note || '',
    logoBadge: safeJsonParse(row.logo_badge, { initials: String(row.name || 'CO').slice(0, 3).toUpperCase(), color: '#2563eb' }),
    overview: row.overview,
    verifiedSourceNote: row.verified_source_note,
    historicalPatternNote: row.historical_pattern_note,
    profileTypeLabel: 'Verified Role Profile & Historical Pattern Guide (Not a Live Vacancy Feed)',
    disclaimerBanner: INTEGRITY_DISCLAIMER,
    roles: safeJsonParse(row.roles_json, []),
    aptitudeTopics: safeJsonParse(row.aptitude_topics_json, []),
    codingTopics: safeJsonParse(row.coding_topics_json, []),
    technicalTopics: safeJsonParse(row.technical_topics_json, []),
    hrThemes: safeJsonParse(row.hr_themes_json, []),
    mockPattern: safeJsonParse(row.mock_pattern_json, {})
  };
}

async function getCompanyBySlugOrId(slugOrId) {
  await ensureCompaniesSeeded();
  const isNumeric = /^\d+$/.test(String(slugOrId));
  const row = await dbAsync.get(
    isNumeric ? 'SELECT * FROM companies WHERE id = ?' : 'SELECT * FROM companies WHERE lower(slug) = lower(?)',
    [slugOrId]
  );
  return hydrateCompanyRow(row);
}

/**
 * Aggregates all known skills & category accuracies for a user from real PrepSmart tables.
 */
async function getUserRealSkillSignals(userId) {
  const [userRow, skillProfile, latestResume, aptitudeRows, codingRows, technicalRows, mockRows] = await Promise.all([
    dbAsync.get('SELECT target_role, experience_level, degree, graduation_year FROM users WHERE id = ?', [userId]),
    getStudentSkillProfile(userId),
    dbAsync.get(
      'SELECT filename, target_role, score, match_percentage, analysis_result, extracted_text, created_at FROM resume_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
      [userId]
    ),
    dbAsync.all(
      'SELECT category, percentage, total_questions, correct_answers, created_at FROM aptitude_attempts WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    ),
    dbAsync.all(
      `SELECT ca.status, ca.question_id, cq.category, cq.difficulty, cq.title
       FROM coding_attempts ca
       LEFT JOIN coding_questions cq ON ca.question_id = cq.id
       WHERE ca.user_id = ?
       ORDER BY ca.created_at DESC`,
      [userId]
    ),
    dbAsync.all(
      'SELECT category, percentage, total_questions, correct_answers, created_at FROM technical_attempts WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    ),
    dbAsync.all(
      'SELECT company_id, role_name, score_percentage, correct_answers, total_questions, created_at FROM company_mock_attempts WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    )
  ]);

  const skillMap = new Map();
  const registerSkill = (name, source, score = 70, verified = false) => {
    if (!name) return;
    const key = String(name).trim().toLowerCase();
    const prev = skillMap.get(key);
    if (!prev) {
      skillMap.set(key, { name: String(name).trim(), score: Number(score || 0), sources: [source], verified });
    } else {
      prev.score = Math.max(prev.score, Number(score || 0));
      if (!prev.sources.includes(source)) prev.sources.push(source);
      if (verified) prev.verified = true;
    }
  };

  (skillProfile?.skills || []).forEach(s => {
    registerSkill(s.name, 'Skill Profile', s.mastery_score ?? s.proficiency ?? 65, Boolean(s.verified));
  });

  const resumeParsed = latestResume ? safeJsonParse(latestResume.analysis_result, {}) : null;
  if (resumeParsed && Array.isArray(resumeParsed.detectedSkills)) {
    resumeParsed.detectedSkills.forEach(s => registerSkill(s, 'Resume Analyzer', 70, false));
  }

  // Coding accepted categories strengthen coding skills
  const acceptedCodingByCat = new Map();
  const codingStatsByCat = new Map();
  const solvedCodingIds = new Set();
  codingRows.forEach(c => {
    const cat = c.category || 'Algorithms';
    const stat = codingStatsByCat.get(cat) || { total: 0, accepted: 0 };
    stat.total += 1;
    if (c.status === 'Accepted') {
      stat.accepted += 1;
      solvedCodingIds.add(c.question_id);
      acceptedCodingByCat.set(cat, true);
    }
    codingStatsByCat.set(cat, stat);
  });
  acceptedCodingByCat.forEach((_, cat) => registerSkill(cat, 'Coding Practice', 80, true));

  const aptStatsByCat = new Map();
  aptitudeRows.forEach(a => {
    const stat = aptStatsByCat.get(a.category) || { sum: 0, count: 0 };
    stat.sum += Number(a.percentage || 0);
    stat.count += 1;
    aptStatsByCat.set(a.category, stat);
  });

  const techStatsByCat = new Map();
  technicalRows.forEach(t => {
    const stat = techStatsByCat.get(t.category) || { sum: 0, count: 0 };
    stat.sum += Number(t.percentage || 0);
    stat.count += 1;
    techStatsByCat.set(t.category, stat);
    if (Number(t.percentage || 0) >= 60) {
      registerSkill(t.category, 'Technical Interview', Number(t.percentage), true);
    }
  });

  const expStr = String(userRow?.experience_level || 'Entry Level');
  const studentExperienceTier = /senior|mid|2\+|3\+|5\+|experienced/i.test(expStr) ? 'Experienced' : 'Fresher';
  let resolvedDegree = String(userRow?.degree || '').trim();
  if (!resolvedDegree && latestResume?.extracted_text) {
    const m = String(latestResume.extracted_text).match(/\b(B\.?Tech|B\.?E\.?|M\.?Tech|MCA|BCA|B\.?Sc|B\.?Com|BBA|MBA)\b/i);
    if (m) resolvedDegree = m[1];
  }
  const avgAptPct = aptitudeRows.length > 0 ? Math.round(aptitudeRows.reduce((s, r) => s + Number(r.percentage || 0), 0) / aptitudeRows.length) : null;
  const avgTechPct = technicalRows.length > 0 ? Math.round(technicalRows.reduce((s, r) => s + Number(r.percentage || 0), 0) / technicalRows.length) : null;

  return {
    studentProfile: {
      targetRole: userRow?.target_role || 'Full Stack Developer',
      experienceLevel: expStr,
      studentExperienceTier,
      degree: resolvedDegree,
      graduationYear: Number(userRow?.graduation_year || 2026),
      avgAptitudePct: avgAptPct,
      avgTechnicalPct: avgTechPct
    },
    skillMap,
    latestResume: latestResume
      ? {
          filename: latestResume.filename,
          targetRole: latestResume.target_role,
          score: latestResume.score,
          detectedSkills: resumeParsed?.detectedSkills || []
        }
      : null,
    aptStatsByCat,
    codingStatsByCat,
    techStatsByCat,
    solvedCodingCount: solvedCodingIds.size,
    totalCodingAttempts: codingRows.length,
    mockRows
  };
}

/**
 * Compares the student's actual detected/verified skills against a company role's requirements.
 */
function compareStudentSkillsWithRole(signals, roleObj) {
  const required = roleObj?.requiredSkills || [];
  const preferred = roleObj?.preferredSkills || [];
  const allTarget = Array.from(new Set([...required, ...preferred]));
  const reqSet = new Set(required.map(s => s.toLowerCase()));

  const aliases = {
    'data structures': ['arrays', 'strings', 'algorithms', 'dynamic programming'],
    'algorithms': ['dynamic programming', 'arrays', 'strings'],
    'dbms': ['sql', 'postgresql', 'mysql', 'mongodb'],
    'sql': ['dbms', 'postgresql', 'mysql'],
    'oop': ['java', 'python', 'c++', 'typescript'],
    'rest api': ['node.js', 'javascript', 'python', 'java'],
    'html/css': ['html', 'css', 'react', 'javascript'],
    'javascript': ['typescript', 'react', 'node.js', 'html/css'],
    'analytics': ['data analysis', 'sql', 'python', 'data interpretation']
  };

  const matched = [];
  const partial = [];
  const missing = [];

  for (const target of allTarget) {
    const k = target.toLowerCase();
    const isRequired = reqSet.has(k);
    const direct = signals.skillMap.get(k);
    if (direct) {
      matched.push({
        skill: target,
        required: isRequired,
        score: Math.round(direct.score),
        sources: direct.sources,
        verified: direct.verified
      });
    } else {
      const adjKeys = aliases[k] || [];
      let adjHit = null;
      for (const ak of adjKeys) {
        if (signals.skillMap.has(ak)) {
          adjHit = signals.skillMap.get(ak);
          break;
        }
      }
      if (adjHit) {
        partial.push({
          skill: target,
          required: isRequired,
          relatedSkill: adjHit.name,
          reason: `Related background in ${adjHit.name} (${adjHit.sources.join(', ')})`
        });
      } else {
        missing.push({
          skill: target,
          required: isRequired
        });
      }
    }
  }

  let totalWeight = 0;
  let earnedWeight = 0;
  allTarget.forEach(t => {
    const w = reqSet.has(t.toLowerCase()) ? 2 : 1;
    totalWeight += w;
    if (matched.some(m => m.skill === t)) earnedWeight += w;
    else if (partial.some(p => p.skill === t)) earnedWeight += w * 0.5;
  });

  const matchPercentage = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;

  return {
    roleTitle: roleObj?.title || 'Software Engineer',
    resumeRoleMapping: roleObj?.resumeRoleMapping || 'Full Stack Developer',
    matchPercentage,
    matched,
    partial,
    missing,
    totalRequirements: allTarget.length
  };
}

/**
 * Computes real Preparation Tracker metrics across Aptitude, Coding, Technical, Mock, and Plan Topics.
 */
function computePreparationTracker(signals, company, roleTitle, planRow = null) {
  const aptScores = [];
  company.aptitudeTopics.forEach(cat => {
    const st = signals.aptStatsByCat.get(cat);
    if (st && st.count > 0) aptScores.push(Math.round(st.sum / st.count));
  });
  const practiceAccuracy = aptScores.length > 0
    ? Math.round(aptScores.reduce((s, v) => s + v, 0) / aptScores.length)
    : null;

  const techScores = [];
  company.technicalTopics.forEach(cat => {
    const st = signals.techStatsByCat.get(cat);
    if (st && st.count > 0) techScores.push(Math.round(st.sum / st.count));
  });
  const technicalAccuracy = techScores.length > 0
    ? Math.round(techScores.reduce((s, v) => s + v, 0) / techScores.length)
    : null;

  let codTotal = 0;
  let codAccepted = 0;
  company.codingTopics.forEach(cat => {
    const st = signals.codingStatsByCat.get(cat);
    if (st) {
      codTotal += st.total;
      codAccepted += st.accepted;
    }
  });
  const codingPerformance = codTotal > 0 ? Math.round((codAccepted / codTotal) * 100) : null;

  const companyMocks = signals.mockRows.filter(m => Number(m.company_id) === Number(company.id));
  const mockAverage = companyMocks.length > 0
    ? Math.round(companyMocks.reduce((s, m) => s + Number(m.score_percentage || 0), 0) / companyMocks.length)
    : null;

  // Topic tracking derived from saved prep plan OR default company topics
  let roadmapTasks = planRow ? safeJsonParse(planRow.roadmap_json, []) : [];
  const checklistState = planRow ? safeJsonParse(planRow.checklist_state_json, {}) : {};

  if (!Array.isArray(roadmapTasks) || roadmapTasks.length === 0) {
    // Default topic checklist derived from company topics so tracker shows remaining topics cleanly even before generating custom roadmap
    roadmapTasks = [
      ...company.aptitudeTopics.map((t, i) => ({ id: `apt-${i}`, title: `Aptitude: ${t}`, moduleKey: 'aptitude', category: t })),
      ...company.codingTopics.map((t, i) => ({ id: `cod-${i}`, title: `Coding: ${t}`, moduleKey: 'coding', category: t })),
      ...company.technicalTopics.slice(0, 4).map((t, i) => ({ id: `tech-${i}`, title: `Technical: ${t}`, moduleKey: 'technical', category: t }))
    ];
  }

  const completedTopics = [];
  const remainingTopics = [];
  roadmapTasks.forEach(t => {
    const isChecked = Boolean(checklistState[t.id]);
    // Also treat category as organically practiced if user has >=70% avg on that module topic
    if (isChecked) {
      completedTopics.push({ id: t.id, title: t.title, moduleKey: t.moduleKey });
    } else {
      remainingTopics.push({ id: t.id, title: t.title, moduleKey: t.moduleKey });
    }
  });

  // Composite readiness only from active real scores (0 if no company-relevant activity yet)
  const parts = [];
  if (practiceAccuracy !== null) parts.push({ val: practiceAccuracy, w: 0.25 });
  if (codingPerformance !== null) parts.push({ val: codingPerformance, w: 0.30 });
  if (technicalAccuracy !== null) parts.push({ val: technicalAccuracy, w: 0.25 });
  if (mockAverage !== null) parts.push({ val: mockAverage, w: 0.20 });

  let interviewReadiness = 0;
  if (parts.length > 0) {
    const wSum = parts.reduce((s, p) => s + p.w, 0);
    interviewReadiness = Math.round(parts.reduce((s, p) => s + p.val * p.w, 0) / wSum);
  }

  return {
    roleName: roleTitle,
    hasSavedRoadmap: Boolean(planRow),
    completedTopicsCount: completedTopics.length,
    totalTopicsCount: roadmapTasks.length,
    completedTopics,
    remainingTopics,
    practiceAccuracy,
    technicalAccuracy,
    codingPerformance,
    codingStats: { accepted: codAccepted, attempts: codTotal },
    mockAverage,
    mockAttemptsCount: companyMocks.length,
    interviewReadiness,
    readinessLabel:
      parts.length === 0
        ? 'Not Started'
        : interviewReadiness >= 78
          ? 'Strong Fit'
          : interviewReadiness >= 55
            ? 'Progressing'
            : 'Needs Practice'
  };
}

function computeSmartCompanyRecommendation(signals, company, plan = null) {
  const sp = signals.studentProfile || {};
  const targetRoleLower = String(sp.targetRole || '').toLowerCase();
  const degreeLower = String(sp.degree || '').toLowerCase();

  let bestRole = company.roles[0] || { title: 'Software Developer', requiredSkills: [], preferredSkills: [] };
  let bestSkillMatch = compareStudentSkillsWithRole(signals, bestRole);
  let bestSmartScore = -1;
  let bestReasons = [];

  for (const rl of company.roles) {
    const sm = compareStudentSkillsWithRole(signals, rl);
    const reasons = [];
    let score = sm.matchPercentage * 0.65;

    const rlTitleLower = String(rl.title || '').toLowerCase();
    const rlMapLower = String(rl.resumeRoleMapping || '').toLowerCase();
    const roleWords = targetRoleLower.split(/\s+/).filter(w => w.length >= 3);
    if (roleWords.some(w => rlTitleLower.includes(w) || rlMapLower.includes(w))) {
      score += 18;
      reasons.push(`Aligns with your preferred role (${sp.targetRole})`);
    }

    const roleExp = rl.experienceLevel || 'Fresher';
    if (roleExp === sp.studentExperienceTier || company.experienceLevels.includes(sp.studentExperienceTier)) {
      score += 8;
      reasons.push(`Supports ${sp.studentExperienceTier} applicants`);
    }

    if (degreeLower && Array.isArray(rl.eligibilityDegrees)) {
      const degMatch = rl.eligibilityDegrees.some(d => {
        const dl = d.toLowerCase();
        return dl === 'any graduate' || degreeLower.includes(dl.replace(/\./g, '')) || dl.replace(/\./g, '').includes(degreeLower.replace(/\./g, ''));
      });
      if (degMatch) {
        score += 9;
        reasons.push(`Matches your degree profile (${sp.degree})`);
      }
    }

    if (sm.matched.length > 0) {
      reasons.push(`${sm.matched.length} verified/detected skill(s): ${sm.matched.slice(0, 3).map(m => m.skill).join(', ')}`);
    }

    const pracPts = [sp.avgAptitudePct, sp.avgTechnicalPct].filter(v => v !== null);
    if (pracPts.length > 0) {
      const avgP = pracPts.reduce((s, v) => s + v, 0) / pracPts.length;
      score += Math.round((avgP / 100) * 10);
      if (avgP >= 60) reasons.push(`Supported by ${Math.round(avgP)}% recent practice score`);
    }

    if (reasons.length === 0) {
      reasons.push(`Relevant ${company.category} career track in ${company.industry}`);
    }

    const bounded = Math.min(100, Math.round(score));
    if (bounded > bestSmartScore) {
      bestSmartScore = bounded;
      bestRole = rl;
      bestSkillMatch = sm;
      bestReasons = reasons.slice(0, 3);
    }
  }

  const tracker = computePreparationTracker(signals, company, plan?.role_name || bestRole.title, plan);
  return {
    bestRole,
    bestSkillMatch,
    smartScore: Math.max(0, bestSmartScore),
    whyRecommended: bestReasons,
    missingSkills: bestSkillMatch.missing.slice(0, 6).map(m => m.skill),
    tracker
  };
}

/**
 * List searchable & filterable companies with Smart Job Matching, facets & optional pagination.
 */
async function listCompaniesWithMeta(userId, filters = {}) {
  await ensureCompaniesSeeded();
  const {
    q = '',
    industry = '',
    category = '',
    role = '',
    location = '',
    experience = '',
    skill = '',
    workMode = '',
    bookmarkedOnly = false,
    page = null,
    limit = null
  } = filters || {};

  const [rows, bookmarks, signals, plans] = await Promise.all([
    dbAsync.all('SELECT * FROM companies ORDER BY id ASC'),
    dbAsync.all('SELECT company_id FROM company_bookmarks WHERE user_id = ?', [userId]),
    getUserRealSkillSignals(userId),
    dbAsync.all('SELECT company_id, role_name, roadmap_json, checklist_state_json FROM company_prep_plans WHERE user_id = ?', [userId])
  ]);

  const bookmarkSet = new Set(bookmarks.map(b => b.company_id));
  const planByCompany = new Map();
  plans.forEach(p => {
    if (!planByCompany.has(p.company_id)) planByCompany.set(p.company_id, p);
  });

  const facetCategories = new Set();
  const facetRoles = new Set();
  const facetLocations = new Set();
  const facetSkills = new Set();
  const facetWorkModes = new Set();
  const facetExp = new Set();

  const hydratedItems = rows.map(r => {
    const c = hydrateCompanyRow(r);
    facetCategories.add(c.category);
    c.locations.forEach(l => facetLocations.add(l));
    c.workModes.forEach(w => facetWorkModes.add(w));
    c.experienceLevels.forEach(ex => facetExp.add(ex));
    c.roles.forEach(rl => {
      facetRoles.add(rl.title);
      (rl.requiredSkills || []).forEach(sk => facetSkills.add(sk));
    });

    const isBookmarked = bookmarkSet.has(c.id);
    const plan = planByCompany.get(c.id) || null;
    const primaryRole = c.roles[0] || { title: 'Software Engineer', requiredSkills: [], preferredSkills: [] };
    const primarySkillMatch = compareStudentSkillsWithRole(signals, primaryRole);
    const smart = computeSmartCompanyRecommendation(signals, c, plan);
    const allRequiredSkills = Array.from(new Set(c.roles.flatMap(rl => [...(rl.requiredSkills || []), ...(rl.preferredSkills || [])])));

    return {
      id: c.id,
      slug: c.slug,
      name: c.name,
      category: c.category,
      industry: c.industry,
      companyType: c.companyType,
      headquarters: c.headquarters,
      careersUrl: c.careersUrl,
      locations: c.locations,
      workModes: c.workModes,
      experienceLevels: c.experienceLevels,
      eligibilityNote: c.eligibilityNote,
      logoBadge: c.logoBadge,
      overview: c.overview,
      isBookmarked,
      roleCount: c.roles.length,
      primaryRoleTitle: primaryRole.title,
      roles: c.roles.map(rl => rl.title),
      roleDetails: c.roles.map(rl => ({ title: rl.title, experienceLevel: rl.experienceLevel || 'Fresher' })),
      keySkills: allRequiredSkills.slice(0, 8),
      allSkills: allRequiredSkills,
      skillMatchPercentage: primarySkillMatch.matchPercentage,
      bestMatchedRole: smart.bestRole.title,
      smartMatchScore: smart.smartScore,
      whyRecommended: smart.whyRecommended,
      missingSkills: smart.missingSkills,
      interviewReadiness: smart.tracker.interviewReadiness,
      completedTopicsCount: smart.tracker.completedTopicsCount,
      totalTopicsCount: smart.tracker.totalTopicsCount,
      hasSavedRoadmap: smart.tracker.hasSavedRoadmap
    };
  });

  const qLower = String(q || '').trim().toLowerCase();
  const indLower = String(industry || '').trim().toLowerCase();
  const catLower = String(category || '').trim().toLowerCase();
  const roleLower = String(role || '').trim().toLowerCase();
  const locLower = String(location || '').trim().toLowerCase();
  const expLower = String(experience || '').trim().toLowerCase();
  const skillLower = String(skill || '').trim().toLowerCase();
  const modeLower = String(workMode || '').trim().toLowerCase();

  const filtered = hydratedItems.filter(item => {
    if (bookmarkedOnly && !item.isBookmarked) return false;
    if (indLower && indLower !== 'all' && !item.industry.toLowerCase().includes(indLower)) return false;
    if (catLower && catLower !== 'all' && item.category.toLowerCase() !== catLower) return false;
    if (roleLower && roleLower !== 'all' && !item.roles.some(r => r.toLowerCase().includes(roleLower))) return false;
    if (locLower && locLower !== 'all' && !item.locations.some(l => l.toLowerCase().includes(locLower))) return false;
    if (expLower && expLower !== 'all' && !item.experienceLevels.some(e => e.toLowerCase() === expLower)) return false;
    if (modeLower && modeLower !== 'all' && !item.workModes.some(w => w.toLowerCase() === modeLower)) return false;
    if (skillLower && skillLower !== 'all' && !item.allSkills.some(s => s.toLowerCase().includes(skillLower))) return false;
    if (qLower) {
      const hay = [
        item.name,
        item.category,
        item.industry,
        item.companyType,
        item.headquarters,
        item.overview,
        ...item.locations,
        ...item.roles,
        ...item.allSkills
      ].join(' ').toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });

  const recommendedJobs = [...hydratedItems]
    .sort((a, b) => b.smartMatchScore - a.smartMatchScore || a.id - b.id)
    .slice(0, 6)
    .map(item => ({
      slug: item.slug,
      name: item.name,
      category: item.category,
      logoBadge: item.logoBadge,
      careersUrl: item.careersUrl,
      recommendedRole: item.bestMatchedRole,
      smartMatchScore: item.smartScore,
      whyRecommended: item.whyRecommended,
      missingSkills: item.missingSkills,
      workModes: item.workModes,
      locations: item.locations.slice(0, 3)
    }));

  const totalCount = filtered.length;
  const parsedPage = page !== null && page !== '' ? Math.max(1, parseInt(page, 10) || 1) : null;
  const parsedLimit = limit !== null && limit !== '' ? Math.max(1, Math.min(50, parseInt(limit, 10) || 9)) : null;

  let paged = filtered;
  let totalPages = 1;
  let currentPage = 1;
  if (parsedPage !== null || parsedLimit !== null) {
    const perPage = parsedLimit || 9;
    totalPages = Math.max(1, Math.ceil(totalCount / perPage));
    currentPage = Math.min(parsedPage || 1, totalPages);
    const offset = (currentPage - 1) * perPage;
    paged = filtered.slice(offset, offset + perPage);
  }

  return {
    companies: paged,
    totalCount,
    page: currentPage,
    totalPages,
    recommendedJobs,
    studentProfile: signals.studentProfile,
    facets: {
      categories: Array.from(facetCategories),
      roles: Array.from(facetRoles).sort(),
      locations: Array.from(facetLocations).sort(),
      workModes: Array.from(facetWorkModes).sort(),
      experienceLevels: Array.from(facetExp),
      skills: Array.from(facetSkills).sort()
    }
  };
}

async function listCompanies(userId, opts = {}) {
  const out = await listCompaniesWithMeta(userId, opts);
  return out.companies;
}

/**
 * Full Company Profile + Skill Match + Preparation Tracker + Saved Roadmap + Mock History.
 */
async function getCompanyProfile(userId, slugOrId, requestedRole = '') {
  const company = await getCompanyBySlugOrId(slugOrId);
  if (!company) return null;

  const selectedRole =
    company.roles.find(r => r.title.toLowerCase() === String(requestedRole || '').trim().toLowerCase()) ||
    company.roles[0];

  const [bookmarkRow, planRow, signals, mockHistory] = await Promise.all([
    dbAsync.get('SELECT id FROM company_bookmarks WHERE user_id = ? AND company_id = ?', [userId, company.id]),
    dbAsync.get(
      'SELECT * FROM company_prep_plans WHERE user_id = ? AND company_id = ? AND role_name = ?',
      [userId, company.id, selectedRole.title]
    ),
    getUserRealSkillSignals(userId),
    dbAsync.all(
      `SELECT id, role_name, total_questions, correct_answers, score_percentage, breakdown_json, time_spent_sec, created_at
       FROM company_mock_attempts
       WHERE user_id = ? AND company_id = ?
       ORDER BY created_at DESC LIMIT 8`,
      [userId, company.id]
    )
  ]);

  const skillMatch = compareStudentSkillsWithRole(signals, selectedRole);
  const tracker = computePreparationTracker(signals, company, selectedRole.title, planRow);
  const roadmap = planRow ? safeJsonParse(planRow.roadmap_json, []) : [];
  const checklistState = planRow ? safeJsonParse(planRow.checklist_state_json, {}) : {};

  // Build JD template string purely from verified role expectations for optional Resume Analyzer matching
  const resumeJdTemplate = `Target Company & Role: ${company.name} - ${selectedRole.title}\nOverview: ${selectedRole.summary}\nRequired Skills: ${(selectedRole.requiredSkills || []).join(', ')}\nPreferred Skills: ${(selectedRole.preferredSkills || []).join(', ')}`;

  return {
    company,
    isBookmarked: Boolean(bookmarkRow),
    selectedRole,
    skillMatch,
    tracker,
    prepPlan: planRow
      ? {
          id: planRow.id,
          roleName: planRow.role_name,
          roadmap,
          checklistState,
          updatedAt: planRow.updated_at
        }
      : null,
    latestResumeSummary: signals.latestResume
      ? {
          filename: signals.latestResume.filename,
          score: signals.latestResume.score
        }
      : null,
    resumeJdTemplate,
    mockHistory: mockHistory.map(m => ({
      ...m,
      breakdown: safeJsonParse(m.breakdown_json, {})
    }))
  };
}

async function toggleBookmark(userId, slugOrId) {
  const company = await getCompanyBySlugOrId(slugOrId);
  if (!company) return null;

  const existing = await dbAsync.get(
    'SELECT id FROM company_bookmarks WHERE user_id = ? AND company_id = ?',
    [userId, company.id]
  );

  if (existing) {
    await dbAsync.run('DELETE FROM company_bookmarks WHERE id = ? AND user_id = ?', [existing.id, userId]);
    return { companyId: company.id, slug: company.slug, isBookmarked: false };
  }

  await dbAsync.run('INSERT INTO company_bookmarks (user_id, company_id) VALUES (?, ?)', [userId, company.id]);
  return { companyId: company.id, slug: company.slug, isBookmarked: true };
}

/**
 * Generates and persists a personalized preparation roadmap for (userId, company, roleName).
 */
async function generateCustomPrepPath(userId, slugOrId, requestedRole = '') {
  const company = await getCompanyBySlugOrId(slugOrId);
  if (!company) return null;

  const selectedRole =
    company.roles.find(r => r.title.toLowerCase() === String(requestedRole || '').trim().toLowerCase()) ||
    company.roles[0];

  const [signals, existingPlan] = await Promise.all([
    getUserRealSkillSignals(userId),
    dbAsync.get(
      'SELECT * FROM company_prep_plans WHERE user_id = ? AND company_id = ? AND role_name = ?',
      [userId, company.id, selectedRole.title]
    )
  ]);

  const skillMatch = compareStudentSkillsWithRole(signals, selectedRole);
  const trackerSnapshot = computePreparationTracker(signals, company, selectedRole.title, null);
  const existingChecklist = existingPlan ? safeJsonParse(existingPlan.checklist_state_json, {}) : {};

  const roadmap = [];

  // Phase 1: Missing & Partial Role Skills -> Resume & Technical Core
  skillMatch.missing.slice(0, 3).forEach((ms, i) => {
    roadmap.push({
      id: `gap-req-${i}`,
      phase: 'Phase 1: Core Skill Gaps',
      title: `Learn & verify ${ms.skill}`,
      category: ms.skill,
      moduleKey: company.technicalTopics.includes(ms.skill) ? 'technical' : company.codingTopics.includes(ms.skill) ? 'coding' : 'ai-coach',
      targetTopic: ms.skill,
      priority: ms.required ? 'High' : 'Medium',
      estimatedHours: 3,
      reason: `${ms.required ? 'Required' : 'Preferred'} for ${selectedRole.title} at ${company.name} — not yet verified in your profile or resume.`
    });
  });

  // Phase 2: Historical Aptitude Focus Areas
  company.aptitudeTopics.slice(0, 3).forEach((aptCat, i) => {
    const st = signals.aptStatsByCat.get(aptCat);
    const avg = st && st.count > 0 ? Math.round(st.sum / st.count) : null;
    roadmap.push({
      id: `apt-${i}`,
      phase: 'Phase 2: Aptitude Pattern Drill',
      title: `Practice ${aptCat}`,
      category: aptCat,
      moduleKey: 'aptitude',
      targetTopic: aptCat,
      priority: avg === null || avg < 70 ? 'High' : 'Medium',
      estimatedHours: 2,
      reason: avg === null
        ? `Historical ${company.name} assessments test ${aptCat}. No attempts recorded yet.`
        : `Your current ${aptCat} accuracy is ${avg}% across ${st.count} attempt(s). Aim for 75%+ speed & accuracy.`
    });
  });

  // Phase 3: Coding & Problem Solving Emphasis
  company.codingTopics.slice(0, 3).forEach((codCat, i) => {
    const st = signals.codingStatsByCat.get(codCat);
    const accPct = st && st.total > 0 ? Math.round((st.accepted / st.total) * 100) : null;
    roadmap.push({
      id: `cod-${i}`,
      phase: 'Phase 3: Coding & DSA Execution',
      title: `Solve ${codCat} coding challenges`,
      category: codCat,
      moduleKey: 'coding',
      targetTopic: codCat,
      priority: accPct === null || accPct < 65 ? 'High' : 'Medium',
      estimatedHours: 4,
      reason: accPct === null
        ? `${company.name} coding patterns emphasize ${codCat}. Complete verified problems in the Coding Sandbox.`
        : `Current ${codCat} acceptance rate is ${accPct}% (${st.accepted}/${st.total}). Focus on edge cases & time complexity.`
    });
  });

  // Phase 4: Technical Core, Resume Alignment, Behavioral & Mock Verification
  roadmap.push({
    id: 'resume-align',
    phase: 'Phase 4: Resume, Behavioral & Mock Verification',
    title: `Align resume keywords to ${selectedRole.title}`,
    category: 'Resume Match',
    moduleKey: 'resume',
    targetTopic: selectedRole.resumeRoleMapping,
    priority: skillMatch.matchPercentage < 65 ? 'High' : 'Medium',
    estimatedHours: 1.5,
    reason: `Current skill overlap is ${skillMatch.matchPercentage}%. Compare your PDF/DOCX against the role expectations in Resume Analyzer.`
  });

  roadmap.push({
    id: 'hr-behavioral',
    phase: 'Phase 4: Resume, Behavioral & Mock Verification',
    title: `Prepare ${company.name} behavioral STAR stories`,
    category: 'HR / Behavioral',
    moduleKey: 'mock',
    targetTopic: selectedRole.resumeRoleMapping,
    priority: 'Medium',
    estimatedHours: 1.5,
    reason: `Rehearse themes like "${company.hrThemes[0]}" in AI Mock Interview using concrete metrics.`
  });

  roadmap.push({
    id: 'company-mock-final',
    phase: 'Phase 4: Resume, Behavioral & Mock Verification',
    title: `Complete timed ${company.name} Pattern Mock Test`,
    category: 'Company Mock Test',
    moduleKey: 'company-mock',
    targetTopic: company.slug,
    priority: 'High',
    estimatedHours: 1,
    reason: `Benchmark timing and accuracy against historical ${company.name} (${company.mockPattern?.difficultyMix || 'Standard'}) topic distributions.`
  });

  // Preserve valid previous checked items, initialize unseen tasks false
  const nextChecklist = {};
  roadmap.forEach(t => {
    nextChecklist[t.id] = Boolean(existingChecklist[t.id]);
  });

  await dbAsync.run(
    `INSERT INTO company_prep_plans (user_id, company_id, role_name, roadmap_json, checklist_state_json, readiness_snapshot, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(user_id, company_id, role_name) DO UPDATE SET
       roadmap_json = excluded.roadmap_json,
       checklist_state_json = excluded.checklist_state_json,
       readiness_snapshot = excluded.readiness_snapshot,
       updated_at = CURRENT_TIMESTAMP`,
    [
      userId,
      company.id,
      selectedRole.title,
      JSON.stringify(roadmap),
      JSON.stringify(nextChecklist),
      trackerSnapshot.interviewReadiness
    ]
  );

  const savedPlan = await dbAsync.get(
    'SELECT * FROM company_prep_plans WHERE user_id = ? AND company_id = ? AND role_name = ?',
    [userId, company.id, selectedRole.title]
  );

  return {
    planId: savedPlan.id,
    companySlug: company.slug,
    companyName: company.name,
    roleName: selectedRole.title,
    skillMatch,
    roadmap,
    checklistState: nextChecklist,
    tracker: computePreparationTracker(signals, company, selectedRole.title, savedPlan)
  };
}

async function togglePrepTask(userId, planId, taskId, completed) {
  const plan = await dbAsync.get(
    'SELECT * FROM company_prep_plans WHERE id = ? AND user_id = ?',
    [planId, userId]
  );
  if (!plan) return null;

  const roadmap = safeJsonParse(plan.roadmap_json, []);
  if (!roadmap.some(t => t.id === taskId)) {
    return { invalidTask: true };
  }

  const checklist = safeJsonParse(plan.checklist_state_json, {});
  checklist[taskId] = Boolean(completed);

  await dbAsync.run(
    'UPDATE company_prep_plans SET checklist_state_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?',
    [JSON.stringify(checklist), planId, userId]
  );

  const [companyRow, signals] = await Promise.all([
    dbAsync.get('SELECT * FROM companies WHERE id = ?', [plan.company_id]),
    getUserRealSkillSignals(userId)
  ]);
  const updatedPlan = { ...plan, checklist_state_json: JSON.stringify(checklist) };
  const tracker = computePreparationTracker(signals, hydrateCompanyRow(companyRow), plan.role_name, updatedPlan);

  return {
    planId: plan.id,
    checklistState: checklist,
    tracker
  };
}

/**
 * Builds a timed assessment from real PrepSmart DB Aptitude & Technical banks matching
 * historical company topic patterns. Never sends answers or explanations before submission.
 */
async function startCompanyMockTest(userId, slugOrId, requestedRole = '') {
  const company = await getCompanyBySlugOrId(slugOrId);
  if (!company) return null;

  const selectedRole =
    company.roles.find(r => r.title.toLowerCase() === String(requestedRole || '').trim().toLowerCase()) ||
    company.roles[0];

  const pattern = company.mockPattern || { aptitudeCount: 4, technicalCount: 4, durationMinutes: 15 };
  const aptCount = Math.min(8, Math.max(2, Number(pattern.aptitudeCount || 4)));
  const techCount = Math.min(8, Math.max(2, Number(pattern.technicalCount || 4)));

  // Fetch Aptitude questions matching company's aptitude topics (fallback to all clean aptitude questions if needed)
  const aptPlaceholders = company.aptitudeTopics.map(() => '?').join(',');
  let aptQuestions = company.aptitudeTopics.length > 0
    ? await dbAsync.all(
        `SELECT id, question, option_a, option_b, option_c, option_d, correct_answer, explanation, category, difficulty
         FROM questions
         WHERE category IN (${aptPlaceholders}) AND category NOT LIKE 'XSS_%'
         ORDER BY RANDOM() LIMIT ?`,
        [...company.aptitudeTopics, aptCount]
      )
    : [];

  if (aptQuestions.length < aptCount) {
    const existingIds = new Set(aptQuestions.map(q => q.id));
    const fill = await dbAsync.all(
      `SELECT id, question, option_a, option_b, option_c, option_d, correct_answer, explanation, category, difficulty
       FROM questions WHERE category NOT LIKE 'XSS_%' ORDER BY RANDOM() LIMIT ?`,
      [aptCount * 2]
    );
    for (const q of fill) {
      if (!existingIds.has(q.id) && aptQuestions.length < aptCount) {
        aptQuestions.push(q);
        existingIds.add(q.id);
      }
    }
  }

  // Fetch Technical questions matching company's technical topics
  const techPlaceholders = company.technicalTopics.map(() => '?').join(',');
  let techQuestions = company.technicalTopics.length > 0
    ? await dbAsync.all(
        `SELECT id, question, option_a, option_b, option_c, option_d, answer AS correct_answer, explanation, category, difficulty
         FROM technical_questions
         WHERE category IN (${techPlaceholders}) AND category NOT LIKE 'XSS_%'
         ORDER BY RANDOM() LIMIT ?`,
        [...company.technicalTopics, techCount]
      )
    : [];

  if (techQuestions.length < techCount) {
    const existingIds = new Set(techQuestions.map(q => q.id));
    const fill = await dbAsync.all(
      `SELECT id, question, option_a, option_b, option_c, option_d, answer AS correct_answer, explanation, category, difficulty
       FROM technical_questions WHERE category NOT LIKE 'XSS_%' ORDER BY RANDOM() LIMIT ?`,
      [techCount * 2]
    );
    for (const q of fill) {
      if (!existingIds.has(q.id) && techQuestions.length < techCount) {
        techQuestions.push(q);
        existingIds.add(q.id);
      }
    }
  }

  // Pick a real matching coding challenge recommendation from PrepSmart coding bank
  const codingTopic = pattern.recommendedCodingTopic || company.codingTopics[0] || 'Arrays';
  const suggestedCoding = await dbAsync.get(
    `SELECT id, title, difficulty, category FROM coding_questions WHERE category = ? ORDER BY RANDOM() LIMIT 1`,
    [codingTopic]
  ) || await dbAsync.get('SELECT id, title, difficulty, category FROM coding_questions ORDER BY RANDOM() LIMIT 1');

  // Combine into unified answer-key metadata (kept strictly server-side until submission!)
  const metaQuestions = [
    ...aptQuestions.map((q, idx) => ({
      uid: `apt_${q.id}_${idx}`,
      sourceTable: 'questions',
      sourceId: q.id,
      section: 'Aptitude',
      category: q.category,
      difficulty: q.difficulty,
      question: q.question,
      options: {
        option_a: q.option_a,
        option_b: q.option_b,
        option_c: q.option_c,
        option_d: q.option_d
      },
      correctAnswer: q.correct_answer,
      explanation: q.explanation
    })),
    ...techQuestions.map((q, idx) => ({
      uid: `tech_${q.id}_${idx}`,
      sourceTable: 'technical_questions',
      sourceId: q.id,
      section: 'Technical',
      category: q.category,
      difficulty: q.difficulty,
      question: q.question,
      options: {
        option_a: q.option_a,
        option_b: q.option_b,
        option_c: q.option_c,
        option_d: q.option_d
      },
      correctAnswer: q.correct_answer,
      explanation: q.explanation
    }))
  ];

  const sessionUid = crypto.randomBytes(12).toString('hex');
  await dbAsync.run(
    `INSERT INTO company_mock_sessions (session_uid, user_id, company_id, role_name, questions_meta_json, submitted)
     VALUES (?, ?, ?, ?, ?, 0)`,
    [sessionUid, userId, company.id, selectedRole.title, JSON.stringify(metaQuestions)]
  );

  // Strip answer & explanation fields completely before returning to client
  const sanitizedQuestions = metaQuestions.map(({ correctAnswer, explanation, ...pub }) => pub);

  return {
    sessionUid,
    company: {
      id: company.id,
      slug: company.slug,
      name: company.name,
      historicalPatternNote: company.historicalPatternNote,
      disclaimerBanner: INTEGRITY_DISCLAIMER
    },
    roleName: selectedRole.title,
    durationMinutes: pattern.durationMinutes || 15,
    difficultyMix: pattern.difficultyMix || 'Standard',
    totalQuestions: sanitizedQuestions.length,
    questions: sanitizedQuestions,
    suggestedCodingChallenge: suggestedCoding || null
  };
}

/**
 * Grades a submitted Company Mock Test strictly against original question count (unanswered = incorrect),
 * reveals explanations only after submission, stores the attempt, and updates verified skill profiles.
 */
async function submitCompanyMockTest(userId, sessionUid, { answers = {}, timeSpentSec = 0 } = {}) {
  const sess = await dbAsync.get(
    'SELECT * FROM company_mock_sessions WHERE session_uid = ? AND user_id = ?',
    [sessionUid, userId]
  );
  if (!sess) return null;
  if (sess.submitted === 1) {
    return { alreadySubmitted: true };
  }

  const company = await dbAsync.get('SELECT * FROM companies WHERE id = ?', [sess.company_id]);
  const metaQuestions = safeJsonParse(sess.questions_meta_json, []);
  const totalQuestions = metaQuestions.length;
  const answerMap = answers && typeof answers === 'object' ? answers : {};

  let correctAnswers = 0;
  const sectionStats = { Aptitude: { total: 0, correct: 0 }, Technical: { total: 0, correct: 0 } };
  const categoryStats = new Map();
  const detailedReview = [];

  for (const q of metaQuestions) {
    const chosen = typeof answerMap[q.uid] === 'string' ? answerMap[q.uid].trim() : null;
    const isCorrect = Boolean(chosen && chosen === q.correctAnswer);
    if (isCorrect) correctAnswers += 1;

    if (!sectionStats[q.section]) sectionStats[q.section] = { total: 0, correct: 0 };
    sectionStats[q.section].total += 1;
    if (isCorrect) sectionStats[q.section].correct += 1;

    const cStat = categoryStats.get(q.category) || { category: q.category, total: 0, correct: 0 };
    cStat.total += 1;
    if (isCorrect) cStat.correct += 1;
    categoryStats.set(q.category, cStat);

    detailedReview.push({
      uid: q.uid,
      section: q.section,
      category: q.category,
      difficulty: q.difficulty,
      question: q.question,
      options: q.options,
      selectedAnswer: chosen,
      correctAnswer: q.correctAnswer,
      isCorrect,
      explanation: q.explanation
    });
  }

  const scorePercentage = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;
  const breakdown = {
    sections: sectionStats,
    categories: Array.from(categoryStats.values()).map(c => ({
      ...c,
      accuracy: Math.round((c.correct / c.total) * 100)
    }))
  };

  await dbAsync.run('UPDATE company_mock_sessions SET submitted = 1 WHERE id = ? AND user_id = ?', [sess.id, userId]);
  const insertRes = await dbAsync.run(
    `INSERT INTO company_mock_attempts
       (user_id, company_id, role_name, total_questions, correct_answers, score_percentage, breakdown_json, answers_json, time_spent_sec)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      sess.company_id,
      sess.role_name,
      totalQuestions,
      correctAnswers,
      scorePercentage,
      JSON.stringify(breakdown),
      JSON.stringify(answerMap),
      Math.max(0, Math.round(Number(timeSpentSec) || 0))
    ]
  );

  // Sync technical categories practiced into student_skill_profiles
  const techSkillsToSync = breakdown.categories
    .filter(c => metaQuestions.some(q => q.section === 'Technical' && q.category === c.category))
    .map(c => ({
      name: c.category,
      category: 'Technical Core',
      proficiency: c.accuracy,
      confidence: 0.72,
      verified: 1
    }));
  if (techSkillsToSync.length > 0) {
    await upsertStudentSkills(userId, techSkillsToSync, 'technical').catch(() => {});
  }

  return {
    attemptId: insertRes.id,
    companyName: company?.name || 'Company',
    companySlug: company?.slug || '',
    roleName: sess.role_name,
    totalQuestions,
    correctAnswers,
    wrongOrSkipped: totalQuestions - correctAnswers,
    scorePercentage,
    timeSpentSec: Math.max(0, Math.round(Number(timeSpentSec) || 0)),
    breakdown,
    review: detailedReview,
    disclaimerBanner: INTEGRITY_DISCLAIMER
  };
}

/**
 * Summary snapshot consumed by AI Placement Coach to integrate Company Preparation context.
 */
async function getCompanyCoachContext(userId) {
  await ensureCompaniesSeeded();
  const [bookmarks, plans, signals] = await Promise.all([
    dbAsync.all(
      `SELECT c.id, c.slug, c.name
       FROM company_bookmarks cb
       JOIN companies c ON cb.company_id = c.id
       WHERE cb.user_id = ?
       ORDER BY cb.created_at DESC`,
      [userId]
    ),
    dbAsync.all(
      `SELECT p.*, c.slug AS company_slug, c.name AS company_name, c.roles_json,
              c.aptitude_topics_json, c.coding_topics_json, c.technical_topics_json
       FROM company_prep_plans p
       JOIN companies c ON p.company_id = c.id
       WHERE p.user_id = ?
       ORDER BY p.updated_at DESC
       LIMIT 3`,
      [userId]
    ),
    getUserRealSkillSignals(userId)
  ]);

  const activeTargets = plans.map(p => {
    const roles = safeJsonParse(p.roles_json, []);
    const roleObj = roles.find(r => r.title === p.role_name) || roles[0] || { title: p.role_name, requiredSkills: [], preferredSkills: [] };
    const companyStub = {
      id: p.company_id,
      slug: p.company_slug,
      name: p.company_name,
      aptitudeTopics: safeJsonParse(p.aptitude_topics_json, []),
      codingTopics: safeJsonParse(p.coding_topics_json, []),
      technicalTopics: safeJsonParse(p.technical_topics_json, [])
    };
    const match = compareStudentSkillsWithRole(signals, roleObj);
    const tracker = computePreparationTracker(signals, companyStub, p.role_name, p);
    return {
      companySlug: p.company_slug,
      companyName: p.company_name,
      roleName: p.role_name,
      skillMatchPercentage: match.matchPercentage,
      missingSkills: match.missing.map(m => m.skill),
      interviewReadiness: tracker.interviewReadiness,
      completedTopicsCount: tracker.completedTopicsCount,
      totalTopicsCount: tracker.totalTopicsCount
    };
  });

  return {
    bookmarkedCount: bookmarks.length,
    bookmarkedCompanies: bookmarks,
    activeTargets
  };
}

module.exports = {
  INTEGRITY_DISCLAIMER,
  ensureCompaniesSeeded,
  listCompanies,
  listCompaniesWithMeta,
  getCompanyProfile,
  toggleBookmark,
  generateCustomPrepPath,
  togglePrepTask,
  startCompanyMockTest,
  submitCompanyMockTest,
  getCompanyCoachContext
};
