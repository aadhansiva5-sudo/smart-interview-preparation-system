const https = require('https');
const { extractSkillsFromText, fallbackTaxonomyExtractor } = require('./skillExtractor');

// Role baseline requirement profiles (used when no custom Job Description is supplied)
const ROLE_REQUIREMENTS = {
  'Full Stack Developer': {
    required: ['JavaScript', 'React', 'Node.js', 'SQL', 'Git', 'REST API', 'HTML', 'CSS'],
    preferred: ['TypeScript', 'Next.js', 'Docker', 'AWS', 'MongoDB', 'Redis', 'Unit Testing']
  },
  'Frontend Engineer': {
    required: ['JavaScript', 'React', 'HTML', 'CSS', 'TypeScript', 'Git', 'REST API'],
    preferred: ['Next.js', 'State Management', 'Accessibility', 'Unit Testing', 'Tailwind CSS', 'Figma']
  },
  'Backend Engineer': {
    required: ['Node.js', 'Python', 'SQL', 'REST API', 'Git', 'Docker', 'System Design'],
    preferred: ['PostgreSQL', 'MongoDB', 'Redis', 'Microservices', 'AWS', 'Kubernetes', 'CI/CD']
  },
  'Data Scientist': {
    required: ['Python', 'SQL', 'Machine Learning', 'Statistics', 'Data Analysis', 'Pandas'],
    preferred: ['Deep Learning', 'PyTorch', 'TensorFlow', 'NLP', 'AWS', 'Git', 'Scikit-learn']
  },
  'DevOps & Cloud Engineer': {
    required: ['Docker', 'Kubernetes', 'AWS', 'Linux', 'CI/CD', 'Git', 'Python'],
    preferred: ['Terraform', 'Microservices', 'Monitoring', 'Networking', 'Security']
  },
  'Product Manager': {
    required: ['Product Strategy', 'SQL', 'Analytics', 'Agile', 'User Research', 'Communication'],
    preferred: ['A/B Testing', 'Roadmapping', 'System Design', 'Figma', 'KPIs']
  }
};

// Extended canonical skill & JD keyword patterns (used alongside skillExtractor)
const EXTENDED_JD_SKILLS = [
  { name: 'REST API', patterns: ['rest api', 'restful', 'rest apis', 'api design', 'express.js', 'express'] },
  { name: 'GraphQL', patterns: ['graphql'] },
  { name: 'Next.js', patterns: ['next.js', 'nextjs'] },
  { name: 'PostgreSQL', patterns: ['postgresql', 'postgres'] },
  { name: 'MySQL', patterns: ['mysql'] },
  { name: 'Redis', patterns: ['redis'] },
  { name: 'Linux', patterns: ['linux', 'ubuntu', 'bash', 'shell scripting'] },
  { name: 'CI/CD', patterns: ['ci/cd', 'github actions', 'jenkins', 'gitlab ci', 'continuous integration'] },
  { name: 'Microservices', patterns: ['microservice', 'microservices'] },
  { name: 'Unit Testing', patterns: ['unit test', 'jest', 'mocha', 'pytest', 'junit', 'testing'] },
  { name: 'System Design', patterns: ['system design', 'distributed systems', 'scalability', 'load balancing'] },
  { name: 'Machine Learning', patterns: ['machine learning', 'supervised learning', 'unsupervised learning', 'ml'] },
  { name: 'Deep Learning', patterns: ['deep learning', 'neural network', 'cnn', 'rnn', 'transformers'] },
  { name: 'PyTorch', patterns: ['pytorch'] },
  { name: 'TensorFlow', patterns: ['tensorflow', 'keras'] },
  { name: 'Agile', patterns: ['agile', 'scrum', 'kanban'] },
  { name: 'Pandas', patterns: ['pandas', 'numpy'] },
  { name: 'Scikit-learn', patterns: ['scikit-learn', 'sklearn'] },
  { name: 'NLP', patterns: ['nlp', 'natural language processing'] },
  { name: 'Terraform', patterns: ['terraform', 'infrastructure as code'] },
  { name: 'Figma', patterns: ['figma', 'wireframing', 'ui/ux'] },
  { name: 'HTML', patterns: ['html', 'html5'] },
  { name: 'CSS', patterns: ['css', 'css3', 'tailwind', 'sass'] },
  { name: 'Statistics', patterns: ['statistics', 'statistical', 'probability', 'hypothesis testing', 'a/b testing'] },
  { name: 'Data Analysis', patterns: ['data analysis', 'eda', 'tableau', 'power bi', 'data visualization'] },
  { name: 'Product Strategy', patterns: ['product strategy', 'roadmapping', 'roadmap', 'prd'] },
  { name: 'User Research', patterns: ['user research', 'customer discovery', 'usability'] },
  { name: 'Communication', patterns: ['stakeholder management', 'cross-functional', 'communication'] },
  { name: 'C#', patterns: ['c#', '.net', 'asp.net'] },
  { name: 'Go', patterns: ['golang', ' go '] }
];

// Adjacent skill pairs for honest "Partially Matching" classification
const PARTIAL_ADJACENCY = {
  TypeScript: ['JavaScript', 'Node.js', 'React'],
  JavaScript: ['TypeScript', 'Node.js', 'React', 'Next.js'],
  'Next.js': ['React', 'JavaScript', 'TypeScript'],
  React: ['Next.js', 'JavaScript', 'HTML', 'CSS'],
  PostgreSQL: ['SQL', 'MySQL', 'MongoDB'],
  MySQL: ['SQL', 'PostgreSQL'],
  SQL: ['PostgreSQL', 'MySQL', 'MongoDB'],
  MongoDB: ['SQL', 'PostgreSQL', 'Redis'],
  Kubernetes: ['Docker', 'AWS', 'DevOps', 'CI/CD'],
  Docker: ['Kubernetes', 'Linux', 'CI/CD'],
  AWS: ['Docker', 'Kubernetes', 'GCP', 'Azure', 'Linux'],
  GCP: ['AWS', 'Azure', 'Docker'],
  Azure: ['AWS', 'GCP', 'Docker'],
  'REST API': ['Node.js', 'Python', 'Java', 'GraphQL'],
  GraphQL: ['REST API', 'Node.js', 'React'],
  Microservices: ['Docker', 'Kubernetes', 'REST API', 'Node.js', 'System Design'],
  'System Design': ['Microservices', 'Redis'],
  PyTorch: ['TensorFlow', 'Deep Learning', 'Machine Learning', 'Python'],
  TensorFlow: ['PyTorch', 'Deep Learning', 'Machine Learning', 'Python'],
  'Deep Learning': ['Machine Learning', 'PyTorch', 'TensorFlow', 'Python'],
  'Machine Learning': ['Deep Learning', 'Python', 'Data Analysis', 'Pandas', 'Scikit-learn'],
  'Scikit-learn': ['Machine Learning', 'Python', 'Pandas'],
  Pandas: ['Python', 'Data Analysis', 'SQL'],
  NLP: ['Machine Learning', 'Deep Learning', 'Python'],
  'CI/CD': ['Git', 'Docker', 'Linux'],
  Terraform: ['AWS', 'Docker', 'Kubernetes', 'CI/CD'],
  'Unit Testing': ['JavaScript', 'Python', 'Java', 'TypeScript']
};

const ACTION_VERBS = [
  'built', 'developed', 'designed', 'architected', 'implemented', 'optimized',
  'engineered', 'created', 'deployed', 'reduced', 'improved', 'automated',
  'launched', 'led', 'managed', 'integrated', 'scaled', 'delivered', 'refactored'
];

function uniqStrings(arr) {
  const seen = new Set();
  const out = [];
  for (const item of arr || []) {
    const clean = String(item || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

function detectAllSkillsInText(text) {
  const lower = ` ${String(text || '').toLowerCase()} `;
  const base = fallbackTaxonomyExtractor(text).map(s => (typeof s === 'string' ? s : (s.name || s.skill_name)));
  const ext = [];
  for (const item of EXTENDED_JD_SKILLS) {
    if (item.patterns.some(p => {
      if (p.startsWith(' ') || p.endsWith(' ')) return lower.includes(p);
      const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
      return re.test(lower);
    })) {
      ext.push(item.name);
    }
  }
  return uniqStrings([...base, ...ext]);
}

/**
 * Splits resume text into logical named sections and extracts structured entities.
 */
function parseStructuredResume(rawText, detectedSkills = []) {
  const text = String(rawText || '');
  const lines = text
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  // 1. Contact info extraction
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = text.match(/(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)\d{3}[-.\s]?\d{4}/);
  const urlMatches = text.match(/(?:https?:\/\/[^\s,|]+|(?:linkedin\.com\/in|github\.com)\/[a-zA-Z0-9_-]+)/gi) || [];

  // Candidate name heuristic: first clean line before email/section header, max 5 words, letters/spaces/dots only
  let candidateName = '';
  const headingStopRe = /^(resume|curriculum vitae|summary|objective|education|experience|skills|projects|certifications|contact)/i;
  for (const line of lines.slice(0, 6)) {
    if (emailMatch && line.includes(emailMatch[0])) continue;
    if (phoneMatch && line.includes(phoneMatch[0])) continue;
    if (/https?:|linkedin\.com|github\.com/i.test(line)) continue;
    if (headingStopRe.test(line)) continue;
    const words = line.split(/\s+/);
    if (words.length >= 1 && words.length <= 5 && /^[A-Za-z.\-\s']+$/.test(line) && line.length >= 3 && line.length <= 50) {
      candidateName = line;
      break;
    }
  }

  const contact = {
    name: candidateName || null,
    email: emailMatch ? emailMatch[0] : null,
    phone: phoneMatch ? phoneMatch[0].trim() : null,
    links: uniqStrings(urlMatches).slice(0, 5)
  };

  // 2. Section segmentation
  const sections = {
    summary: [],
    education: [],
    skills: [],
    projects: [],
    internships: [],
    workExperience: [],
    certifications: [],
    other: []
  };

  const sectionMatchers = [
    { key: 'internships', re: /^(?:internships?|internship experience)\b[:\-]?$/i },
    { key: 'workExperience', re: /^(?:work\s*experience|professional\s*experience|experience|employment(?:\s*history)?)\b[:\-]?$/i },
    { key: 'projects', re: /^(?:key\s*projects|academic\s*projects|personal\s*projects|projects?)\b[:\-]?$/i },
    { key: 'education', re: /^(?:education|academic(?:\s*background|\s*qualifications)?)\b[:\-]?$/i },
    { key: 'certifications', re: /^(?:certifications?|licenses?\s*(?:&|and)?\s*certifications?|courses?|achievements?)\b[:\-]?$/i },
    { key: 'skills', re: /^(?:technical\s*skills|skills|core\s*competencies|technologies)\b[:\-]?$/i },
    { key: 'summary', re: /^(?:summary|professional\s*summary|profile|objective|about\s*me)\b[:\-]?$/i }
  ];

  let activeSection = 'other';
  for (const line of lines) {
    // Handle inline heading e.g. "Education: B.Tech CS" or standalone heading
    let matchedHeading = false;
    for (const m of sectionMatchers) {
      if (m.re.test(line)) {
        activeSection = m.key;
        matchedHeading = true;
        break;
      }
      const inlineMatch = line.match(new RegExp(`^(${m.re.source.replace(/^\^|\$$/g, '')})[:\\-]\\s+(.+)$`, 'i'));
      if (inlineMatch) {
        activeSection = m.key;
        sections[activeSection].push(inlineMatch[2].trim());
        matchedHeading = true;
        break;
      }
    }
    if (!matchedHeading) {
      sections[activeSection].push(line);
    }
  }

  // Fallback pattern scans when single-line documents (like minimal docx/pdf) lack line breaks
  const education = [...sections.education];
  if (education.length === 0) {
    const eduMatches = text.match(/(?:B\.?Tech|M\.?Tech|B\.?E\.?|B\.?Sc|M\.?Sc|Bachelor(?:'s)?|Master(?:'s)?|MBA|Ph\.?D|University|Institute of Technology)[^.\n]{0,80}/gi);
    if (eduMatches) education.push(...uniqStrings(eduMatches).slice(0, 4));
  }

  const certifications = [...sections.certifications];
  if (certifications.length === 0) {
    const certMatches = text.match(/(?:AWS Certified|Google Certified|Microsoft Certified|Coursera|Udemy|NPTEL|Oracle Certified|Certified [A-Z][a-zA-Z\s]{2,30})[^.\n]{0,50}/g);
    if (certMatches) certifications.push(...uniqStrings(certMatches).slice(0, 5));
  }

  // Extract internships if mentioned inside Work Experience lines
  const internships = [...sections.internships];
  const workExperience = [];
  for (const line of sections.workExperience) {
    if (/\bintern(?:ship)?\b/i.test(line) && internships.length < 6) {
      internships.push(line);
    } else {
      workExperience.push(line);
    }
  }

  // Extract bullet points across Projects, Experience, Internships, or full document
  const bulletLines = lines
    .filter(l => /^[-•*▪◦]\s+/.test(l) || /^\d+\.\s+/.test(l))
    .map(l => l.replace(/^[-•*▪◦\d.]+\s+/, '').trim())
    .filter(l => l.length >= 12);

  // Also capture project-like sentences if no explicit bullet characters exist
  const candidateBullets = uniqStrings([
    ...bulletLines,
    ...sections.projects.filter(l => l.length >= 20),
    ...workExperience.filter(l => l.length >= 20),
    ...internships.filter(l => l.length >= 20)
  ]).slice(0, 10);

  return {
    contact,
    education: uniqStrings(education).slice(0, 6),
    technicalSkills: uniqStrings(detectedSkills),
    projects: uniqStrings(sections.projects).slice(0, 8),
    internships: uniqStrings(internships).slice(0, 6),
    certifications: uniqStrings(certifications).slice(0, 6),
    workExperience: uniqStrings(workExperience).slice(0, 8),
    bulletPoints: candidateBullets,
    wordCount: text.split(/\s+/).filter(Boolean).length,
    detectedSections: Object.entries(sections)
      .filter(([k, v]) => k !== 'other' && v.length > 0)
      .map(([k]) => k)
  };
}

/**
 * Extracts target required & preferred skills from a custom JD (or targetRole baseline).
 * Never fabricates job vacancies.
 */
function extractTargetRequirements(jobDescriptionText, targetRole) {
  const jdClean = String(jobDescriptionText || '').trim();
  if (jdClean.length >= 20) {
    const jdSkills = detectAllSkillsInText(jdClean);
    // Split JD into segments by newlines or explicit section labels ("Preferred:", "Bonus:", etc.)
    const chunks = jdClean
      .split(/\r?\n|(?=\b(?:preferred|nice to have|bonus|good to have|required|must have|requirements|qualifications)\b\s*:)/i)
      .map(s => s.trim())
      .filter(Boolean);

    let mode = 'required';
    const reqLines = [];
    const prefLines = [];
    for (const chunk of chunks) {
      if (/^(?:preferred|nice to have|bonus|good to have)\b/i.test(chunk)) {
        mode = 'preferred';
      } else if (/^(?:required|must have|requirements|qualifications|responsibilities|skills)\b/i.test(chunk)) {
        mode = 'required';
      } else if (/\b(?:preferred|nice to have|bonus)\s*:/i.test(chunk) && !/\b(?:required|must have)\s*:/i.test(chunk)) {
        mode = 'preferred';
      }
      if (mode === 'preferred') prefLines.push(chunk);
      else reqLines.push(chunk);
    }

    const reqFromSection = detectAllSkillsInText(reqLines.join(' '));
    const prefFromSection = detectAllSkillsInText(prefLines.join(' ')).filter(s => !reqFromSection.includes(s));

    const finalRequired = reqFromSection.length > 0 ? reqFromSection : jdSkills;
    const finalPreferred = finalRequired === jdSkills ? [] : prefFromSection;
    return {
      sourceType: 'job_description',
      required: uniqStrings(finalRequired),
      preferred: uniqStrings(finalPreferred),
      rawWordCount: jdClean.split(/\s+/).filter(Boolean).length,
      summary: jdClean.slice(0, 400)
    };
  }

  const profile = ROLE_REQUIREMENTS[targetRole] || ROLE_REQUIREMENTS['Full Stack Developer'];
  return {
    sourceType: 'target_role',
    required: [...profile.required],
    preferred: [...profile.preferred],
    rawWordCount: 0,
    summary: `Standard industry expectations for ${targetRole}`
  };
}

/**
 * Evaluates Matching, Partially Matching, Missing, and Recommended Skills + transparent score explanation.
 */
function evaluateSkillGap(resumeText, resumeSkills, targetReqs, targetRole) {
  const resumeSet = new Set(resumeSkills.map(s => s.toLowerCase()));
  const resumeLower = String(resumeText || '').toLowerCase();

  const hasDirectSkill = (skill) => {
    if (resumeSet.has(skill.toLowerCase())) return true;
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(resumeLower);
  };

  const findPartialAdjacent = (skill) => {
    const candidates = PARTIAL_ADJACENCY[skill] || [];
    for (const adj of candidates) {
      if (hasDirectSkill(adj)) {
        return adj;
      }
    }
    return null;
  };

  const allTargets = uniqStrings([...(targetReqs.required || []), ...(targetReqs.preferred || [])]);
  const reqSet = new Set((targetReqs.required || []).map(s => s.toLowerCase()));

  const matchingSkills = [];
  const partialSkills = [];
  const missingSkills = [];
  const recommendedToLearn = [];

  for (const targetSkill of allTargets) {
    const isRequired = reqSet.has(targetSkill.toLowerCase());
    if (hasDirectSkill(targetSkill)) {
      matchingSkills.push(targetSkill);
    } else {
      const adj = findPartialAdjacent(targetSkill);
      if (adj) {
        partialSkills.push({
          skill: targetSkill,
          relatedFound: adj,
          reason: `Related skill "${adj}" found on resume; bridge into ${targetSkill} syntax and patterns.`
        });
        recommendedToLearn.push({
          skill: targetSkill,
          priority: isRequired ? 'High' : 'Medium',
          reason: `Partial overlap via ${adj} — upskilling to ${targetSkill} directly improves fit.`
        });
      } else {
        missingSkills.push(targetSkill);
        recommendedToLearn.push({
          skill: targetSkill,
          priority: isRequired ? 'High' : 'Medium',
          reason: isRequired
            ? `Core ${targetReqs.sourceType === 'job_description' ? 'JD requirement' : targetRole + ' skill'} not detected on resume.`
            : `Preferred bonus skill for ${targetRole} competitiveness.`
        });
      }
    }
  }

  // Weight required skills twice as heavily as preferred skills in matchPercentage
  let totalWeight = 0;
  let earnedWeight = 0;
  for (const targetSkill of allTargets) {
    const w = reqSet.has(targetSkill.toLowerCase()) ? 2 : 1;
    totalWeight += w;
    if (matchingSkills.includes(targetSkill)) {
      earnedWeight += w;
    } else if (partialSkills.some(p => p.skill === targetSkill)) {
      earnedWeight += w * 0.5;
    }
  }

  const matchPercentage = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;

  const matchExplanation = targetReqs.sourceType === 'job_description'
    ? `Matched ${matchingSkills.length} required/preferred JD skills directly and ${partialSkills.length} partially out of ${allTargets.length} extracted JD skills (${missingSkills.length} missing).`
    : `Matched ${matchingSkills.length} of ${allTargets.length} ${targetRole} skills directly and ${partialSkills.length} partially (${missingSkills.length} missing).`;

  // Sort High priority recommendations first
  recommendedToLearn.sort((a, b) => (a.priority === b.priority ? 0 : a.priority === 'High' ? -1 : 1));

  return {
    matchingSkills,
    partialSkills,
    missingSkills,
    recommendedToLearn: recommendedToLearn.slice(0, 8),
    matchPercentage,
    matchExplanation
  };
}

/**
 * Transparent 5-pillar ATS Criteria Rubric summing honestly to 0..100.
 */
function computeAtsAnalysis(rawText, structured, gapAnalysis) {
  const text = String(rawText || '');
  const wordCount = structured.wordCount || 0;
  const missingInformation = [];

  // Pillar 1: Resume Structure (0 - 20)
  let structureScore = 0;
  const secCount = structured.detectedSections.length;
  if (secCount >= 4) structureScore += 14;
  else if (secCount >= 2) structureScore += 9;
  else if (secCount >= 1) structureScore += 5;
  else missingInformation.push('Clear standard section headings (Education, Skills, Projects, Experience)');

  if (wordCount >= 180 && wordCount <= 1100) structureScore += 6;
  else if (wordCount >= 80 && wordCount < 180) structureScore += 3;
  else if (wordCount < 80) missingInformation.push('Resume body is too brief (< 180 words) for complete ATS indexing');

  // Pillar 2: Section Completeness (0 - 25)
  let sectionCompletenessScore = 0;
  if (structured.contact.email) sectionCompletenessScore += 5;
  else missingInformation.push('Email address in contact header');

  if (structured.contact.phone) sectionCompletenessScore += 3;
  else missingInformation.push('Phone number in contact header');

  if (structured.contact.links.length > 0) sectionCompletenessScore += 3;
  else missingInformation.push('GitHub, LinkedIn, or Portfolio link');

  if (structured.education.length > 0) sectionCompletenessScore += 5;
  else missingInformation.push('Education section with degree and institution');

  if (structured.projects.length > 0 || structured.workExperience.length > 0 || structured.internships.length > 0) {
    sectionCompletenessScore += 6;
  } else {
    missingInformation.push('Projects, Internships, or Work Experience section');
  }

  if (structured.certifications.length > 0 || (structured.projects.length > 0 && (structured.workExperience.length > 0 || structured.internships.length > 0))) {
    sectionCompletenessScore += 3;
  }

  // Pillar 3: Skill Relevance (0 - 25)
  const skillRelevanceScore = Math.round((gapAnalysis.matchPercentage / 100) * 25);

  // Pillar 4: Formatting Readability (0 - 15)
  let readabilityScore = 0;
  const hasNumbers = /\d+%|\b\d+x\b|\b\d{2,}\+|\$\d+/i.test(text);
  if (structured.bulletPoints.length >= 3) readabilityScore += 8;
  else if (structured.bulletPoints.length >= 1) readabilityScore += 4;
  else missingInformation.push('Concise bullet points describing achievements');

  if (hasNumbers) readabilityScore += 7;
  else missingInformation.push('Quantifiable impact metrics (e.g., "reduced latency by 35%", "1,000+ users")');

  // Pillar 5: Keyword & Action Verb Coverage (0 - 15)
  const lower = text.toLowerCase();
  const verbHits = ACTION_VERBS.filter(v => new RegExp(`\\b${v}\\b`, 'i').test(lower));
  let keywordCoverageScore = Math.min(8, verbHits.length * 2);
  keywordCoverageScore += Math.min(7, structured.technicalSkills.length);

  if (verbHits.length < 2) {
    missingInformation.push('Strong engineering action verbs (Built, Designed, Optimized, Implemented)');
  }

  const totalScore = Math.max(
    0,
    Math.min(100, structureScore + sectionCompletenessScore + skillRelevanceScore + readabilityScore + keywordCoverageScore)
  );

  return {
    totalScore,
    criteria: [
      { key: 'structure', label: 'Resume Structure', score: structureScore, max: 20, status: structureScore >= 14 ? 'Strong' : structureScore >= 8 ? 'Fair' : 'Needs Work' },
      { key: 'completeness', label: 'Section Completeness', score: sectionCompletenessScore, max: 25, status: sectionCompletenessScore >= 18 ? 'Strong' : sectionCompletenessScore >= 10 ? 'Fair' : 'Needs Work' },
      { key: 'relevance', label: 'Skill Relevance', score: skillRelevanceScore, max: 25, status: skillRelevanceScore >= 17 ? 'Strong' : skillRelevanceScore >= 10 ? 'Fair' : 'Needs Work' },
      { key: 'readability', label: 'Formatting Readability', score: readabilityScore, max: 15, status: readabilityScore >= 10 ? 'Strong' : readabilityScore >= 5 ? 'Fair' : 'Needs Work' },
      { key: 'keywords', label: 'Keyword Coverage', score: keywordCoverageScore, max: 15, status: keywordCoverageScore >= 10 ? 'Strong' : keywordCoverageScore >= 5 ? 'Fair' : 'Needs Work' }
    ],
    actionVerbsFound: verbHits.slice(0, 8),
    hasQuantifiedMetrics: hasNumbers,
    missingInformation
  };
}

function buildDeterministicImprovements(structured, gapAnalysis, atsAnalysis, targetRole, targetReqs) {
  const strengths = [];
  if (structured.technicalSkills.length > 0) {
    strengths.push(`Verified ${structured.technicalSkills.length} relevant technical competencies (${structured.technicalSkills.slice(0, 5).join(', ')}).`);
  }
  if (gapAnalysis.matchingSkills.length > 0) {
    strengths.push(`Direct alignment on ${gapAnalysis.matchingSkills.length} target requirement(s): ${gapAnalysis.matchingSkills.slice(0, 5).join(', ')}.`);
  }
  if (atsAnalysis.hasQuantifiedMetrics) {
    strengths.push('Includes quantifiable numbers/metrics to substantiate impact.');
  }
  if (structured.education.length > 0) {
    strengths.push('Education background clearly detected for ATS screening.');
  }
  if (strengths.length === 0) {
    strengths.push('Document successfully parsed into plain text for ATS analysis.');
  }

  const weaknesses = atsAnalysis.missingInformation.slice(0, 4).map(m => `Missing or weak: ${m}.`);
  if (gapAnalysis.missingSkills.length > 0) {
    weaknesses.push(`Missing ${gapAnalysis.missingSkills.length} key target skill(s): ${gapAnalysis.missingSkills.slice(0, 5).join(', ')}.`);
  }
  if (weaknesses.length === 0) {
    weaknesses.push('Minor keyword tailoring can still improve ranking for senior screening filters.');
  }

  // Deterministic bullet point rewrite suggestions
  const weakBullets = structured.bulletPoints
    .filter(b => b.length >= 15 && (!/\d/.test(b) || /^(worked on|helped with|responsible for|did|made|created)/i.test(b)))
    .slice(0, 3);
  const sampleBullets = weakBullets.length > 0 ? weakBullets : structured.bulletPoints.slice(0, 2);

  const bulletRewrites = sampleBullets.map(orig => {
    const cleaned = orig.replace(/^(worked on|helped with|responsible for|made)\s+/i, '');
    const focusSkill = gapAnalysis.matchingSkills[0] || structured.technicalSkills[0] || targetRole;
    return {
      original: orig,
      improved: `Engineered and delivered ${cleaned.charAt(0).toLowerCase() + cleaned.slice(1)} using ${focusSkill}, improving reliability and reducing manual latency by ~25% (replace with your measured metric).`,
      reason: 'Starts with a high-impact action verb, anchors a technical stack keyword, and adds measurable impact.'
    };
  });
  if (bulletRewrites.length === 0) {
    bulletRewrites.push({
      original: 'Worked on web application project for college.',
      improved: `Architected a full-stack ${targetRole} project with ${gapAnalysis.matchingSkills[0] || 'REST APIs'} and automated tests, handling 500+ requests/min with <120ms response time.`,
      reason: 'Replaces vague phrasing with concrete architecture, scale, and performance outcome.'
    });
  }

  // Stronger project description suggestions
  const projectSuggestions = [];
  if (structured.projects.length > 0) {
    structured.projects.slice(0, 2).forEach(proj => {
      projectSuggestions.push({
        project: proj.slice(0, 90),
        suggestion: `Clarify problem -> architecture -> measurable outcome. Explicitly mention stack choices and add a live demo or GitHub repository link${gapAnalysis.missingSkills[0] ? `, and highlight ${gapAnalysis.missingSkills[0]} integration if applicable` : ''}.`
      });
    });
  } else {
    projectSuggestions.push({
      project: 'Add Dedicated Technical Projects Section',
      suggestion: `Include 2-3 engineering projects tailored to ${targetRole} demonstrating ${gapAnalysis.missingSkills.slice(0, 3).join(', ') || 'end-to-end architecture, testing, and deployment'}.`
    });
  }

  const recommendedKeywords = uniqStrings([
    ...gapAnalysis.missingSkills,
    ...gapAnalysis.partialSkills.map(p => p.skill),
    ...(targetReqs.preferred || [])
  ]).slice(0, 10);

  const suggestions = [
    ...atsAnalysis.missingInformation.slice(0, 3).map(item => `Add/Fix ${item} to improve your ATS completeness score.`),
    ...(gapAnalysis.missingSkills.length > 0
      ? [`Incorporate genuine experience or projects showcasing: ${gapAnalysis.missingSkills.slice(0, 4).join(', ')}.`]
      : []),
    ...(gapAnalysis.partialSkills.length > 0
      ? [`Bridge partial matches (${gapAnalysis.partialSkills.slice(0, 2).map(p => `${p.relatedFound} -> ${p.skill}`).join('; ')}) with hands-on practice.`]
      : []),
    `Tailor summary and top 3 project bullets specifically for ${targetReqs.sourceType === 'job_description' ? 'the provided Job Description' : targetRole}.`
  ];

  const improvementChecklist = [
    ...atsAnalysis.missingInformation.slice(0, 3).map((m, idx) => ({
      id: `ats-${idx}`,
      category: 'ATS Structure',
      priority: 'High',
      task: `Resolve missing item: ${m}`,
      done: false
    })),
    ...gapAnalysis.missingSkills.slice(0, 3).map((s, idx) => ({
      id: `skill-${idx}`,
      category: 'Skill Gap',
      priority: 'High',
      task: `Build or highlight hands-on project proof for "${s}"`,
      done: false
    })),
    {
      id: 'bullet-impact',
      category: 'Bullet Impact',
      priority: 'Medium',
      task: 'Quantify at least 3 project/experience bullets with %, latency, scale, or user counts',
      done: Boolean(atsAnalysis.hasQuantifiedMetrics)
    }
  ];

  return {
    strengths,
    weaknesses,
    bulletRewrites,
    projectSuggestions,
    recommendedKeywords,
    suggestions,
    improvementChecklist
  };
}

/**
 * Calls Gemini to enrich structured parsing & generate tailored bullet rewrites / project advice.
 * Strictly validates JSON output and cleanly marks aiSource ('gemini' | 'fallback').
 */
async function callGeminiResumeEnhancement({ rawText, structured, gapAnalysis, atsAnalysis, targetRole, jobDescriptionText }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return null;
  }

  const prompt = `
You are an expert Technical Recruiter and ATS Resume Coach.
Analyze the following candidate resume and comparison requirements. Return ONLY valid JSON matching the exact schema below.

Target Role: ${targetRole}
Job Description Provided: ${jobDescriptionText ? 'Yes' : 'No (use target role expectations)'}
${jobDescriptionText ? `Job Description Excerpt:\n"""\n${jobDescriptionText.slice(0, 2200)}\n"""\n` : ''}

Pre-detected Skills: ${JSON.stringify(structured.technicalSkills)}
Matching Skills: ${JSON.stringify(gapAnalysis.matchingSkills)}
Missing Skills: ${JSON.stringify(gapAnalysis.missingSkills)}
Partial Skills: ${JSON.stringify(gapAnalysis.partialSkills.map(p => p.skill))}
Deterministic ATS Score: ${atsAnalysis.totalScore}/100

Resume Text Excerpt:
"""
${rawText.slice(0, 6500)}
"""

Return ONLY valid JSON with these exact keys (all arrays must contain plain concise strings or requested objects; do NOT invent fake companies or fake experience the candidate doesn't have):
{
  "structuredOverrides": {
    "name": "string or null",
    "education": ["concise degree / school entries found in resume"],
    "projects": ["concise project titles + 1-line summary found in resume"],
    "internships": ["concise internship entries found in resume"],
    "certifications": ["certifications found in resume"],
    "workExperience": ["work experience roles found in resume"]
  },
  "strengths": ["3-4 grounded strengths based on actual resume"],
  "weaknesses": ["3-4 grounded gaps or ATS weaknesses"],
  "bulletRewrites": [
    {
      "original": "actual or close bullet from resume",
      "improved": "stronger ATS-optimized rewrite with action verb and measurable impact placeholder",
      "reason": "why this rewrite is stronger"
    }
  ],
  "projectSuggestions": [
    {
      "project": "project name or improvement area",
      "suggestion": "specific way to make project description stronger for target role/JD"
    }
  ],
  "recommendedKeywords": ["up to 8 high-value keywords to include if accurate"],
  "suggestions": ["3-5 concrete prioritized improvements"]
}
`.trim();

  const geminiModel = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const payload = JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
  });

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${apiKey.trim()}`;

  const rawResp = await new Promise((resolve, reject) => {
    const req = https.request(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      },
      timeout: 12000
    }, (res) => {
      let body = '';
      res.on('data', c => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Gemini timeout')); });
    req.write(payload);
    req.end();
  });

  if (rawResp.status !== 200) {
    throw new Error(`Gemini status ${rawResp.status}`);
  }

  const outer = JSON.parse(rawResp.body);
  const textPart = outer?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = textPart.replace(/```json/gi, '').replace(/```/g, '').trim();
  const parsed = JSON.parse(cleaned);
  return parsed && typeof parsed === 'object' ? parsed : null;
}

/**
 * Full pipeline: parses resume structure, matches JD/role, computes transparent ATS score,
 * and enhances with Gemini when configured & available (otherwise labels 'fallback').
 */
async function analyzeResumeFull({ rawText, targetRole = 'Full Stack Developer', jobDescriptionText = '', preExtractedSkills = null }) {
  const skillsFromExtractor = Array.isArray(preExtractedSkills)
    ? preExtractedSkills
    : await extractSkillsFromText(rawText, { useAI: Boolean(process.env.GEMINI_API_KEY) });

  const combinedSkills = uniqStrings([
    ...(skillsFromExtractor || []).map(s => (typeof s === 'string' ? s : (s.name || s.skill_name))),
    ...detectAllSkillsInText(rawText)
  ]);

  const structured = parseStructuredResume(rawText, combinedSkills);
  const targetReqs = extractTargetRequirements(jobDescriptionText, targetRole);
  const gapAnalysis = evaluateSkillGap(rawText, structured.technicalSkills, targetReqs, targetRole);
  const atsAnalysis = computeAtsAnalysis(rawText, structured, gapAnalysis);

  const fallbackImprovements = buildDeterministicImprovements(
    structured,
    gapAnalysis,
    atsAnalysis,
    targetRole,
    targetReqs
  );

  let analysisSource = 'fallback';
  let finalImprovements = { ...fallbackImprovements };
  let finalStructured = { ...structured };

  try {
    const ai = await callGeminiResumeEnhancement({
      rawText,
      structured,
      gapAnalysis,
      atsAnalysis,
      targetRole,
      jobDescriptionText
    });

    if (ai) {
      analysisSource = 'gemini';
      const ov = ai.structuredOverrides || {};
      if (ov.name && typeof ov.name === 'string' && !finalStructured.contact.name) {
        finalStructured.contact.name = ov.name.trim();
      }
      if (Array.isArray(ov.education) && ov.education.length > 0 && finalStructured.education.length === 0) {
        finalStructured.education = uniqStrings(ov.education).slice(0, 6);
      }
      if (Array.isArray(ov.projects) && ov.projects.length > 0 && finalStructured.projects.length === 0) {
        finalStructured.projects = uniqStrings(ov.projects).slice(0, 8);
      }
      if (Array.isArray(ov.internships) && ov.internships.length > 0 && finalStructured.internships.length === 0) {
        finalStructured.internships = uniqStrings(ov.internships).slice(0, 6);
      }
      if (Array.isArray(ov.certifications) && ov.certifications.length > 0 && finalStructured.certifications.length === 0) {
        finalStructured.certifications = uniqStrings(ov.certifications).slice(0, 6);
      }
      if (Array.isArray(ov.workExperience) && ov.workExperience.length > 0 && finalStructured.workExperience.length === 0) {
        finalStructured.workExperience = uniqStrings(ov.workExperience).slice(0, 8);
      }

      if (Array.isArray(ai.strengths) && ai.strengths.length > 0) {
        finalImprovements.strengths = ai.strengths.map(String).slice(0, 5);
      }
      if (Array.isArray(ai.weaknesses) && ai.weaknesses.length > 0) {
        finalImprovements.weaknesses = ai.weaknesses.map(String).slice(0, 5);
      }
      if (Array.isArray(ai.bulletRewrites) && ai.bulletRewrites.length > 0) {
        finalImprovements.bulletRewrites = ai.bulletRewrites
          .filter(b => b && b.improved)
          .slice(0, 4)
          .map(b => ({
            original: String(b.original || ''),
            improved: String(b.improved),
            reason: String(b.reason || 'Stronger action verb & measurable impact.')
          }));
      }
      if (Array.isArray(ai.projectSuggestions) && ai.projectSuggestions.length > 0) {
        finalImprovements.projectSuggestions = ai.projectSuggestions
          .filter(p => p && p.suggestion)
          .slice(0, 3)
          .map(p => ({ project: String(p.project || 'Project Enhancement'), suggestion: String(p.suggestion) }));
      }
      if (Array.isArray(ai.recommendedKeywords) && ai.recommendedKeywords.length > 0) {
        finalImprovements.recommendedKeywords = uniqStrings([...ai.recommendedKeywords, ...gapAnalysis.missingSkills]).slice(0, 12);
      }
      if (Array.isArray(ai.suggestions) && ai.suggestions.length > 0) {
        finalImprovements.suggestions = ai.suggestions.map(String).slice(0, 6);
      }
    }
  } catch (err) {
    console.warn('Gemini resume enhancement unavailable, using deterministic fallback:', err.message);
  }

  return {
    score: atsAnalysis.totalScore,
    matchPercentage: gapAnalysis.matchPercentage,
    analysisSource,
    structuredSkillsForProfile: skillsFromExtractor,
    analysis: {
      analysisSource,
      targetRole,
      hasJobDescription: Boolean(String(jobDescriptionText || '').trim().length >= 20),
      jobDescriptionSummary: targetReqs.summary,
      structuredResume: finalStructured,
      atsAnalysis,
      detectedSkills: gapAnalysis.matchingSkills.length > 0 || finalStructured.technicalSkills.length > 0
        ? uniqStrings([...finalStructured.technicalSkills])
        : [],
      matchingSkills: gapAnalysis.matchingSkills,
      partialSkills: gapAnalysis.partialSkills,
      missingSkills: gapAnalysis.missingSkills,
      recommendedToLearn: gapAnalysis.recommendedToLearn,
      matchExplanation: gapAnalysis.matchExplanation,
      strengths: finalImprovements.strengths,
      weaknesses: finalImprovements.weaknesses,
      keywords: finalImprovements.recommendedKeywords,
      bulletRewrites: finalImprovements.bulletRewrites,
      projectSuggestions: finalImprovements.projectSuggestions,
      suggestions: finalImprovements.suggestions,
      improvementChecklist: finalImprovements.improvementChecklist
    }
  };
}

/**
 * Re-matches a stored resume record (or raw text) against a newly supplied Job Description
 * without overwriting the original uploaded resume file.
 */
async function rematchWithJobDescription({ rawText, targetRole, jobDescriptionText }) {
  return analyzeResumeFull({ rawText, targetRole, jobDescriptionText });
}

module.exports = {
  analyzeResumeFull,
  rematchWithJobDescription,
  parseStructuredResume,
  extractTargetRequirements,
  evaluateSkillGap,
  computeAtsAnalysis,
  detectAllSkillsInText,
  ROLE_REQUIREMENTS
};
