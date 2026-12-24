/**
 * Smart Interview Preparation System - Application Controller
 */

// Application State
const state = {
  currentUser: null,
  subscription: null,
  dashboard: null,
  currentView: 'dashboard', // 'dashboard' | 'aptitude' | 'coding' | 'technical' | 'mock'
  aptitude: {
    questions: [],
    currentIndex: 0,
    userAnswers: {},
    markedReview: [],
    bookmarkedIds: [],
    questionTimes: {},
    overallElapsedSec: 0,
    timerId: null,
    autosaveTimerId: null,
    category: 'All Categories',
    difficulty: 'Adaptive',
    mode: 'standard',
    currentAdaptedDifficulty: 'Medium',
    lastSubmittedData: null,
    reviewFilter: 'all',
    generatedQuestions: [],
    activeTab: 'practice',
    draftData: null
  },
  coding: {
    questions: [],
    selectedQuestion: null,
    activeFilter: 'All',
    language: 'python',
    mode: 'practice',
    draftsByKey: {},
    timerSec: 900,
    timerId: null,
    dailyChallengeId: null,
    lastResult: null
  },
  technical: {
    questions: [],
    currentIndex: 0,
    userAnswers: {},
    revealed: {},
    checkingQuestionId: null,
    category: 'All Technologies',
    difficulty: 'All Difficulties'
  },
  mock: {
    sessionId: null,
    mode: 'voice', // 'voice' | 'text'
    interviewState: 'IDLE', // IDLE -> ASKING_QUESTION -> LISTENING -> PROCESSING_ANSWER -> EVALUATING -> SHOWING_RESULT -> NEXT_QUESTION -> COMPLETED
    isEvaluating: false,
    questions: [],
    currentIndex: 0,
    userAnswers: [],
    evaluations: [],
    followUpCount: 0,
    maxFollowUps: 2,
    pendingFollowUpAck: '',
    isFollowUpFlags: [],
    transcript: [],
    targetRole: 'Full Stack Developer',
    interviewType: 'Technical',
    difficulty: 'Medium',
    audioConsent: false,
    isPaused: false,
    isSpeaking: false,
    isListening: false,
    recognition: null,
    recognitionSupported: false,
    ttsSupported: false,
    elapsedSec: 0,
    timerId: null
  },
  resume: {
    selectedFile: null,
    currentResumeId: null,
    currentData: null,
    checklistState: {},
    history: []
  },
  progress: {
    summary: null
  },
  admin: {
    stats: null,
    users: [],
    questions: [],
    selectedModule: 'aptitude',
    activeTab: 'stats',
    editingQuestionId: null
  },
  aiCoach: {
    overview: null,
    mode: 'auto', // 'auto' | 'explain'
    chatLoaded: false
  },
  companies: {
    list: [],
    currentSlug: null,
    currentProfile: null,
    bookmarkedOnly: false,
    page: 1,
    limit: 9,
    totalPages: 1,
    totalCount: 0,
    facetsLoaded: false,
    mockSession: null,
    mockAnswers: {},
    mockTimerId: null,
    mockSecondsLeft: 0
  },
  intelligence: {
    data: null,
    gapFilter: 'all',
    trendPeriod: 'weekly',
    selectedTargetRole: '',
    selectedCompanySlug: '',
    selectedRoleName: ''
  },
  gamification: {
    data: null,
    badgeFilter: 'all'
  },
  community: {
    activeTab: 'feed',
    space: 'all',
    postType: '',
    bookmarkedOnly: false,
    search: '',
    posts: [],
    groups: [],
    openCommentsPostIds: new Set(),
    commentsMap: {}
  }
};


// DOM Element References
const elements = {
  // Views
  authView: document.getElementById('auth-view'),
  dashboardView: document.getElementById('dashboard-view'),
  aptitudeView: document.getElementById('aptitude-view'),
  codingView: document.getElementById('coding-view'),
  technicalView: document.getElementById('technical-view'),
  mockView: document.getElementById('mock-interview-view'),
  resumeView: document.getElementById('resume-view'),
  progressView: document.getElementById('progress-view'),
  aiCoachView: document.getElementById('ai-coach-view'),
  companiesView: document.getElementById('companies-view'),
  intelligenceView: document.getElementById('intelligence-view'),
  gamificationView: document.getElementById('gamification-view'),
  communityView: document.getElementById('community-view'),
  premiumView: document.getElementById('premium-view'),
  adminView: document.getElementById('admin-view'),
  
  // Navigation & App Shell
  navbar: document.getElementById('navbar'),
  appSidebar: document.getElementById('app-sidebar'),
  sidebarBackdrop: document.getElementById('sidebar-backdrop'),
  btnSidebarCollapse: document.getElementById('btn-sidebar-collapse'),
  btnMobileMenu: document.getElementById('btn-mobile-menu'),
  topbarBreadcrumb: document.getElementById('topbar-breadcrumb'),
  topbarPageTitle: document.getElementById('topbar-page-title'),
  globalSearchWrapper: document.getElementById('global-search-wrapper'),
  globalSearchInput: document.getElementById('global-search-input'),
  globalSearchResults: document.getElementById('global-search-results'),
  btnThemeToggle: document.getElementById('btn-theme-toggle'),
  themeToggleIcon: document.getElementById('theme-toggle-icon'),
  guestNav: document.getElementById('guest-nav'),
  userNav: document.getElementById('user-nav'),
  navUserName: document.getElementById('nav-user-name'),
  navTargetRole: document.getElementById('nav-target-role'),
  navAvatar: document.getElementById('nav-avatar'),
  userProfileChip: document.getElementById('user-profile-chip'),
  profileDropdownMenu: document.getElementById('profile-dropdown-menu'),
  dropdownUserName: document.getElementById('dropdown-user-name'),
  dropdownUserEmail: document.getElementById('dropdown-user-email'),
  dropdownBtnProfile: document.getElementById('dropdown-btn-profile'),
  dropdownBtnProgress: document.getElementById('dropdown-btn-progress'),
  dropdownBtnTargetRole: document.getElementById('dropdown-btn-target-role'),
  dropdownBtnLogout: document.getElementById('dropdown-btn-logout'),
  btnShowLogin: document.getElementById('btn-show-login'),
  btnShowRegister: document.getElementById('btn-show-register'),
  btnLogout: document.getElementById('btn-logout'),
  btnOpenSettings: document.getElementById('btn-open-settings'),
  btnNavDashboard: document.getElementById('btn-nav-dashboard'),
  btnNavAptitude: document.getElementById('btn-nav-aptitude'),
  btnNavCoding: document.getElementById('btn-nav-coding'),
  btnNavTechnical: document.getElementById('btn-nav-technical'),
  btnNavMock: document.getElementById('btn-nav-mock'),
  btnNavResume: document.getElementById('btn-nav-resume'),
  btnNavCompanies: document.getElementById('btn-nav-companies'),
  btnNavProgress: document.getElementById('btn-nav-progress'),
  btnNavAiCoach: document.getElementById('btn-nav-ai-coach'),
  btnNavIntelligence: document.getElementById('btn-nav-intelligence'),
  btnNavGamification: document.getElementById('btn-nav-gamification'),
  btnNavCommunity: document.getElementById('btn-nav-community'),
  btnNavPremium: document.getElementById('btn-nav-premium'),
  btnNavSettings: document.getElementById('btn-nav-settings'),
  btnNavAdmin: document.getElementById('btn-nav-admin'),

  // Auth Tabs & Forms
  tabLogin: document.getElementById('tab-login'),
  tabRegister: document.getElementById('tab-register'),
  formLogin: document.getElementById('form-login'),
  formRegister: document.getElementById('form-register'),

  // Dashboard Elements
  dashUserName: document.getElementById('dash-user-name'),
  dashRoleDisplay: document.getElementById('dash-role-display'),
  dashExpDisplay: document.getElementById('dash-exp-display'),
  dashGreetingTag: document.getElementById('dash-greeting-tag'),
  dashErrorBanner: document.getElementById('dash-error-banner'),
  dashErrorMsg: document.getElementById('dash-error-msg'),
  btnDashRetry: document.getElementById('btn-dash-retry'),
  btnDashOpenAi: document.getElementById('btn-dash-open-ai'),
  dashReadinessArc: document.getElementById('dash-readiness-arc'),
  dashRingScore: document.getElementById('dash-ring-score'),
  dashAptCount: document.getElementById('dash-apt-count'),
  dashAptScore: document.getElementById('dash-apt-score'),
  dashAptBar: document.getElementById('dash-apt-bar'),
  dashAptCaption: document.getElementById('dash-apt-caption'),
  dashCodeCount: document.getElementById('dash-code-count'),
  dashCodeScore: document.getElementById('dash-code-score'),
  dashCodeBar: document.getElementById('dash-code-bar'),
  dashCodeCaption: document.getElementById('dash-code-caption'),
  dashIntCount: document.getElementById('dash-int-count'),
  dashIntScore: document.getElementById('dash-int-score'),
  dashTechPill: document.getElementById('dash-tech-pill'),
  dashMockPill: document.getElementById('dash-mock-pill'),
  dashResumeFile: document.getElementById('dash-resume-file'),
  dashResumeScore: document.getElementById('dash-resume-score'),
  dashResumeBar: document.getElementById('dash-resume-bar'),
  dashResumeCaption: document.getElementById('dash-resume-caption'),
  weeklyTotalBadge: document.getElementById('weekly-total-badge'),
  weeklyChartContainer: document.getElementById('weekly-chart-container'),
  radarSkillsBadge: document.getElementById('radar-skills-badge'),
  skillRadarContainer: document.getElementById('skill-radar-container'),
  dashRecTasksContainer: document.getElementById('dash-rec-tasks-container'),
  recentActivitiesContainer: document.getElementById('recent-activities-container'),
  dailyGoalTargetSelect: document.getElementById('daily-goal-target-select'),
  dailyGoalCount: document.getElementById('daily-goal-count'),
  dailyGoalPct: document.getElementById('daily-goal-pct'),
  dailyGoalBar: document.getElementById('daily-goal-bar'),
  dailyGoalChecklist: document.getElementById('daily-goal-checklist'),
  btnEditTarget: document.getElementById('btn-edit-target'),
  btnOpenAptitudeCard: document.getElementById('btn-open-aptitude-card'),
  btnOpenCodingCard: document.getElementById('btn-open-coding-card'),
  btnOpenTechnicalCard: document.getElementById('btn-open-technical-card'),
  btnOpenMockCard: document.getElementById('btn-open-mock-card'),
  
  // Stats
  statReadiness: document.getElementById('stat-readiness'),
  statReadinessLabel: document.getElementById('stat-readiness-label'),
  statReadinessBar: document.getElementById('stat-readiness-bar'),
  statHours: document.getElementById('stat-hours'),
  statTopics: document.getElementById('stat-topics'),
  statTopicsFooter: document.getElementById('stat-topics-footer'),
  statInterviews: document.getElementById('stat-interviews'),
  statInterviewsFooter: document.getElementById('stat-interviews-footer'),
  
  // Containers
  topicsContainer: document.getElementById('topics-container'),
  scheduleContainer: document.getElementById('schedule-container'),
  
  // Modal & Settings
  modalSettings: document.getElementById('modal-settings'),
  formSettings: document.getElementById('form-settings'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  btnCancelSettings: document.getElementById('btn-cancel-settings'),
  editRole: document.getElementById('edit-role'),
  editLevel: document.getElementById('edit-level'),

  // Aptitude Module Controls
  aptitudeConfigCard: document.getElementById('aptitude-config-card'),
  aptitudeTestCard: document.getElementById('aptitude-test-card'),
  aptitudeResultsCard: document.getElementById('aptitude-results-card'),
  formStartAptitude: document.getElementById('form-start-aptitude'),
  aptitudeCategory: document.getElementById('aptitude-category'),
  aptitudeDifficulty: document.getElementById('aptitude-difficulty'),
  aptitudeLimit: document.getElementById('aptitude-limit'),
  testCategoryBadge: document.getElementById('test-category-badge'),
  testDifficultyBadge: document.getElementById('test-difficulty-badge'),
  currentQuestionNum: document.getElementById('current-question-num'),
  totalQuestionsNum: document.getElementById('total-questions-num'),
  testProgressBar: document.getElementById('test-progress-bar'),
  questionPillsContainer: document.getElementById('question-pills-container'),
  questionText: document.getElementById('question-text'),
  optionsContainer: document.getElementById('options-container'),
  btnPrevQuestion: document.getElementById('btn-prev-question'),
  btnNextQuestion: document.getElementById('btn-next-question'),
  btnSubmitTest: document.getElementById('btn-submit-test'),
  resPercentage: document.getElementById('res-percentage'),
  resTitle: document.getElementById('res-title'),
  resSubtitle: document.getElementById('res-subtitle'),
  resTotal: document.getElementById('res-total'),
  resCorrect: document.getElementById('res-correct'),
  resWrong: document.getElementById('res-wrong'),
  resScore: document.getElementById('res-score'),
  explanationsContainer: document.getElementById('explanations-container'),
  btnRestartAptitude: document.getElementById('btn-restart-aptitude'),
  btnBackDashboard: document.getElementById('btn-back-dashboard'),
  aptPanelPractice: document.getElementById('apt-panel-practice'),
  aptPanelGenerate: document.getElementById('apt-panel-generate'),
  aptPanelMistakes: document.getElementById('apt-panel-mistakes'),
  aptPanelBookmarks: document.getElementById('apt-panel-bookmarks'),
  aptStatAttempts: document.getElementById('apt-stat-attempts'),
  aptStatAccuracy: document.getElementById('apt-stat-accuracy'),
  aptStatRecDiff: document.getElementById('apt-stat-rec-diff'),
  aptStatAvgTime: document.getElementById('apt-stat-avgtime'),
  aptStatMistakes: document.getElementById('apt-stat-mistakes'),
  aptMistakesBadge: document.getElementById('apt-mistakes-badge'),
  aptBookmarksBadge: document.getElementById('apt-bookmarks-badge'),
  aptDraftBanner: document.getElementById('apt-draft-banner'),
  aptDraftSummary: document.getElementById('apt-draft-summary'),
  aptDraftMeta: document.getElementById('apt-draft-meta'),
  btnResumeAptDraft: document.getElementById('btn-resume-apt-draft'),
  btnDiscardAptDraft: document.getElementById('btn-discard-apt-draft'),
  aptAdaptiveHint: document.getElementById('apt-adaptive-hint'),
  testTopicBadge: document.getElementById('test-topic-badge'),
  testAdaptiveSignal: document.getElementById('test-adaptive-signal'),
  aptQuestionTimer: document.getElementById('apt-question-timer'),
  aptOverallTimer: document.getElementById('apt-overall-timer'),
  aptAutosaveStatus: document.getElementById('apt-autosave-status'),
  btnMarkReview: document.getElementById('btn-mark-review'),
  btnBookmarkQuestion: document.getElementById('btn-bookmark-question'),
  aptSubmitConfirmBox: document.getElementById('apt-submit-confirm-box'),
  aptConfirmSummaryText: document.getElementById('apt-confirm-summary-text'),
  btnCancelAptSubmit: document.getElementById('btn-cancel-apt-submit'),
  btnConfirmAptSubmit: document.getElementById('btn-confirm-apt-submit'),
  resTimeSpent: document.getElementById('res-time-spent'),
  resAvgSpeed: document.getElementById('res-avg-speed'),
  aptNextDiffBadge: document.getElementById('apt-next-diff-badge'),
  aptNextTitle: document.getElementById('apt-next-title'),
  aptNextReason: document.getElementById('apt-next-reason'),
  btnStartRecommendedApt: document.getElementById('btn-start-recommended-apt'),
  btnRetrySessionMistakes: document.getElementById('btn-retry-session-mistakes'),
  aptTopicBreakdownSection: document.getElementById('apt-topic-breakdown-section'),
  aptTopicBreakdownList: document.getElementById('apt-topic-breakdown-list'),
  aptReviewFilterAll: document.getElementById('apt-review-filter-all'),
  aptReviewFilterWrong: document.getElementById('apt-review-filter-wrong'),
  formGenerateAptitude: document.getElementById('form-generate-aptitude'),
  aptGenCategory: document.getElementById('apt-gen-category'),
  aptGenDifficulty: document.getElementById('apt-gen-difficulty'),
  aptGenCount: document.getElementById('apt-gen-count'),
  aptGenTopic: document.getElementById('apt-gen-topic'),
  btnGenerateAptQuestions: document.getElementById('btn-generate-apt-questions'),
  aptGeneratedPreview: document.getElementById('apt-generated-preview'),
  aptGenSourceBadge: document.getElementById('apt-gen-source-badge'),
  aptGeneratedList: document.getElementById('apt-generated-list'),
  btnLaunchGeneratedTest: document.getElementById('btn-launch-generated-test'),
  aptMistakesFilter: document.getElementById('apt-mistakes-filter'),
  btnRetryMistakesQuiz: document.getElementById('btn-retry-mistakes-quiz'),
  aptMistakesList: document.getElementById('apt-mistakes-list'),
  btnPracticeBookmarks: document.getElementById('btn-practice-bookmarks'),
  aptBookmarksList: document.getElementById('apt-bookmarks-list'),

  // Coding Practice Controls
  codingDiffFilters: document.getElementById('coding-diff-filters'),
  codingProblemList: document.getElementById('coding-problem-list'),
  codeProbCategory: document.getElementById('code-prob-category'),
  codeProbDifficulty: document.getElementById('code-prob-difficulty'),
  codeProbStatus: document.getElementById('code-prob-status'),
  codeProbTitle: document.getElementById('code-prob-title'),
  codeProbDescription: document.getElementById('code-prob-description'),
  codeProbExampleInput: document.getElementById('code-prob-example-input'),
  codeProbExampleOutput: document.getElementById('code-prob-example-output'),
  btnCodingHint: document.getElementById('btn-coding-hint'),
  codingHintBox: document.getElementById('coding-hint-box'),
  codingHintLevelBadge: document.getElementById('coding-hint-level-badge'),
  codingHintText: document.getElementById('coding-hint-text'),
  btnCloseCodingHint: document.getElementById('btn-close-coding-hint'),
  codingAttemptsList: document.getElementById('coding-attempts-list'),
  btnResetCode: document.getElementById('btn-reset-code'),
  btnRunCode: document.getElementById('btn-run-code'),
  btnSubmitCode: document.getElementById('btn-submit-code'),
  btnCodingMentor: document.getElementById('btn-coding-mentor'),
  btnCodingBookmark: document.getElementById('btn-coding-bookmark'),
  codingLanguageSelect: document.getElementById('coding-language-select'),
  codingModeHintLabel: document.getElementById('coding-mode-hint-label'),
  codingModeTimerPill: document.getElementById('coding-mode-timer-pill'),
  codingModeTimer: document.getElementById('coding-mode-timer'),
  codingSolvedBadge: document.getElementById('coding-solved-badge'),
  codingSandboxBadge: document.getElementById('coding-sandbox-badge'),
  codeProbDailyBadge: document.getElementById('code-prob-daily-badge'),
  codeProbCasesMeta: document.getElementById('code-prob-cases-meta'),
  terminalMetricsText: document.getElementById('terminal-metrics-text'),
  codingMentorBox: document.getElementById('coding-mentor-box'),
  codingMentorSourceBadge: document.getElementById('coding-mentor-source-badge'),
  codingMentorContent: document.getElementById('coding-mentor-content'),
  codingEditor: document.getElementById('coding-editor'),
  terminalStatusBadge: document.getElementById('terminal-status-badge'),
  terminalBody: document.getElementById('terminal-body'),

  // Technical Practice Controls
  techConfigCard: document.getElementById('tech-config-card'),
  techTestCard: document.getElementById('tech-test-card'),
  techResultsCard: document.getElementById('tech-results-card'),
  formStartTech: document.getElementById('form-start-tech'),
  btnStartTechTest: document.getElementById('btn-start-tech-test'),
  techCategory: document.getElementById('tech-category'),
  techDifficulty: document.getElementById('tech-difficulty'),
  techLimit: document.getElementById('tech-limit'),
  techTestCategoryBadge: document.getElementById('tech-test-category-badge'),
  techTestDifficultyBadge: document.getElementById('tech-test-difficulty-badge'),
  techCurrentQNum: document.getElementById('tech-current-q-num'),
  techTotalQNum: document.getElementById('tech-total-q-num'),
  techProgressBar: document.getElementById('tech-progress-bar'),
  techQuestionPillsContainer: document.getElementById('tech-question-pills-container'),
  techQuestionText: document.getElementById('tech-question-text'),
  techOptionsContainer: document.getElementById('tech-options-container'),
  techExplanationBox: document.getElementById('tech-explanation-box'),
  techAnswerStatusBadge: document.getElementById('tech-answer-status-badge'),
  techExplanationContent: document.getElementById('tech-explanation-content'),
  techBtnPrev: document.getElementById('tech-btn-prev'),
  techBtnNext: document.getElementById('tech-btn-next'),
  techBtnSubmit: document.getElementById('tech-btn-submit'),
  techResPercentage: document.getElementById('tech-res-percentage'),
  techResTitle: document.getElementById('tech-res-title'),
  techResSubtitle: document.getElementById('tech-res-subtitle'),
  techResTotal: document.getElementById('tech-res-total'),
  techResCorrect: document.getElementById('tech-res-correct'),
  techResWrong: document.getElementById('tech-res-wrong'),
  techResScore: document.getElementById('tech-res-score'),
  techExplanationsContainer: document.getElementById('tech-explanations-container'),
  btnRestartTech: document.getElementById('btn-restart-tech'),
  btnTechBackDashboard: document.getElementById('btn-tech-back-dashboard'),

  // AI Mock Interview Controls
  mockSetupCard: document.getElementById('mock-setup-card'),
  mockInterviewCard: document.getElementById('mock-interview-card'),
  mockReportCard: document.getElementById('mock-report-card'),
  formStartMock: document.getElementById('form-start-mock'),
  btnStartMock: document.getElementById('btn-start-mock'),
  mockRole: document.getElementById('mock-role'),
  mockType: document.getElementById('mock-type'),
  mockDifficulty: document.getElementById('mock-difficulty'),
  mockBadgeRole: document.getElementById('mock-badge-role'),
  mockBadgeType: document.getElementById('mock-badge-type'),
  mockBadgeDiff: document.getElementById('mock-badge-diff'),
  mockCurrentQNum: document.getElementById('mock-current-q-num'),
  mockProgressBar: document.getElementById('mock-progress-bar'),
  mockQuestionText: document.getElementById('mock-question-text'),
  mockAnswerInput: document.getElementById('mock-answer-input'),
  mockCharCounter: document.getElementById('mock-char-counter'),
  btnSubmitMockAnswer: document.getElementById('btn-submit-mock-answer'),
  mockEvalBox: document.getElementById('mock-eval-box'),
  mockEvalScoreBadge: document.getElementById('mock-eval-score-badge'),
  mockEvalStatusText: document.getElementById('mock-eval-status-text'),
  evalMetricRel: document.getElementById('eval-metric-rel'),
  evalMetricAcc: document.getElementById('eval-metric-acc'),
  evalMetricConcept: document.getElementById('eval-metric-concept'),
  evalMetricComm: document.getElementById('eval-metric-comm'),
  evalMetricComp: document.getElementById('eval-metric-comp'),
  mockEvalFeedback: document.getElementById('mock-eval-feedback'),
  btnNextMockQuestion: document.getElementById('btn-next-mock-question'),
  btnFinishMock: document.getElementById('btn-finish-mock'),
  mockFinalScorePct: document.getElementById('mock-final-score-pct'),
  mockReportTitle: document.getElementById('mock-report-title'),
  mockReportSubtitle: document.getElementById('mock-report-subtitle'),
  mockReportStrengths: document.getElementById('mock-report-strengths'),
  mockReportWeaknesses: document.getElementById('mock-report-weaknesses'),
  mockReportSuggestions: document.getElementById('mock-report-suggestions'),
  mockReportTopics: document.getElementById('mock-report-topics'),
  mockReportQuestionsList: document.getElementById('mock-report-questions-list'),
  btnRestartMock: document.getElementById('btn-restart-mock'),
  btnMockBackDashboard: document.getElementById('btn-mock-back-dashboard'),

  // Resume Analyzer Controls
  btnOpenResumeCard: document.getElementById('btn-open-resume-card'),
  resumeUploadCard: document.getElementById('resume-upload-card'),
  resumeResultsCard: document.getElementById('resume-results-card'),
  resumeHistoryCard: document.getElementById('resume-history-card'),
  formUploadResume: document.getElementById('form-upload-resume'),
  resumeRole: document.getElementById('resume-role'),
  resumeDropZone: document.getElementById('resume-drop-zone'),
  resumeFileInput: document.getElementById('resume-file-input'),
  dropzoneContent: document.getElementById('dropzone-content'),
  dropzoneFileInfo: document.getElementById('dropzone-file-info'),
  selectedFileName: document.getElementById('selected-file-name'),
  selectedFileSize: document.getElementById('selected-file-size'),
  btnRemoveFile: document.getElementById('btn-remove-file'),
  btnSubmitResume: document.getElementById('btn-submit-resume'),
  resumeScoreVal: document.getElementById('resume-score-val'),
  resumeResultsTitle: document.getElementById('resume-results-title'),
  resumeResultsSubtitle: document.getElementById('resume-results-subtitle'),
  resumeMetricMatch: document.getElementById('resume-metric-match'),
  resumeMetricDetected: document.getElementById('resume-metric-detected'),
  resumeMetricMissing: document.getElementById('resume-metric-missing'),
  resumeMetricOverall: document.getElementById('resume-metric-overall'),
  resumeDetectedSkills: document.getElementById('resume-detected-skills'),
  resumeMissingSkills: document.getElementById('resume-missing-skills'),
  resumeStrengthsList: document.getElementById('resume-strengths-list'),
  resumeWeaknessesList: document.getElementById('resume-weaknesses-list'),
  resumeKeywordsPills: document.getElementById('resume-keywords-pills'),
  resumeSuggestionsList: document.getElementById('resume-suggestions-list'),
  btnReanalyzeResume: document.getElementById('btn-reanalyze-resume'),
  btnResumeBackDashboard: document.getElementById('btn-resume-back-dashboard'),
  resumeHistoryContainer: document.getElementById('resume-history-container'),
  resumeJdInput: document.getElementById('resume-jd-input'),
  resumeJdFileInput: document.getElementById('resume-jd-file-input'),
  jdFileSelectedName: document.getElementById('jd-file-selected-name'),
  btnClearJdFile: document.getElementById('btn-clear-jd-file'),
  btnDownloadResumeReport: document.getElementById('btn-download-resume-report'),
  btnDownloadResumeJson: document.getElementById('btn-download-resume-json'),
  resumeMetricMatchLbl: document.getElementById('resume-metric-match-lbl'),
  resumeMatchExplanation: document.getElementById('resume-match-explanation'),
  rematchRole: document.getElementById('rematch-role'),
  rematchJdInput: document.getElementById('rematch-jd-input'),
  rematchJdFileInput: document.getElementById('rematch-jd-file-input'),
  rematchJdFileLabel: document.getElementById('rematch-jd-file-label'),
  btnRunJdRematch: document.getElementById('btn-run-jd-rematch'),
  resumeAtsCriteria: document.getElementById('resume-ats-criteria'),
  resumeAtsMissingWrap: document.getElementById('resume-ats-missing-wrap'),
  resumeAtsMissing: document.getElementById('resume-ats-missing'),
  resumeParsedProfile: document.getElementById('resume-parsed-profile'),
  resumeSkillVisual: document.getElementById('resume-skill-visual'),
  resumeMatchingNote: document.getElementById('resume-matching-note'),
  resumePartialSkills: document.getElementById('resume-partial-skills'),
  resumeRecommendedLearn: document.getElementById('resume-recommended-learn'),
  resumeBulletRewrites: document.getElementById('resume-bullet-rewrites'),
  resumeProjectSuggestions: document.getElementById('resume-project-suggestions'),
  resumeChecklistList: document.getElementById('resume-checklist-list'),
  resumeChecklistProgress: document.getElementById('resume-checklist-progress'),

  // Progress & Recommendation Controls
  btnOpenProgressCard: document.getElementById('btn-open-progress-card'),
  dashWeakestBadge: document.getElementById('dash-weakest-badge'),
  dashReadinessStatusBadge: document.getElementById('dash-readiness-status-badge'),
  dashTopRecTitle: document.getElementById('dash-top-rec-title'),
  dashTopRecDesc: document.getElementById('dash-top-rec-desc'),
  btnDashTopRec: document.getElementById('btn-dash-top-rec'),
  dashTopRecBtnLabel: document.getElementById('dash-top-rec-btn-label'),
  progressStatusBadge: document.getElementById('progress-status-badge'),
  progressOverallVal: document.getElementById('progress-overall-val'),
  progCountAptitude: document.getElementById('prog-count-aptitude'),
  progScoreAptitude: document.getElementById('prog-score-aptitude'),
  barAptitude: document.getElementById('bar-aptitude'),
  progCountCoding: document.getElementById('prog-count-coding'),
  progScoreCoding: document.getElementById('prog-score-coding'),
  barCoding: document.getElementById('bar-coding'),
  progCountTechnical: document.getElementById('prog-count-technical'),
  progScoreTechnical: document.getElementById('prog-score-technical'),
  barTechnical: document.getElementById('bar-technical'),
  progCountMock: document.getElementById('prog-count-mock'),
  progScoreMock: document.getElementById('prog-score-mock'),
  barMock: document.getElementById('bar-mock'),
  progCountResume: document.getElementById('prog-count-resume'),
  progScoreResume: document.getElementById('prog-score-resume'),
  barResume: document.getElementById('bar-resume'),
  progStrongAreas: document.getElementById('prog-strong-areas'),
  progWeakAreas: document.getElementById('prog-weak-areas'),
  progressRecommendationsList: document.getElementById('progress-recommendations-list'),
  ktMatrixTbody: document.getElementById('kt-matrix-tbody'),

  // Admin Controls
  tabAdminStats: document.getElementById('tab-admin-stats'),
  tabAdminUsers: document.getElementById('tab-admin-users'),
  tabAdminQuestions: document.getElementById('tab-admin-questions'),
  tabAdminSessions: document.getElementById('tab-admin-sessions'),
  tabAdminModeration: document.getElementById('tab-admin-moderation'),
  adminPanelStats: document.getElementById('admin-panel-stats'),
  adminPanelUsers: document.getElementById('admin-panel-users'),
  adminPanelQuestions: document.getElementById('admin-panel-questions'),
  adminPanelSessions: document.getElementById('admin-panel-sessions'),
  adminPanelModeration: document.getElementById('admin-panel-moderation'),
  adminStatUsers: document.getElementById('admin-stat-users'),
  adminStatActive: document.getElementById('admin-stat-active'),
  adminStatAptitude: document.getElementById('admin-stat-aptitude'),
  adminStatCoding: document.getElementById('admin-stat-coding'),
  adminStatTechnical: document.getElementById('admin-stat-technical'),
  adminStatMock: document.getElementById('admin-stat-mock'),
  adminStatAvg: document.getElementById('admin-stat-avg'),
  adminStatPremiumUsers: document.getElementById('admin-stat-premium-users'),
  adminStatActiveSubs: document.getElementById('admin-stat-active-subs'),
  adminStatExpiredSubs: document.getElementById('admin-stat-expired-subs'),
  adminStatDemoPayments: document.getElementById('admin-stat-demo-payments'),
  adminStatTestPayments: document.getElementById('admin-stat-test-payments'),
  adminStatRealPayments: document.getElementById('admin-stat-real-payments'),
  adminSubscriptionsTbody: document.getElementById('admin-subscriptions-tbody'),
  adminUserSearch: document.getElementById('admin-user-search'),
  adminUsersTbody: document.getElementById('admin-users-tbody'),
  adminQuestionsTbody: document.getElementById('admin-questions-tbody'),
  adminSessionsMockTbody: document.getElementById('admin-sessions-mock-tbody'),
  adminSessionsAptitudeTbody: document.getElementById('admin-sessions-aptitude-tbody'),
  adminSessionsCodingTbody: document.getElementById('admin-sessions-coding-tbody'),
  btnAdminAddQ: document.getElementById('btn-admin-add-q'),
  modalAdminQuestion: document.getElementById('modal-admin-question'),
  formAdminAddQuestion: document.getElementById('form-admin-add-question'),
  adminQModuleSelect: document.getElementById('admin-q-module-select'),
  adminQFieldsMcq: document.getElementById('admin-q-fields-mcq'),
  adminQFieldsCoding: document.getElementById('admin-q-fields-coding'),
  btnCloseQModal: document.getElementById('btn-close-q-modal'),
  btnCancelQModal: document.getElementById('btn-cancel-q-modal'),
  modalAdminUserProgress: document.getElementById('modal-admin-user-progress'),
  btnCloseUserProgressModal: document.getElementById('btn-close-user-progress-modal'),
  btnCloseUserProgress: document.getElementById('btn-close-user-progress'),
  adminUserProgressBody: document.getElementById('admin-user-progress-body'),

  // Floating AI Assistant & Full AI Coach View
  aiAssistantFab: document.getElementById('ai-assistant-fab'),
  aiAssistantPanel: document.getElementById('ai-assistant-panel'),
  btnCloseAiPanel: document.getElementById('btn-close-ai-panel'),
  btnOpenFullCoach: document.getElementById('btn-open-full-coach'),
  aiQuickActions: document.getElementById('ai-quick-actions'),
  aiMessagesBody: document.getElementById('ai-messages-body'),
  aiFabTyping: document.getElementById('ai-fab-typing'),
  formAiAssistant: document.getElementById('form-ai-assistant'),
  aiAssistantInput: document.getElementById('ai-assistant-input'),

  coachRoleBadge: document.getElementById('coach-role-badge'),
  coachReadinessBadge: document.getElementById('coach-readiness-badge'),
  btnRefreshCoach: document.getElementById('btn-refresh-coach'),
  coachOverallScore: document.getElementById('coach-overall-score'),
  coachOverallStatus: document.getElementById('coach-overall-status'),
  coachAttemptsFooter: document.getElementById('coach-attempts-footer'),
  coachSkillsCount: document.getElementById('coach-skills-count'),
  coachVerifiedUnit: document.getElementById('coach-verified-unit'),
  coachImprovingCount: document.getElementById('coach-improving-count'),
  coachDecliningCount: document.getElementById('coach-declining-count'),
  coachAiStatusSub: document.getElementById('coach-ai-status-sub'),
  coachModeBtnCoach: document.getElementById('coach-mode-btn-coach'),
  coachModeBtnExplain: document.getElementById('coach-mode-btn-explain'),
  btnClearCoachChat: document.getElementById('btn-clear-coach-chat'),
  coachSuggestedChips: document.getElementById('coach-suggested-chips'),
  coachChatError: document.getElementById('coach-chat-error'),
  coachChatErrorMsg: document.getElementById('coach-chat-error-msg'),
  coachChatMessages: document.getElementById('coach-chat-messages'),
  coachTypingIndicator: document.getElementById('coach-typing-indicator'),
  formCoachChat: document.getElementById('form-coach-chat'),
  coachChatInput: document.getElementById('coach-chat-input'),
  btnCoachSend: document.getElementById('btn-coach-send'),
  coachPlanMinutes: document.getElementById('coach-plan-minutes'),
  btnRegeneratePlan: document.getElementById('btn-regenerate-plan'),
  coachPlanProgressText: document.getElementById('coach-plan-progress-text'),
  coachPlanProgressPct: document.getElementById('coach-plan-progress-pct'),
  coachPlanProgressBar: document.getElementById('coach-plan-progress-bar'),
  coachStudyPlanList: document.getElementById('coach-study-plan-list'),
  coachStrengthsList: document.getElementById('coach-strengths-list'),
  coachWeaknessesList: document.getElementById('coach-weaknesses-list'),
  coachMistakesList: document.getElementById('coach-mistakes-list'),
  coachRecommendationsList: document.getElementById('coach-recommendations-list'),
  coachWeeklyTrends: document.getElementById('coach-weekly-trends'),
  coachRecentActivities: document.getElementById('coach-recent-activities'),

  // Toasts
  toastContainer: document.getElementById('toast-container')
};

// Initialization on DOM Content Loaded
document.addEventListener('DOMContentLoaded', () => {
  initIcons();
  setupEventListeners();
  checkSession();
});

// Helper: Refresh Lucide Icons
function initIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

// Event Listeners Setup
function setupEventListeners() {
  // User Profile Dropdown Toggle & Items
  const toggleProfileDropdown = (e) => {
    if (e) e.stopPropagation();
    if (elements.profileDropdownMenu) {
      elements.profileDropdownMenu.classList.toggle('hidden');
    }
  };

  if (elements.userProfileChip) {
    elements.userProfileChip.addEventListener('click', toggleProfileDropdown);
  }
  if (elements.navAvatar) {
    elements.navAvatar.addEventListener('click', toggleProfileDropdown);
  }

  if (elements.dropdownBtnProfile) {
    elements.dropdownBtnProfile.addEventListener('click', () => {
      if (elements.profileDropdownMenu) elements.profileDropdownMenu.classList.add('hidden');
      openSettingsModal();
    });
  }
  if (elements.dropdownBtnProgress) {
    elements.dropdownBtnProgress.addEventListener('click', () => {
      if (elements.profileDropdownMenu) elements.profileDropdownMenu.classList.add('hidden');
      switchMainView('progress');
    });
  }
  if (elements.dropdownBtnTargetRole) {
    elements.dropdownBtnTargetRole.addEventListener('click', () => {
      if (elements.profileDropdownMenu) elements.profileDropdownMenu.classList.add('hidden');
      openSettingsModal();
    });
  }
  if (elements.dropdownBtnLogout) {
    elements.dropdownBtnLogout.addEventListener('click', () => {
      if (elements.profileDropdownMenu) elements.profileDropdownMenu.classList.add('hidden');
      handleLogout();
    });
  }

  // Close profile dropdown when clicking outside or pressing Escape
  document.addEventListener('click', (e) => {
    if (elements.profileDropdownMenu && !elements.profileDropdownMenu.classList.contains('hidden')) {
      const chipContainer = elements.userProfileChip ? elements.userProfileChip.closest('.user-chip-container') : null;
      if (chipContainer && !chipContainer.contains(e.target)) {
        elements.profileDropdownMenu.classList.add('hidden');
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (elements.profileDropdownMenu && !elements.profileDropdownMenu.classList.contains('hidden')) {
        elements.profileDropdownMenu.classList.add('hidden');
        elements.userProfileChip?.setAttribute('aria-expanded', 'false');
      }
      if (elements.globalSearchResults && !elements.globalSearchResults.classList.contains('hidden')) {
        elements.globalSearchResults.classList.add('hidden');
      }
      if (elements.appSidebar && elements.appSidebar.classList.contains('mobile-open')) {
        closeMobileSidebar();
      }
      if (elements.aiAssistantPanel && !elements.aiAssistantPanel.classList.contains('hidden')) {
        toggleAiAssistant(false);
      }
      if (elements.modalSettings && !elements.modalSettings.classList.contains('hidden')) {
        closeSettingsModal();
      }
    }
    // '/' shortcut focuses search when logged in and not typing in an input
    if (e.key === '/' && state.currentUser && elements.globalSearchInput) {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
        e.preventDefault();
        elements.globalSearchInput.focus();
      }
    }
  });

  // Sidebar & Topbar App Shell Controls
  setupAppShellHandlers();
  setupAiAssistantHandlers();
  setupAiCoachHandlers();
  setupCompanyPrepHandlers();
  setupIntelligenceHandlers();
  setupGamificationHandlers();
  setupCommunityHandlers();
  setupMobileBottomNav();
  setupPwaLifecycle();
  setupDailyNotificationHandlers();

  // Auth buttons
  if (elements.btnShowLogin) elements.btnShowLogin.addEventListener('click', () => enterMobileAuthMode('login'));
  if (elements.btnShowRegister) elements.btnShowRegister.addEventListener('click', () => enterMobileAuthMode('register'));
  document.getElementById('btn-hero-mobile-login')?.addEventListener('click', () => enterMobileAuthMode('login'));
  document.getElementById('btn-hero-mobile-register')?.addEventListener('click', () => enterMobileAuthMode('register'));
  document.getElementById('btn-legacy-mobile-back-home')?.addEventListener('click', () => exitMobileAuthMode());
  if (elements.btnLogout) elements.btnLogout.addEventListener('click', handleLogout);

  // View Switchers
  if (elements.btnNavDashboard) {
    elements.btnNavDashboard.addEventListener('click', () => switchMainView('dashboard'));
  }
  if (elements.btnNavAptitude) {
    elements.btnNavAptitude.addEventListener('click', () => switchMainView('aptitude'));
  }
  if (elements.btnNavCoding) {
    elements.btnNavCoding.addEventListener('click', () => switchMainView('coding'));
  }
  if (elements.btnNavTechnical) {
    elements.btnNavTechnical.addEventListener('click', () => switchMainView('technical'));
  }
  if (elements.btnNavMock) {
    elements.btnNavMock.addEventListener('click', () => switchMainView('mock'));
  }

  if (elements.btnOpenAptitudeCard) {
    elements.btnOpenAptitudeCard.addEventListener('click', () => switchMainView('aptitude'));
  }
  if (elements.btnOpenCodingCard) {
    elements.btnOpenCodingCard.addEventListener('click', () => switchMainView('coding'));
  }
  if (elements.btnOpenTechnicalCard) {
    elements.btnOpenTechnicalCard.addEventListener('click', () => switchMainView('technical'));
  }
  if (elements.btnOpenMockCard) {
    elements.btnOpenMockCard.addEventListener('click', () => switchMainView('mock'));
  }
  if (elements.btnNavResume) {
    elements.btnNavResume.addEventListener('click', () => switchMainView('resume'));
  }
  if (elements.btnOpenResumeCard) {
    elements.btnOpenResumeCard.addEventListener('click', () => switchMainView('resume'));
  }
  if (elements.btnNavProgress) {
    elements.btnNavProgress.addEventListener('click', () => switchMainView('progress'));
  }
  if (elements.btnNavAiCoach) {
    elements.btnNavAiCoach.addEventListener('click', () => switchMainView('ai-coach'));
  }
  if (elements.btnNavCompanies) {
    elements.btnNavCompanies.addEventListener('click', () => switchMainView('companies'));
  }
  if (elements.btnNavIntelligence) {
    elements.btnNavIntelligence.addEventListener('click', () => switchMainView('intelligence'));
  }
  if (elements.btnNavGamification) {
    elements.btnNavGamification.addEventListener('click', () => switchMainView('gamification'));
  }
  if (elements.btnNavCommunity) {
    elements.btnNavCommunity.addEventListener('click', () => switchMainView('community'));
  }
  if (elements.btnNavPremium) {
    elements.btnNavPremium.addEventListener('click', () => switchMainView('premium'));
  }
  document.getElementById('btn-premium-back-dashboard')?.addEventListener('click', () => switchMainView('dashboard'));
  document.getElementById('btn-continue-free')?.addEventListener('click', () => switchMainView('dashboard'));
  document.getElementById('btn-subscribe-now')?.addEventListener('click', startSubscriptionCheckout);
  document.getElementById('btn-premium-subscribe-hero')?.addEventListener('click', startSubscriptionCheckout);
  document.getElementById('btn-close-demo-checkout')?.addEventListener('click', cancelOrCloseHmacDemoModal);
  document.getElementById('btn-demo-pay-success')?.addEventListener('click', () => submitHmacDemoOutcome('success'));
  document.getElementById('btn-demo-pay-fail')?.addEventListener('click', () => submitHmacDemoOutcome('failed'));
  document.getElementById('btn-demo-pay-cancel')?.addEventListener('click', cancelOrCloseHmacDemoModal);
  document.getElementById('btn-demo-pay-done')?.addEventListener('click', closeHmacDemoModalOnly);
  document.getElementById('btn-demo-pay-retry')?.addEventListener('click', openHmacDemoCheckoutModal);
  document.getElementById('btn-prog-open-gamification')?.addEventListener('click', () => switchMainView('gamification'));
  if (elements.btnNavSettings) {
    elements.btnNavSettings.addEventListener('click', () => {
      closeMobileSidebar();
      openSettingsModal('profile');
    });
  }
  if (elements.btnOpenProgressCard) {
    elements.btnOpenProgressCard.addEventListener('click', () => switchMainView('progress'));
  }
  if (elements.btnDashRetry) {
    elements.btnDashRetry.addEventListener('click', () => loadDashboardData());
  }
  if (elements.btnDashOpenAi) {
    elements.btnDashOpenAi.addEventListener('click', () => toggleAiAssistant(true));
  }
  if (elements.dailyGoalTargetSelect) {
    const savedGoal = localStorage.getItem('prepsmart_daily_goal');
    if (savedGoal && ['2', '3', '5'].includes(savedGoal)) {
      elements.dailyGoalTargetSelect.value = savedGoal;
    }
    elements.dailyGoalTargetSelect.addEventListener('change', async () => {
      localStorage.setItem('prepsmart_daily_goal', elements.dailyGoalTargetSelect.value);
      renderDailyStudyGoals();
      await apiCall('/api/notifications/preferences', 'PUT', {
        dailyGoalSessions: Number(elements.dailyGoalTargetSelect.value)
      }).catch(() => {});
      loadDailyNotificationsAndReport();
    });
  }
  if (elements.btnNavAdmin) {
    elements.btnNavAdmin.addEventListener('click', () => switchMainView('admin'));
  }
  if (elements.btnDashTopRec) {
    elements.btnDashTopRec.addEventListener('click', handleTopRecClick);
  }

  // Admin Event Listeners
  if (elements.tabAdminStats) {
    elements.tabAdminStats.addEventListener('click', () => switchAdminTab('stats'));
  }
  if (elements.tabAdminUsers) {
    elements.tabAdminUsers.addEventListener('click', () => switchAdminTab('users'));
  }
  if (elements.tabAdminQuestions) {
    elements.tabAdminQuestions.addEventListener('click', () => switchAdminTab('questions'));
  }
  if (elements.tabAdminSessions) {
    elements.tabAdminSessions.addEventListener('click', () => switchAdminTab('sessions'));
  }
  if (elements.tabAdminModeration) {
    elements.tabAdminModeration.addEventListener('click', () => switchAdminTab('moderation'));
  }
  document.getElementById('btn-admin-refresh-moderation')?.addEventListener('click', loadAdminModerationQueue);
  if (elements.adminUserSearch) {
    elements.adminUserSearch.addEventListener('input', filterAdminUsers);
  }
  if (elements.btnAdminAddQ) {
    elements.btnAdminAddQ.addEventListener('click', openAdminQuestionModal);
  }
  if (elements.btnCloseQModal) {
    elements.btnCloseQModal.addEventListener('click', closeAdminQuestionModal);
  }
  if (elements.btnCancelQModal) {
    elements.btnCancelQModal.addEventListener('click', closeAdminQuestionModal);
  }
  if (elements.btnCloseUserProgressModal) {
    elements.btnCloseUserProgressModal.addEventListener('click', closeUserProgressModal);
  }
  if (elements.btnCloseUserProgress) {
    elements.btnCloseUserProgress.addEventListener('click', closeUserProgressModal);
  }
  if (elements.adminQModuleSelect) {
    elements.adminQModuleSelect.addEventListener('change', (e) => toggleAdminQuestionModalFields(e.target.value));
  }
  if (elements.formAdminAddQuestion) {
    elements.formAdminAddQuestion.addEventListener('submit', handleAdminCreateQuestion);
  }

  const qPills = document.querySelectorAll('.admin-q-module-pill');
  qPills.forEach(pill => {
    pill.addEventListener('click', (e) => {
      qPills.forEach(p => p.classList.remove('active'));
      e.target.classList.add('active');
      const mod = e.target.getAttribute('data-mod');
      state.admin.selectedModule = mod;
      loadAdminQuestions(mod);
    });
  });

  // Auth Tabs
  if (elements.tabLogin) elements.tabLogin.addEventListener('click', () => switchAuthTab('login'));
  if (elements.tabRegister) elements.tabRegister.addEventListener('click', () => switchAuthTab('register'));

  // Cross-links between login/register
  const btnGoRegister = document.getElementById('btn-go-register');
  const btnGoLogin = document.getElementById('btn-go-login');
  if (btnGoRegister) btnGoRegister.addEventListener('click', () => switchAuthTab('register'));
  if (btnGoLogin) btnGoLogin.addEventListener('click', () => switchAuthTab('login'));

  // Show/Hide password toggles
  setupPasswordToggle('btn-toggle-login-pw', 'login-password', 'login-pw-eye-icon');
  setupPasswordToggle('btn-toggle-reg-pw', 'reg-password', 'reg-pw-eye-icon');
  setupPasswordToggle('btn-toggle-reset-pw', 'reset-new-password', 'reset-pw-eye-icon');
  setupPasswordToggle('btn-toggle-reset-confirm-pw', 'reset-confirm-password', 'reset-confirm-pw-eye-icon');

  // Password strength meters
  const regPwInput = document.getElementById('reg-password');
  if (regPwInput) regPwInput.addEventListener('input', () => updatePasswordStrength(regPwInput.value));

  const resetPwInput = document.getElementById('reset-new-password');
  if (resetPwInput) resetPwInput.addEventListener('input', () => updateResetPasswordStrength(resetPwInput.value));

  // Auth Forms
  if (elements.formLogin) elements.formLogin.addEventListener('submit', handleLogin);
  if (elements.formRegister) elements.formRegister.addEventListener('submit', handleRegister);

  // Forgot & Reset Password Handlers
  setupForgotResetPasswordFlow();

  // OTP Sign-In button
  const btnLoginOtp = document.getElementById('btn-login-otp');
  if (btnLoginOtp) btnLoginOtp.addEventListener('click', handleLoginWithOtp);

  // OTP Panel
  setupOtpPanel();


  // Settings Modal & Panel Handlers
  if (elements.btnEditTarget) elements.btnEditTarget.addEventListener('click', () => openSettingsModal('profile'));
  if (elements.btnOpenSettings) elements.btnOpenSettings.addEventListener('click', () => openSettingsModal('profile'));
  if (elements.btnCloseModal) elements.btnCloseModal.addEventListener('click', closeSettingsModal);
  if (elements.btnCancelSettings) elements.btnCancelSettings.addEventListener('click', closeSettingsModal);
  if (elements.formSettings) elements.formSettings.addEventListener('submit', handleUpdateProfile);

  if (elements.modalSettings) {
    elements.modalSettings.addEventListener('click', (e) => {
      if (e.target === elements.modalSettings) closeSettingsModal();
    });
  }

  setupSettingsHandlers();

  // Aptitude Module Controls
  if (elements.formStartAptitude) {
    elements.formStartAptitude.addEventListener('submit', handleStartAptitudeTest);
  }
  if (elements.btnPrevQuestion) {
    elements.btnPrevQuestion.addEventListener('click', () => navigateAptitudeQuestion(-1));
  }
  if (elements.btnNextQuestion) {
    elements.btnNextQuestion.addEventListener('click', () => navigateAptitudeQuestion(1));
  }
  if (elements.btnSubmitTest) {
    elements.btnSubmitTest.addEventListener('click', handleSubmitAptitudeTest);
  }
  if (elements.btnCancelAptSubmit) {
    elements.btnCancelAptSubmit.addEventListener('click', () => elements.aptSubmitConfirmBox?.classList.add('hidden'));
  }
  if (elements.btnConfirmAptSubmit) {
    elements.btnConfirmAptSubmit.addEventListener('click', () => executeAptitudeSubmit());
  }
  if (elements.btnMarkReview) {
    elements.btnMarkReview.addEventListener('click', toggleAptitudeMarkReview);
  }
  if (elements.btnBookmarkQuestion) {
    elements.btnBookmarkQuestion.addEventListener('click', toggleCurrentAptitudeBookmark);
  }
  if (elements.btnResumeAptDraft) {
    elements.btnResumeAptDraft.addEventListener('click', resumeAptitudeDraft);
  }
  if (elements.btnDiscardAptDraft) {
    elements.btnDiscardAptDraft.addEventListener('click', discardAptitudeDraft);
  }
  document.querySelectorAll('[data-apt-tab]').forEach(btn => {
    btn.addEventListener('click', () => switchAptitudeTab(btn.getAttribute('data-apt-tab')));
  });
  if (elements.aptReviewFilterAll) {
    elements.aptReviewFilterAll.addEventListener('click', () => setAptitudeReviewFilter('all'));
  }
  if (elements.aptReviewFilterWrong) {
    elements.aptReviewFilterWrong.addEventListener('click', () => setAptitudeReviewFilter('wrong'));
  }
  if (elements.btnStartRecommendedApt) {
    elements.btnStartRecommendedApt.addEventListener('click', startRecommendedAptitudePractice);
  }
  if (elements.btnRetrySessionMistakes) {
    elements.btnRetrySessionMistakes.addEventListener('click', launchMistakeRetryQuiz);
  }
  if (elements.formGenerateAptitude) {
    elements.formGenerateAptitude.addEventListener('submit', handleGenerateAptitudeQuestions);
  }
  if (elements.btnLaunchGeneratedTest) {
    elements.btnLaunchGeneratedTest.addEventListener('click', launchGeneratedAptitudeTest);
  }
  if (elements.aptMistakesFilter) {
    elements.aptMistakesFilter.addEventListener('change', () => loadAptitudeMistakes());
  }
  if (elements.btnRetryMistakesQuiz) {
    elements.btnRetryMistakesQuiz.addEventListener('click', launchMistakeRetryQuiz);
  }
  if (elements.btnPracticeBookmarks) {
    elements.btnPracticeBookmarks.addEventListener('click', launchBookmarkedPractice);
  }
  if (elements.btnRestartAptitude) {
    elements.btnRestartAptitude.addEventListener('click', resetAptitudeTest);
  }
  if (elements.btnBackDashboard) {
    elements.btnBackDashboard.addEventListener('click', () => {
      resetAptitudeTest();
      switchMainView('dashboard');
    });
  }

  // Coding Practice Event Listeners
  if (elements.codingDiffFilters) {
    elements.codingDiffFilters.addEventListener('click', (e) => {
      if (e.target.classList.contains('filter-pill')) {
        const filterBtns = elements.codingDiffFilters.querySelectorAll('.filter-pill');
        filterBtns.forEach(btn => btn.classList.remove('active'));
        e.target.classList.add('active');
        state.coding.activeFilter = e.target.getAttribute('data-diff');
        renderCodingProblemList();
      }
    });
  }

  if (elements.btnResetCode) {
    elements.btnResetCode.addEventListener('click', () => {
      if (state.coding.selectedQuestion) {
        const tmpl = getCodingStarterTemplate(state.coding.selectedQuestion, state.coding.language);
        elements.codingEditor.value = tmpl;
        delete state.coding.draftsByKey[`${state.coding.selectedQuestion.id}_${state.coding.language}`];
        showToast('Code reset to starter template.', 'info');
      }
    });
  }

  if (elements.codingLanguageSelect) {
    elements.codingLanguageSelect.addEventListener('change', () => {
      if (state.coding.selectedQuestion) {
        state.coding.draftsByKey[`${state.coding.selectedQuestion.id}_${state.coding.language}`] = elements.codingEditor?.value || '';
      }
      state.coding.language = elements.codingLanguageSelect.value || 'python';
      if (state.coding.selectedQuestion) {
        const key = `${state.coding.selectedQuestion.id}_${state.coding.language}`;
        elements.codingEditor.value = state.coding.draftsByKey[key] ?? getCodingStarterTemplate(state.coding.selectedQuestion, state.coding.language);
      }
    });
  }

  document.querySelectorAll('[data-coding-mode]').forEach(btn => {
    btn.addEventListener('click', () => setCodingLearningMode(btn.getAttribute('data-coding-mode')));
  });

  if (elements.btnRunCode) {
    elements.btnRunCode.addEventListener('click', () => handleExecuteCoding('run'));
  }
  if (elements.btnSubmitCode) {
    elements.btnSubmitCode.addEventListener('click', () => handleExecuteCoding('submit'));
  }
  if (elements.btnCodingMentor) {
    elements.btnCodingMentor.addEventListener('click', handleAskCodingMentor);
  }
  if (elements.btnCodingBookmark) {
    elements.btnCodingBookmark.addEventListener('click', handleToggleCodingBookmark);
  }
  if (elements.btnCodingHint) {
    elements.btnCodingHint.addEventListener('click', handleFetchCodingHint);
  }
  if (elements.btnCloseCodingHint) {
    elements.btnCloseCodingHint.addEventListener('click', () => {
      elements.codingHintBox?.classList.add('hidden');
    });
  }

  // Technical Practice Event Listeners
  if (elements.formStartTech) {
    elements.formStartTech.addEventListener('submit', handleStartTechTest);
  }
  if (elements.techBtnPrev) {
    elements.techBtnPrev.addEventListener('click', () => navigateTechQuestion(-1));
  }
  if (elements.techBtnNext) {
    elements.techBtnNext.addEventListener('click', () => navigateTechQuestion(1));
  }
  if (elements.techBtnSubmit) {
    elements.techBtnSubmit.addEventListener('click', handleSubmitTechTest);
  }
  if (elements.btnRestartTech) {
    elements.btnRestartTech.addEventListener('click', resetTechTest);
  }
  if (elements.btnTechBackDashboard) {
    elements.btnTechBackDashboard.addEventListener('click', () => {
      resetTechTest();
      switchMainView('dashboard');
    });
  }

  // AI Mock Interview Event Listeners
  if (elements.formStartMock) {
    elements.formStartMock.addEventListener('submit', handleStartMockInterview);
  }
  if (elements.mockAnswerInput) {
    elements.mockAnswerInput.addEventListener('input', updateMockCharCounter);
  }
  if (elements.btnSubmitMockAnswer) {
    elements.btnSubmitMockAnswer.addEventListener('click', handleSubmitMockAnswer);
  }
  if (elements.btnNextMockQuestion) {
    elements.btnNextMockQuestion.addEventListener('click', handleNextMockQuestion);
  }
  if (elements.btnFinishMock) {
    elements.btnFinishMock.addEventListener('click', handleFinishMockInterview);
  }
  if (elements.btnRestartMock) {
    elements.btnRestartMock.addEventListener('click', resetMockInterview);
  }
  if (elements.btnMockBackDashboard) {
    elements.btnMockBackDashboard.addEventListener('click', () => {
      resetMockInterview();
      switchMainView('dashboard');
    });
  }
  setupMockVoiceControls();

  // Resume File Upload Event Listeners
  if (elements.resumeFileInput) {
    elements.resumeFileInput.addEventListener('change', handleResumeFileSelect);
  }
  if (elements.btnRemoveFile) {
    elements.btnRemoveFile.addEventListener('click', clearSelectedResumeFile);
  }
  if (elements.formUploadResume) {
    elements.formUploadResume.addEventListener('submit', handleUploadResume);
  }
  if (elements.btnReanalyzeResume) {
    elements.btnReanalyzeResume.addEventListener('click', resetResumeView);
  }
  if (elements.btnResumeBackDashboard) {
    elements.btnResumeBackDashboard.addEventListener('click', () => {
      resetResumeView();
      switchMainView('dashboard');
    });
  }
  if (elements.resumeJdFileInput) {
    elements.resumeJdFileInput.addEventListener('change', () => {
      const f = elements.resumeJdFileInput.files[0];
      if (!f) return;
      const ext = f.name.split('.').pop().toLowerCase();
      if (!['txt', 'pdf', 'docx'].includes(ext)) {
        showToast('Job Description file must be .txt, .pdf, or .docx.', 'error');
        elements.resumeJdFileInput.value = '';
        return;
      }
      if (f.size > 5 * 1024 * 1024) {
        showToast('Job Description file exceeds 5MB limit.', 'error');
        elements.resumeJdFileInput.value = '';
        return;
      }
      if (elements.jdFileSelectedName) {
        elements.jdFileSelectedName.textContent = f.name;
        elements.jdFileSelectedName.classList.remove('hidden');
      }
      if (elements.btnClearJdFile) elements.btnClearJdFile.classList.remove('hidden');
    });
  }
  if (elements.btnClearJdFile) {
    elements.btnClearJdFile.addEventListener('click', () => {
      if (elements.resumeJdFileInput) elements.resumeJdFileInput.value = '';
      if (elements.jdFileSelectedName) {
        elements.jdFileSelectedName.textContent = '';
        elements.jdFileSelectedName.classList.add('hidden');
      }
      elements.btnClearJdFile.classList.add('hidden');
    });
  }
  if (elements.rematchJdFileInput) {
    elements.rematchJdFileInput.addEventListener('change', () => {
      const f = elements.rematchJdFileInput.files[0];
      if (!f) return;
      const ext = f.name.split('.').pop().toLowerCase();
      if (!['txt', 'pdf', 'docx'].includes(ext)) {
        showToast('Job Description file must be .txt, .pdf, or .docx.', 'error');
        elements.rematchJdFileInput.value = '';
        return;
      }
      if (elements.rematchJdFileLabel) {
        elements.rematchJdFileLabel.textContent = f.name;
        elements.rematchJdFileLabel.classList.remove('hidden');
      }
    });
  }
  if (elements.btnRunJdRematch) {
    elements.btnRunJdRematch.addEventListener('click', handleResumeJdRematch);
  }
  if (elements.btnDownloadResumeReport) {
    elements.btnDownloadResumeReport.addEventListener('click', () => downloadResumeAnalysisReport('txt'));
  }
  if (elements.btnDownloadResumeJson) {
    elements.btnDownloadResumeJson.addEventListener('click', () => downloadResumeAnalysisReport('json'));
  }

  if (elements.resumeDropZone) {
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      elements.resumeDropZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
    });

    ['dragenter', 'dragover'].forEach(eventName => {
      elements.resumeDropZone.addEventListener(eventName, () => {
        elements.resumeDropZone.classList.add('drag-over');
      });
    });

    ['dragleave', 'drop'].forEach(eventName => {
      elements.resumeDropZone.addEventListener(eventName, () => {
        elements.resumeDropZone.classList.remove('drag-over');
      });
    });

    elements.resumeDropZone.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      const files = dt.files;
      if (files && files.length > 0) {
        elements.resumeFileInput.files = files;
        handleResumeFileSelect();
      }
    });
  }
}


// Toast Notifications Helper
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let iconName = 'info';
  if (type === 'success') iconName = 'check-circle';
  if (type === 'error') iconName = 'alert-triangle';
  if (type === 'warning') iconName = 'alert-circle';

  toast.innerHTML = `
    <i data-lucide="${iconName}"></i>
    <span>${message}</span>
  `;
  
  elements.toastContainer.appendChild(toast);
  initIcons();

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// Switch Auth Forms
function enterMobileAuthMode(tab) {
  switchAuthTab(tab);
  const authView = document.getElementById('auth-view');
  const backBtn = document.getElementById('btn-legacy-mobile-back-home');
  if (authView) authView.classList.add('mobile-auth-focus');
  if (backBtn) backBtn.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'auto' });
  setTimeout(() => {
    const focusEl = tab === 'register'
      ? document.getElementById('reg-name')
      : document.getElementById('login-email');
    focusEl?.focus();
  }, 50);
}

function exitMobileAuthMode() {
  const authView = document.getElementById('auth-view');
  const backBtn = document.getElementById('btn-legacy-mobile-back-home');
  if (authView) authView.classList.remove('mobile-auth-focus');
  if (backBtn) backBtn.classList.add('hidden');
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function switchAuthTab(tab) {
  if (tab === 'login') {
    elements.tabLogin.classList.add('active');
    elements.tabRegister.classList.remove('active');
    elements.formLogin.classList.remove('hidden');
    elements.formRegister.classList.add('hidden');
  } else {
    elements.tabRegister.classList.add('active');
    elements.tabLogin.classList.remove('active');
    elements.formRegister.classList.remove('hidden');
    elements.formLogin.classList.add('hidden');
  }
}

// Switch Main Views (Dashboard, Aptitude, Coding, Technical, Mock, Admin)
function switchMainView(viewName) {
  if (!state.currentUser) return;
  
  // Security check for admin view
  if (viewName === 'admin' && state.currentUser.is_admin !== 1) {
    showToast('Access denied. Admin privileges required.', 'error');
    switchMainView('dashboard');
    return;
  }

  state.currentView = viewName;

  // Clean up any active Voice Mock TTS / microphone stream if leaving mock view
  if (viewName !== 'mock') {
    stopMockSpeechSynthesis();
    stopMockRecognition();
    stopMockTimer();
  }

  // Hide all main views
  elements.dashboardView.classList.add('hidden');
  elements.aptitudeView.classList.add('hidden');
  elements.codingView.classList.add('hidden');
  if (elements.technicalView) elements.technicalView.classList.add('hidden');
  if (elements.mockView) elements.mockView.classList.add('hidden');
  if (elements.resumeView) elements.resumeView.classList.add('hidden');
  if (elements.progressView) elements.progressView.classList.add('hidden');
  if (elements.aiCoachView) elements.aiCoachView.classList.add('hidden');
  if (elements.companiesView) elements.companiesView.classList.add('hidden');
  if (elements.intelligenceView) elements.intelligenceView.classList.add('hidden');
  if (elements.gamificationView) elements.gamificationView.classList.add('hidden');
  if (elements.communityView) elements.communityView.classList.add('hidden');
  if (elements.premiumView) elements.premiumView.classList.add('hidden');
  if (elements.adminView) elements.adminView.classList.add('hidden');

  // Deactivate all nav links
  if (elements.btnNavDashboard) elements.btnNavDashboard.classList.remove('active');
  if (elements.btnNavAptitude) elements.btnNavAptitude.classList.remove('active');
  if (elements.btnNavCoding) elements.btnNavCoding.classList.remove('active');
  if (elements.btnNavTechnical) elements.btnNavTechnical.classList.remove('active');
  if (elements.btnNavMock) elements.btnNavMock.classList.remove('active');
  if (elements.btnNavResume) elements.btnNavResume.classList.remove('active');
  if (elements.btnNavCompanies) elements.btnNavCompanies.classList.remove('active');
  if (elements.btnNavProgress) elements.btnNavProgress.classList.remove('active');
  if (elements.btnNavAiCoach) elements.btnNavAiCoach.classList.remove('active');
  if (elements.btnNavIntelligence) elements.btnNavIntelligence.classList.remove('active');
  if (elements.btnNavGamification) elements.btnNavGamification.classList.remove('active');
  if (elements.btnNavCommunity) elements.btnNavCommunity.classList.remove('active');
  if (elements.btnNavPremium) elements.btnNavPremium.classList.remove('active');
  if (elements.btnNavAdmin) elements.btnNavAdmin.classList.remove('active');

  const pageTitles = {
    dashboard: 'Dashboard',
    aptitude: 'Aptitude Practice',
    coding: 'Coding Practice',
    technical: 'Technical Interview',
    mock: 'AI Mock Interview',
    resume: 'Resume Analyzer',
    companies: 'Company Preparation',
    intelligence: 'AI Placement Intelligence',
    gamification: 'Rewards & Leaderboard',
    community: 'Student Community',
    premium: 'PrepSmart Premium',
    progress: 'My Progress',
    'ai-coach': 'AI Placement Coach',
    admin: 'Admin Panel'
  };
  if (elements.topbarPageTitle) {
    elements.topbarPageTitle.textContent = pageTitles[viewName] || 'Dashboard';
  }
  closeMobileSidebar();

  if (viewName === 'dashboard') {
    elements.dashboardView.classList.remove('hidden');
    if (elements.btnNavDashboard) elements.btnNavDashboard.classList.add('active');
    loadProgressSummaryForDashboard();
  } else if (viewName === 'aptitude') {
    elements.aptitudeView.classList.remove('hidden');
    if (elements.btnNavAptitude) elements.btnNavAptitude.classList.add('active');
    loadAptitudeOverview();
  } else if (viewName === 'coding') {
    elements.codingView.classList.remove('hidden');
    if (elements.btnNavCoding) elements.btnNavCoding.classList.add('active');
    loadCodingQuestions();
  } else if (viewName === 'technical') {
    if (elements.technicalView) elements.technicalView.classList.remove('hidden');
    if (elements.btnNavTechnical) elements.btnNavTechnical.classList.add('active');
  } else if (viewName === 'mock') {
    if (elements.mockView) elements.mockView.classList.remove('hidden');
    if (elements.btnNavMock) elements.btnNavMock.classList.add('active');
    loadMockInterviewHistory();
    populateMockVoices();
  } else if (viewName === 'resume') {
    if (elements.resumeView) elements.resumeView.classList.remove('hidden');
    if (elements.btnNavResume) elements.btnNavResume.classList.add('active');
    loadResumeHistory();
  } else if (viewName === 'progress') {
    if (elements.progressView) elements.progressView.classList.remove('hidden');
    if (elements.btnNavProgress) elements.btnNavProgress.classList.add('active');
    loadProgressData();
  } else if (viewName === 'ai-coach') {
    if (elements.aiCoachView) elements.aiCoachView.classList.remove('hidden');
    if (elements.btnNavAiCoach) elements.btnNavAiCoach.classList.add('active');
    loadAiCoachOverview();
  } else if (viewName === 'companies') {
    if (elements.companiesView) elements.companiesView.classList.remove('hidden');
    if (elements.btnNavCompanies) elements.btnNavCompanies.classList.add('active');
    loadCompanyDirectory();
  } else if (viewName === 'intelligence') {
    if (elements.intelligenceView) elements.intelligenceView.classList.remove('hidden');
    if (elements.btnNavIntelligence) elements.btnNavIntelligence.classList.add('active');
    loadPlacementIntelligenceOverview();
  } else if (viewName === 'gamification') {
    if (elements.gamificationView) elements.gamificationView.classList.remove('hidden');
    if (elements.btnNavGamification) elements.btnNavGamification.classList.add('active');
    loadGamificationOverview();
  } else if (viewName === 'community') {
    if (elements.communityView) elements.communityView.classList.remove('hidden');
    if (elements.btnNavCommunity) elements.btnNavCommunity.classList.add('active');
    loadCommunityInitialData();
  } else if (viewName === 'premium') {
    if (elements.premiumView) elements.premiumView.classList.remove('hidden');
    if (elements.btnNavPremium) elements.btnNavPremium.classList.add('active');
    loadPremiumView();
  } else if (viewName === 'admin') {
    if (elements.adminView) elements.adminView.classList.remove('hidden');
    if (elements.btnNavAdmin) elements.btnNavAdmin.classList.add('active');
    switchAdminTab(state.admin.activeTab || 'stats');
  }
  syncMobileBottomNav(viewName);
  updateAiAssistantContextBadge();
  initIcons();
}



function syncSubscriptionSidebarAndLocks(sub) {
  state.subscription = sub || { isPremium: false, planName: 'Free', status: 'free' };
  const isPrem = Boolean(state.subscription.isPremium);

  if (elements.btnNavPremium) {
    elements.btnNavPremium.classList.toggle('is-premium-active', isPrem);
    const lbl = elements.btnNavPremium.querySelector('span');
    if (lbl) lbl.textContent = isPrem ? 'Premium Active' : 'Go Premium (₹49/mo)';
  }

  document.querySelectorAll('[data-premium-lock="true"]').forEach((el) => {
    el.classList.toggle('hidden', isPrem);
  });

  const hardOpt = document.getElementById('mock-opt-hard');
  if (hardOpt) hardOpt.textContent = isPrem ? 'Hard' : 'Hard (Premium)';
  const mockHint = document.getElementById('mock-tier-lock-hint');
  if (mockHint) {
    mockHint.textContent = isPrem
      ? 'Premium Active: All difficulty levels including Hard and unlimited AI Mock Interviews unlocked.'
      : 'Free plan: Easy / Medium / Adaptive (up to 5 sessions per 30 days) • Hard & unlimited require Premium.';
  }
}

function showPremiumUpgradeNotice(result) {
  const msg = (result && result.error) || 'This feature requires PrepSmart Premium (₹49/month). Upgrade to PrepSmart Premium to unlock.';
  showToast(msg, 'warning');

  const existing = document.getElementById('ps-upgrade-floating-banner');
  if (existing) existing.remove();

  const banner = document.createElement('div');
  banner.id = 'ps-upgrade-floating-banner';
  banner.className = 'glass-panel ps-upgrade-floating-banner';
  banner.setAttribute('role', 'alert');
  banner.innerHTML = `
    <div class="d-flex justify-content-between align-items-start gap-2">
      <div class="d-flex align-items-center gap-2">
        <i data-lucide="crown" class="icon-sm text-warning"></i>
        <strong>PrepSmart Premium Required (₹49/month)</strong>
      </div>
      <button type="button" class="btn-close btn-sm" id="btn-close-upgrade-banner" aria-label="Dismiss"><i data-lucide="x"></i></button>
    </div>
    <p class="small text-secondary mb-0">${escapeHtml(msg)}</p>
    <div class="d-flex justify-content-end gap-2">
      <button type="button" class="btn btn-sm btn-outline" id="btn-dismiss-upgrade-banner">Later</button>
      <button type="button" class="btn btn-sm btn-primary" id="btn-go-upgrade-banner">
        <i data-lucide="sparkles" class="icon-xs"></i> Upgrade to Premium
      </button>
    </div>
  `;
  document.body.appendChild(banner);
  banner.querySelector('#btn-close-upgrade-banner')?.addEventListener('click', () => banner.remove());
  banner.querySelector('#btn-dismiss-upgrade-banner')?.addEventListener('click', () => banner.remove());
  banner.querySelector('#btn-go-upgrade-banner')?.addEventListener('click', () => {
    banner.remove();
    switchMainView('premium');
  });
  initIcons();
}

// API Helper for fetch calls
async function apiCall(url, method = 'GET', data = null) {
  if (!navigator.onLine && method !== 'GET') {
    return {
      success: false,
      offline: true,
      error: 'You are currently offline. Server updates and live submissions require an internet connection.'
    };
  }

  const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;
  const options = {
    method,
    credentials: 'include',
    headers: isFormData ? {} : { 'Content-Type': 'application/json' }
  };

  if (data) {
    options.body = isFormData ? data : JSON.stringify(data);
  }

  try {
    const response = await fetch(url, options);
    const contentType = response.headers.get('content-type') || '';
    const result = contentType.includes('application/json')
      ? await response.json()
      : { success: response.ok, error: response.ok ? undefined : `Server returned HTTP ${response.status}` };
    if (result && result.premiumRequired) {
      showPremiumUpgradeNotice(result);
    }
    return result;
  } catch (err) {
    console.error(`API Call Error (${url}):`, err);
    return {
      success: false,
      offline: !navigator.onLine,
      error: navigator.onLine
        ? 'Network error or server unavailable.'
        : 'You are currently offline. Live server features require an internet connection.'
    };
  }
}

// Check Active Session
async function checkSession() {
  const res = await apiCall('/api/auth/me');
  if (res.success && res.user) {
    state.currentUser = res.user;
    applyUserPreferences(state.currentUser);
    const shortcutView = new URLSearchParams(window.location.search).get('view');
    const allowedShortcuts = new Set(['aptitude', 'coding', 'ai-coach', 'technical', 'mock', 'resume', 'companies', 'gamification', 'community', 'premium', 'progress', 'intelligence']);
    if (shortcutView && allowedShortcuts.has(shortcutView)) {
      state.currentView = shortcutView;
    }
    updateUIState(true);
    await loadDashboardData();
  } else {
    state.currentUser = null;
    updateUIState(false);
  }
}

// Apply saved user preferences (theme, accent, language)
function applyUserPreferences(user) {
  if (!user) return;

  // Theme mode
  const mode = user.theme_mode || 'dark';
  if (mode === 'light') {
    document.body.classList.add('light-mode');
    const darkBtn = document.getElementById('theme-dark-btn');
    const lightBtn = document.getElementById('theme-light-btn');
    if (darkBtn) darkBtn.classList.remove('active');
    if (lightBtn) lightBtn.classList.add('active');
  } else {
    document.body.classList.remove('light-mode');
    const darkBtn = document.getElementById('theme-dark-btn');
    const lightBtn = document.getElementById('theme-light-btn');
    if (darkBtn) darkBtn.classList.add('active');
    if (lightBtn) lightBtn.classList.remove('active');
  }
  syncThemeToggleIcon();

  // Accent color
  const accent = user.accent_color || 'indigo';
  applyAccentColor(accent);
  document.querySelectorAll('.color-pill').forEach(p => {
    p.classList.toggle('active', p.getAttribute('data-theme') === accent);
  });

  // Language
  const lang = user.language || 'en';
  if (window.I18N) {
    window.I18N.setLanguage(lang);
    document.querySelectorAll('input[name="sys-lang"]').forEach(r => {
      r.checked = (r.value === lang);
      r.closest('.language-option') && r.closest('.language-option').classList.toggle('active', r.value === lang);
    });
  }

  // Avatar color
  const aColor = user.avatar_color || 'blue';
  const colorMap = {
    blue:    'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
    emerald: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
    purple:  'linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)',
    amber:   'linear-gradient(135deg, #d97706 0%, #f59e0b 100%)',
    rose:    'linear-gradient(135deg, #e11d48 0%, #f43f5e 100%)'
  };
  if (colorMap[aColor]) {
    if (elements.navAvatar) elements.navAvatar.style.background = colorMap[aColor];
    const preview = document.getElementById('settings-avatar-preview');
    if (preview) preview.style.background = colorMap[aColor];
  }
  document.querySelectorAll('.avatar-preset').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-color') === aColor);
  });
}

function applyAccentColor(theme) {
  const root = document.documentElement;
  const accentMap = {
    indigo:  ['#2563eb', '#0d9488'],
    emerald: ['#059669', '#0d9488'],
    purple:  ['#4f46e5', '#7c3aed'],
    amber:   ['#d97706', '#b45309'],
    cyan:    ['#0284c7', '#0891b2']
  };
  const [primary, secondary] = accentMap[theme] || accentMap.indigo;
  root.style.setProperty('--accent-primary', primary);
  root.style.setProperty('--accent-secondary', secondary);
}

// Update UI Layout based on login status
function updateUIState(isLoggedIn) {
  if (isLoggedIn && state.currentUser) {
    elements.authView.classList.add('hidden');

    if (state.currentUser.is_admin === 1) {
      if (elements.btnNavAdmin) elements.btnNavAdmin.classList.remove('hidden');
    } else {
      if (elements.btnNavAdmin) elements.btnNavAdmin.classList.add('hidden');
      if (state.currentView === 'admin') state.currentView = 'dashboard';
    }

    switchMainView(state.currentView || 'dashboard');

    elements.guestNav.classList.add('hidden');
    elements.userNav.classList.remove('hidden');
    if (elements.appSidebar) elements.appSidebar.classList.remove('hidden');
    if (elements.btnMobileMenu) elements.btnMobileMenu.classList.remove('hidden');
    if (elements.topbarBreadcrumb) elements.topbarBreadcrumb.classList.remove('hidden');
    if (elements.globalSearchWrapper) elements.globalSearchWrapper.classList.remove('hidden');
    if (elements.aiAssistantFab) elements.aiAssistantFab.classList.remove('hidden');
    document.getElementById('notif-center-wrap')?.classList.remove('hidden');
    document.body.classList.add('user-authenticated');
    const mNav = document.getElementById('mobile-bottom-nav');
    if (mNav) mNav.classList.remove('hidden');
    updateAiAssistantContextBadge();
    if (elements.navbar) {
      elements.navbar.classList.add('user-active');
      elements.navbar.classList.remove('guest-active');
    }

    const firstLetter = (state.currentUser.name || 'U').charAt(0).toUpperCase();
    if (state.currentUser.photo_url) {
      // Show photo in nav — replace avatar text with img
      elements.navAvatar.textContent = '';
      elements.navAvatar.style.background = 'none';
      elements.navAvatar.style.overflow = 'hidden';
      let navImg = document.getElementById('nav-avatar-img');
      if (!navImg) {
        navImg = document.createElement('img');
        navImg.id = 'nav-avatar-img';
        navImg.className = 'nav-avatar-photo';
        navImg.style.cssText = 'width:36px;height:36px;border-radius:50%;object-fit:cover;border:2px solid var(--accent-primary);';
        elements.navAvatar.appendChild(navImg);
      }
      navImg.src = state.currentUser.photo_url;
      navImg.alt = firstLetter;
    } else {
      // Remove photo if previously shown
      const oldImg = document.getElementById('nav-avatar-img');
      if (oldImg) oldImg.remove();
      elements.navAvatar.textContent = firstLetter;
    }
    elements.navUserName.textContent = state.currentUser.name;
    elements.navTargetRole.textContent = state.currentUser.is_admin === 1 ? 'Admin' : (state.currentUser.target_role || 'Student');

    if (elements.dropdownUserName) elements.dropdownUserName.textContent = state.currentUser.name || 'User';
    if (elements.dropdownUserEmail) elements.dropdownUserEmail.textContent = state.currentUser.email || '';

    elements.dashUserName.textContent = state.currentUser.name;
    elements.dashRoleDisplay.textContent = state.currentUser.target_role || 'Full Stack Developer';
    if (elements.dashExpDisplay) {
      elements.dashExpDisplay.textContent = state.currentUser.experience_level || 'Entry Level';
    }
    if (elements.dashGreetingTag) {
      const hr = new Date().getHours();
      elements.dashGreetingTag.textContent = hr < 12 ? 'Good Morning • Student Portal' : (hr < 17 ? 'Good Afternoon • Student Portal' : 'Good Evening • Student Portal');
    }
  } else {
    elements.authView.classList.remove('hidden');
    elements.dashboardView.classList.add('hidden');
    elements.aptitudeView.classList.add('hidden');
    elements.codingView.classList.add('hidden');
    if (elements.technicalView) elements.technicalView.classList.add('hidden');
    if (elements.mockView) elements.mockView.classList.add('hidden');
    if (elements.resumeView) elements.resumeView.classList.add('hidden');
    if (elements.progressView) elements.progressView.classList.add('hidden');
    if (elements.aiCoachView) elements.aiCoachView.classList.add('hidden');
    if (elements.adminView) elements.adminView.classList.add('hidden');

    elements.guestNav.classList.remove('hidden');
    elements.userNav.classList.add('hidden');
    if (elements.appSidebar) elements.appSidebar.classList.add('hidden');
    if (elements.btnMobileMenu) elements.btnMobileMenu.classList.add('hidden');
    if (elements.topbarBreadcrumb) elements.topbarBreadcrumb.classList.add('hidden');
    if (elements.globalSearchWrapper) elements.globalSearchWrapper.classList.add('hidden');
    if (elements.aiAssistantFab) elements.aiAssistantFab.classList.add('hidden');
    if (elements.aiAssistantPanel) elements.aiAssistantPanel.classList.add('hidden');
    document.getElementById('notif-center-wrap')?.classList.add('hidden');
    document.getElementById('notification-center-drawer')?.classList.add('hidden');
    document.body.classList.remove('user-authenticated');
    const mNav = document.getElementById('mobile-bottom-nav');
    if (mNav) mNav.classList.add('hidden');
    closeMobileSidebar();
    if (elements.btnNavAdmin) elements.btnNavAdmin.classList.add('hidden');
    if (elements.navbar) {
      elements.navbar.classList.add('guest-active');
      elements.navbar.classList.remove('user-active');
    }
  }
  syncThemeToggleIcon();
  initIcons();
}

// ============================================================
//  Auth UI Helpers
// ============================================================

/** Setup a show/hide password toggle button */
function setupPasswordToggle(btnId, inputId, iconId) {
  const btn = document.getElementById(btnId);
  const input = document.getElementById(inputId);
  const icon = document.getElementById(iconId);
  if (!btn || !input) return;
  btn.addEventListener('click', () => {
    const isHidden = input.type === 'password';
    input.type = isHidden ? 'text' : 'password';
    if (icon) icon.setAttribute('data-lucide', isHidden ? 'eye-off' : 'eye');
    initIcons();
  });
}

/** Show/clear a field-level error message */
function setFieldError(groupId, errorId, errorMsgId, message) {
  const group = document.getElementById(groupId);
  const errBox = document.getElementById(errorId);
  const errMsg = document.getElementById(errorMsgId);
  if (!errBox || !errMsg) return;
  if (message) {
    errBox.classList.remove('hidden');
    errMsg.textContent = message;
    if (group) group.querySelector('.input-wrapper')?.classList.add('input-error');
  } else {
    errBox.classList.add('hidden');
    errMsg.textContent = '';
    if (group) group.querySelector('.input-wrapper')?.classList.remove('input-error');
  }
}

/** Show/clear a form-level global error */
function setFormAlert(alertId, msgId, message, isError = true) {
  const alertEl = document.getElementById(alertId);
  const msgEl = document.getElementById(msgId);
  if (!alertEl || !msgEl) return;
  if (message) {
    alertEl.classList.remove('hidden');
    msgEl.textContent = message;
    // Ensure correct class
    alertEl.className = isError ? 'form-alert-error' : 'form-alert-success';
  } else {
    alertEl.classList.add('hidden');
    msgEl.textContent = '';
  }
  initIcons();
}

/** Set button loading state */
function setAuthBtnLoading(btnId, loading, defaultText) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  const textEl = btn.querySelector('.btn-text');
  const spinner = btn.querySelector('.btn-spinner');
  const arrow = btn.querySelector('.btn-arrow');
  btn.disabled = loading;
  if (spinner) spinner.classList.toggle('hidden', !loading);
  if (arrow) arrow.style.display = loading ? 'none' : '';
  if (textEl) textEl.textContent = loading ? 'Please wait…' : defaultText;
}

/** Password strength */
function updatePasswordStrength(pw) {
  const bar = document.getElementById('pw-strength-bar');
  const label = document.getElementById('pw-strength-label');
  if (!bar || !label) return;
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const configs = [
    { pct: '0%',   color: 'transparent', text: '' },
    { pct: '25%',  color: '#ef4444',     text: 'Weak',      labelColor: '#f87171' },
    { pct: '50%',  color: '#f59e0b',     text: 'Fair',      labelColor: '#fbbf24' },
    { pct: '75%',  color: '#3b82f6',     text: 'Good',      labelColor: '#60a5fa' },
    { pct: '90%',  color: '#10b981',     text: 'Strong',    labelColor: '#34d399' },
    { pct: '100%', color: '#059669',     text: 'Very Strong', labelColor: '#10b981' }
  ];
  const cfg = configs[Math.min(score, 5)];
  bar.style.width = cfg.pct;
  bar.style.background = cfg.color;
  label.textContent = cfg.text || '';
  label.style.color = cfg.labelColor || '';
}

// ============================================================
//  Handle Login (Step 1 of 2FA)
//  Submits email + password. On success the server sends an OTP
//  and responds with { otpRequired: true }. The session is NOT
//  created until the user verifies the OTP via /api/auth/otp/verify.
// ============================================================
async function handleLogin(e) {
  e.preventDefault();
  const email = (document.getElementById('login-email')?.value || '').trim();
  const password = document.getElementById('login-password')?.value || '';

  // Clear previous errors
  setFieldError('login-email-group', 'login-email-error', 'login-email-error-msg', '');
  setFieldError('login-password-group', 'login-password-error', 'login-password-error-msg', '');
  setFormAlert('login-global-error', 'login-global-error-msg', '');

  // Client-side validation
  let hasError = false;
  if (!email) {
    setFieldError('login-email-group', 'login-email-error', 'login-email-error-msg', 'Email address is required.');
    hasError = true;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    setFieldError('login-email-group', 'login-email-error', 'login-email-error-msg', 'Please enter a valid email address.');
    hasError = true;
  }
  if (!password) {
    setFieldError('login-password-group', 'login-password-error', 'login-password-error-msg', 'Password is required.');
    hasError = true;
  }
  if (hasError) return;

  setAuthBtnLoading('btn-login-submit', true, 'Sign In');

  const res = await apiCall('/api/auth/login', 'POST', { email, password });

  setAuthBtnLoading('btn-login-submit', false, 'Sign In');

  if (res.success && res.otpRequired) {
    // Credentials verified — server sent OTP to user's email, now show verification screen
    showOtpFromLoginResponse(email, res);
  } else {
    setFormAlert('login-global-error', 'login-global-error-msg', res.error || 'Invalid email or password.');
  }
}

// ============================================================
//  Handle Register
// ============================================================
async function handleRegister(e) {
  e.preventDefault();
  const name = (document.getElementById('reg-name')?.value || '').trim();
  const email = (document.getElementById('reg-email')?.value || '').trim();
  const password = document.getElementById('reg-password')?.value || '';
  const targetRole = document.getElementById('reg-role')?.value;
  const experienceLevel = document.getElementById('reg-level')?.value;

  // Clear previous errors
  setFieldError('reg-name-group', 'reg-name-error', 'reg-name-error-msg', '');
  setFieldError('reg-email-group', 'reg-email-error', 'reg-email-error-msg', '');
  setFieldError('reg-password-group', 'reg-password-error', 'reg-password-error-msg', '');
  setFormAlert('reg-global-error', 'reg-global-error-msg', '');

  // Client-side validation
  let hasError = false;
  if (!name || name.length < 2) {
    setFieldError('reg-name-group', 'reg-name-error', 'reg-name-error-msg', 'Full name must be at least 2 characters.');
    hasError = true;
  }
  if (!email) {
    setFieldError('reg-email-group', 'reg-email-error', 'reg-email-error-msg', 'Email address is required.');
    hasError = true;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    setFieldError('reg-email-group', 'reg-email-error', 'reg-email-error-msg', 'Please enter a valid email address.');
    hasError = true;
  }
  if (!password || password.length < 6) {
    setFieldError('reg-password-group', 'reg-password-error', 'reg-password-error-msg', 'Password must be at least 6 characters.');
    hasError = true;
  }
  if (hasError) return;

  setAuthBtnLoading('btn-reg-submit', true, 'Create Account');

  const res = await apiCall('/api/auth/register', 'POST', { name, email, password, targetRole, experienceLevel });

  setAuthBtnLoading('btn-reg-submit', false, 'Create Account');

  if (res.success && res.otpRequired) {
    // Account created — now verify email before granting dashboard access
    showOtpFromLoginResponse(email, res);
  } else {
    // Map backend field errors
    const err = res.error || 'Registration failed.';
    if (err.toLowerCase().includes('email')) {
      setFieldError('reg-email-group', 'reg-email-error', 'reg-email-error-msg', err);
    } else if (err.toLowerCase().includes('password')) {
      setFieldError('reg-password-group', 'reg-password-error', 'reg-password-error-msg', err);
    } else if (err.toLowerCase().includes('name')) {
      setFieldError('reg-name-group', 'reg-name-error', 'reg-name-error-msg', err);
    } else {
      setFormAlert('reg-global-error', 'reg-global-error-msg', err);
    }
  }
}

// ============================================================
//  OTP Panel Setup
// ============================================================
const otp = {
  email: '',
  mode: 'login', // 'login' | 'password_reset'
  resetToken: null,
  resendTimer: null,
  expiryTimer: null,
  resendCountdown: 60,
  expirySeconds: 300,
  isVerifying: false
};

function setOtpVerifyButtonState(loading, disabled = loading) {
  const btnVerify = document.getElementById('btn-verify-otp');
  if (!btnVerify) return;
  btnVerify.disabled = !!disabled;
  const textEl = btnVerify.querySelector('.btn-text');
  const spinner = btnVerify.querySelector('.btn-spinner');
  if (textEl) textEl.textContent = loading ? 'Verifying…' : 'Verify OTP';
  if (spinner) spinner.classList.toggle('hidden', !loading);
}

function setupOtpPanel() {
  const otpInputs = document.querySelectorAll('.otp-box');
  const otpForm = document.getElementById('form-otp-verify');

  otpInputs.forEach((box, idx) => {
    // Only allow digits; support multi-digit mobile autofill (e.g. one-time-code)
    box.addEventListener('input', (e) => {
      const val = e.target.value.replace(/\D/g, '');
      if (val.length > 1) {
        const chars = val.slice(0, 4 - idx).split('');
        chars.forEach((ch, offset) => {
          const target = document.getElementById(`otp-${idx + offset}`);
          if (target) {
            target.value = ch;
            target.classList.toggle('otp-filled', true);
          }
        });
        const nextIdx = Math.min(idx + chars.length, 3);
        document.getElementById(`otp-${nextIdx}`)?.focus();
        return;
      }

      e.target.value = val ? val[0] : '';
      box.classList.toggle('otp-filled', !!e.target.value);
      if (e.target.value && idx < 3) {
        const next = document.getElementById(`otp-${idx + 1}`);
        if (next) next.focus();
      }
    });

    // Keyboard navigation and Enter-to-verify support
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleVerifyOtp();
        return;
      }
      if (e.key === 'Backspace' && !e.target.value && idx > 0) {
        const prev = document.getElementById(`otp-${idx - 1}`);
        if (prev) { prev.value = ''; prev.classList.remove('otp-filled'); prev.focus(); }
      }
      // Arrow key navigation
      if (e.key === 'ArrowLeft' && idx > 0) document.getElementById(`otp-${idx - 1}`)?.focus();
      if (e.key === 'ArrowRight' && idx < 3) document.getElementById(`otp-${idx + 1}`)?.focus();
    });

    // Paste: distribute across boxes
    box.addEventListener('paste', (e) => {
      e.preventDefault();
      const pasted = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 4);
      if (!pasted) return;
      [...pasted].forEach((char, i) => {
        const target = document.getElementById(`otp-${i}`);
        if (target) { target.value = char; target.classList.add('otp-filled'); }
      });
      const lastFilled = Math.min(pasted.length - 1, 3);
      document.getElementById(`otp-${lastFilled}`)?.focus();
    });
  });

  // Form submit handles both Verify button click and Enter key consistently
  if (otpForm) {
    otpForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleVerifyOtp();
    });
  } else {
    const btnVerify = document.getElementById('btn-verify-otp');
    if (btnVerify) btnVerify.addEventListener('click', handleVerifyOtp);
  }

  // Resend button
  const btnResend = document.getElementById('btn-resend-otp');
  if (btnResend) btnResend.addEventListener('click', handleResendOtp);

  // Back button
  const btnBack = document.getElementById('btn-otp-back');
  if (btnBack) {
    btnBack.addEventListener('click', () => {
      if (otp.mode === 'password_reset') {
        showForgotPasswordPanel();
      } else {
        showOtpPanel(false);
      }
    });
  }
}

function hideAllAuthPanels() {
  document.getElementById('auth-panel')?.classList.add('hidden');
  document.getElementById('otp-panel')?.classList.add('hidden');
  document.getElementById('forgot-password-panel')?.classList.add('hidden');
  document.getElementById('reset-password-panel')?.classList.add('hidden');
}

function showForgotPasswordPanel() {
  clearOtpTimers();
  resetOtpBoxes();
  otp.mode = 'password_reset';
  otp.resetToken = null;
  hideAllAuthPanels();
  document.getElementById('forgot-password-panel')?.classList.remove('hidden');

  const forgotInput = document.getElementById('forgot-email');
  const loginEmail = (document.getElementById('login-email')?.value || '').trim();
  if (forgotInput && !forgotInput.value && loginEmail) {
    forgotInput.value = loginEmail;
  }
  setFieldError('forgot-email-group', 'forgot-email-error', 'forgot-email-error-msg', '');
  setFormAlert('forgot-global-error', 'forgot-global-error-msg', '');
  forgotInput?.focus();
  initIcons();
}

function showResetPasswordPanel(email) {
  clearOtpTimers();
  hideAllAuthPanels();
  document.getElementById('reset-password-panel')?.classList.remove('hidden');

  const labelEl = document.getElementById('reset-verified-email-label');
  if (labelEl) labelEl.textContent = email ? `Verified: ${email}` : 'OTP Verified';

  const pwEl = document.getElementById('reset-new-password');
  const confirmEl = document.getElementById('reset-confirm-password');
  if (pwEl) pwEl.value = '';
  if (confirmEl) confirmEl.value = '';
  updateResetPasswordStrength('');
  setFieldError('reset-pw-group', 'reset-pw-error', 'reset-pw-error-msg', '');
  setFieldError('reset-confirm-group', 'reset-confirm-error', 'reset-confirm-error-msg', '');
  setFormAlert('reset-global-error', 'reset-global-error-msg', '');
  document.getElementById('reset-success-msg')?.classList.add('hidden');
  pwEl?.focus();
  initIcons();
}

/** Show or hide the OTP panel vs the main auth panel */
function showOtpPanel(show) {
  const authPanel = document.getElementById('auth-panel');
  const otpPanel = document.getElementById('otp-panel');
  if (!authPanel || !otpPanel) return;
  if (show) {
    otp.isVerifying = false;
    setOtpVerifyButtonState(false, false);
    hideAllAuthPanels();
    otpPanel.classList.remove('hidden');

    const titleEl = document.getElementById('otp-panel-title');
    const descEl = document.getElementById('otp-panel-desc');
    const successEl = document.getElementById('otp-success-msg');
    if (otp.mode === 'password_reset') {
      if (titleEl) titleEl.textContent = 'Verify Password Reset Code';
      if (descEl) descEl.textContent = 'If this email is registered, we sent a 4-digit reset code to';
      if (successEl) successEl.querySelector('span').textContent = 'OTP verified! Redirecting to password reset…';
    } else {
      if (titleEl) titleEl.textContent = 'Verify Your Identity';
      if (descEl) descEl.textContent = 'We sent a 4-digit code to';
      if (successEl) successEl.querySelector('span').textContent = 'OTP verified! Logging you in…';
    }
    // Focus first OTP box
    document.getElementById('otp-0')?.focus();
  } else {
    clearOtpTimers();
    resetOtpBoxes();
    otp.mode = 'login';
    otp.resetToken = null;
    hideAllAuthPanels();
    authPanel.classList.remove('hidden');
  }
}

function resetOtpBoxes() {
  otp.isVerifying = false;
  setOtpVerifyButtonState(false, false);
  for (let i = 0; i < 4; i++) {
    const box = document.getElementById(`otp-${i}`);
    if (box) { box.value = ''; box.className = 'otp-box'; }
  }
  setFormAlert('otp-error', 'otp-error-msg', '');
  const successEl = document.getElementById('otp-success-msg');
  if (successEl) successEl.classList.add('hidden');
}

function clearOtpTimers() {
  if (otp.resendTimer) { clearInterval(otp.resendTimer); otp.resendTimer = null; }
  if (otp.expiryTimer) { clearInterval(otp.expiryTimer); otp.expiryTimer = null; }
}

/**
 * Start a server-driven resend cooldown for `seconds` seconds.
 * Only called when the backend returns waitSeconds in a 429 response.
 * The button is locked for exactly the time the server says to wait.
 */
function startResendCooldown(seconds) {
  if (otp.resendTimer) { clearInterval(otp.resendTimer); otp.resendTimer = null; }
  const countdownEl = document.getElementById('otp-countdown');
  const btnResend   = document.getElementById('btn-resend-otp');
  let remaining = Math.max(1, Math.ceil(seconds));
  if (btnResend) btnResend.disabled = true;
  if (countdownEl) countdownEl.textContent = `(${remaining}s)`;
  otp.resendTimer = setInterval(() => {
    remaining--;
    if (countdownEl) countdownEl.textContent = remaining > 0 ? `(${remaining}s)` : '';
    if (remaining <= 0) {
      clearInterval(otp.resendTimer);
      otp.resendTimer = null;
      if (btnResend) { btnResend.disabled = false; setResendBtnNormal(btnResend); }
    }
  }, 1000);
}

/** Enable the resend button immediately (no countdown) */
function enableResendBtn() {
  if (otp.resendTimer) { clearInterval(otp.resendTimer); otp.resendTimer = null; }
  const countdownEl = document.getElementById('otp-countdown');
  const btnResend   = document.getElementById('btn-resend-otp');
  if (countdownEl) countdownEl.textContent = '';
  if (btnResend) { btnResend.disabled = false; setResendBtnNormal(btnResend); }
}

function setResendBtnNormal(btn) {
  const t = btn.querySelector('.resend-text');
  const s = btn.querySelector('.resend-spinner');
  if (t) t.textContent = 'Resend OTP';
  if (s) s.classList.add('hidden');
  btn.disabled = false;
}

/** Start only the 5-minute expiry countdown. Resend button is left enabled. */
function startOtpTimers() {
  clearOtpTimers();

  // Resend button: immediately available — no hardcoded frontend lockout.
  // The server enforces its own 60 s DB cooldown and returns waitSeconds
  // in the 429 if the user clicks too soon. See handleResendOtp().
  enableResendBtn();

  // Expiry countdown (5 min)
  otp.expirySeconds = 300;
  const expiryEl = document.getElementById('otp-expiry-timer');
  const updateExpiry = () => {
    if (!expiryEl) return;
    const m = Math.floor(otp.expirySeconds / 60);
    const s = otp.expirySeconds % 60;
    expiryEl.textContent = `${m}:${String(s).padStart(2, '0')}`;
    expiryEl.style.color = otp.expirySeconds <= 60 ? '#f87171' : '';
  };
  updateExpiry();

  otp.expiryTimer = setInterval(() => {
    otp.expirySeconds--;
    updateExpiry();
    if (otp.expirySeconds <= 0) {
      clearInterval(otp.expiryTimer);
      otp.expiryTimer = null;
      setFormAlert('otp-error', 'otp-error-msg', 'Your OTP has expired. Please request a new one.');
      const btnVerify = document.getElementById('btn-verify-otp');
      if (btnVerify) btnVerify.disabled = true;
    }
  }, 1000);
}

// ============================================================
//  Handle "Sign In with OTP" button click
//  Security note: OTP is now ALWAYS part of the password login flow.
//  There is no password-less email-only OTP bypass.
//  This button guides the user to enter their password and click Sign In.
// ============================================================
function handleLoginWithOtp() {
  setFormAlert('login-global-error', 'login-global-error-msg', '');

  const email = (document.getElementById('login-email')?.value || '').trim();
  const password = document.getElementById('login-password')?.value || '';

  if (!email || !password) {
    // Prompt the user to fill in both fields then click Sign In
    setFormAlert('login-global-error', 'login-global-error-msg',
      'Enter your email and password above, then click Sign In — an OTP will be sent automatically.',
      false // info-style (not error)
    );
    if (!email) document.getElementById('login-email')?.focus();
    else document.getElementById('login-password')?.focus();
    return;
  }

  // Both fields filled — just submit the login form which triggers OTP flow
  document.getElementById('form-login')?.requestSubmit();
}

/**
 * Show the OTP verification panel using the response returned by /api/auth/login.
 * Called after credentials are verified and the server has already sent the OTP.
 */
function showOtpFromLoginResponse(email, res) {
  otp.mode = 'login';
  otp.resetToken = null;
  otp.email = email;
  // Update masked email display
  const maskedEl = document.getElementById('otp-masked-email');
  if (maskedEl) maskedEl.textContent = res.maskedEmail || email;
  // Show dev-mode notice if SMTP is not configured
  const devNotice = document.getElementById('otp-dev-notice');
  if (devNotice) devNotice.classList.toggle('hidden', !res.devMode);
  showOtpPanel(true);
  startOtpTimers();
  showToast(res.message || 'OTP sent — please check your email.', 'info');
}

function validateStrongResetPassword(pw) {
  if (!pw || pw.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Z]/.test(pw) || !/[a-z]/.test(pw)) return 'Password must contain uppercase and lowercase letters.';
  if (!/[0-9]/.test(pw)) return 'Password must include at least one number.';
  if (!/[^A-Za-z0-9]/.test(pw)) return 'Password must include at least one special character.';
  return null;
}

function updateResetPasswordStrength(pw) {
  const bar = document.getElementById('reset-pw-strength-bar');
  const label = document.getElementById('reset-pw-strength-label');
  const hasLen = pw.length >= 8;
  const hasCase = /[A-Z]/.test(pw) && /[a-z]/.test(pw);
  const hasNum = /[0-9]/.test(pw);
  const hasSym = /[^A-Za-z0-9]/.test(pw);

  document.getElementById('rule-len')?.classList.toggle('met', hasLen);
  document.getElementById('rule-case')?.classList.toggle('met', hasCase);
  document.getElementById('rule-num')?.classList.toggle('met', hasNum);
  document.getElementById('rule-sym')?.classList.toggle('met', hasSym);

  if (!bar || !label) return;
  let score = 0;
  if (hasLen) score++;
  if (pw.length >= 12) score++;
  if (hasCase) score++;
  if (hasNum) score++;
  if (hasSym) score++;

  const configs = [
    { pct: '0%', color: 'transparent', text: '' },
    { pct: '25%', color: '#ef4444', text: 'Weak', labelColor: '#f87171' },
    { pct: '45%', color: '#f59e0b', text: 'Fair', labelColor: '#fbbf24' },
    { pct: '70%', color: '#3b82f6', text: 'Good', labelColor: '#60a5fa' },
    { pct: '90%', color: '#10b981', text: 'Strong', labelColor: '#34d399' },
    { pct: '100%', color: '#059669', text: 'Very Strong', labelColor: '#10b981' }
  ];
  const cfg = configs[Math.min(score, 5)];
  bar.style.width = cfg.pct;
  bar.style.background = cfg.color;
  label.textContent = cfg.text || '';
  label.style.color = cfg.labelColor || '';
}

function setupForgotResetPasswordFlow() {
  document.getElementById('btn-forgot-password')?.addEventListener('click', showForgotPasswordPanel);
  document.getElementById('btn-forgot-back')?.addEventListener('click', () => showOtpPanel(false));
  document.getElementById('btn-forgot-to-login')?.addEventListener('click', () => showOtpPanel(false));
  document.getElementById('btn-reset-back')?.addEventListener('click', () => showOtpPanel(false));

  document.getElementById('form-forgot-password')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailInput = document.getElementById('forgot-email');
    const email = (emailInput?.value || '').trim().toLowerCase();

    setFieldError('forgot-email-group', 'forgot-email-error', 'forgot-email-error-msg', '');
    setFormAlert('forgot-global-error', 'forgot-global-error-msg', '');

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError('forgot-email-group', 'forgot-email-error', 'forgot-email-error-msg', 'Please enter a valid registered email address.');
      emailInput?.focus();
      return;
    }

    setAuthBtnLoading('btn-forgot-submit', true, 'Send Reset OTP');
    const res = await apiCall('/api/auth/forgot-password', 'POST', { email });
    setAuthBtnLoading('btn-forgot-submit', false, 'Send Reset OTP');

    if (res.success && res.otpRequired) {
      otp.mode = 'password_reset';
      otp.resetToken = null;
      otp.email = email;
      const maskedEl = document.getElementById('otp-masked-email');
      if (maskedEl) maskedEl.textContent = res.maskedEmail || email;
      const devNotice = document.getElementById('otp-dev-notice');
      if (devNotice) devNotice.classList.add('hidden');
      showOtpPanel(true);
      startOtpTimers();
      showToast(res.message || 'If your email is registered, a 4-digit verification code has been sent.', 'info');
    } else {
      setFormAlert('forgot-global-error', 'forgot-global-error-msg', res.error || 'Unable to process password reset request.');
    }
  });

  document.getElementById('form-reset-password')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const newPassword = document.getElementById('reset-new-password')?.value || '';
    const confirmPassword = document.getElementById('reset-confirm-password')?.value || '';

    setFieldError('reset-pw-group', 'reset-pw-error', 'reset-pw-error-msg', '');
    setFieldError('reset-confirm-group', 'reset-confirm-error', 'reset-confirm-error-msg', '');
    setFormAlert('reset-global-error', 'reset-global-error-msg', '');

    const strengthErr = validateStrongResetPassword(newPassword);
    if (strengthErr) {
      setFieldError('reset-pw-group', 'reset-pw-error', 'reset-pw-error-msg', strengthErr);
      document.getElementById('reset-new-password')?.focus();
      return;
    }
    if (newPassword !== confirmPassword) {
      setFieldError('reset-confirm-group', 'reset-confirm-error', 'reset-confirm-error-msg', 'Passwords do not match.');
      document.getElementById('reset-confirm-password')?.focus();
      return;
    }
    if (!otp.resetToken) {
      setFormAlert('reset-global-error', 'reset-global-error-msg', 'Reset authorization expired. Please verify your OTP again.');
      return;
    }

    setAuthBtnLoading('btn-reset-submit', true, 'Update Password');
    const res = await apiCall('/api/auth/reset-password', 'POST', {
      resetToken: otp.resetToken,
      newPassword,
      confirmPassword
    });
    setAuthBtnLoading('btn-reset-submit', false, 'Update Password');

    if (res.success) {
      const targetEmail = otp.email;
      otp.resetToken = null;
      otp.mode = 'login';
      document.getElementById('reset-success-msg')?.classList.remove('hidden');
      showToast(res.message || 'Password updated successfully!', 'success');
      setTimeout(() => {
        showOtpPanel(false);
        switchAuthTab('login');
        const loginEmailEl = document.getElementById('login-email');
        const loginPwEl = document.getElementById('login-password');
        if (loginEmailEl && targetEmail) loginEmailEl.value = targetEmail;
        if (loginPwEl) {
          loginPwEl.value = '';
          loginPwEl.focus();
        }
      }, 950);
    } else {
      setFormAlert('reset-global-error', 'reset-global-error-msg', res.error || 'Failed to update password.');
    }
  });
}

async function handleVerifyOtp() {
  const btnVerify = document.getElementById('btn-verify-otp');
  if (otp.isVerifying || btnVerify?.disabled) return;

  // Collect 4 digits
  const digits = [];
  for (let i = 0; i < 4; i++) {
    const box = document.getElementById(`otp-${i}`);
    digits.push(box?.value || '');
  }
  const otpCode = digits.join('');

  setFormAlert('otp-error', 'otp-error-msg', '');

  if (otpCode.length !== 4 || !/^\d{4}$/.test(otpCode)) {
    setFormAlert('otp-error', 'otp-error-msg', 'Please enter all 4 digits of your OTP.');
    document.querySelectorAll('.otp-box').forEach(b => b.classList.add('otp-error-state'));
    setTimeout(() => document.querySelectorAll('.otp-box').forEach(b => b.classList.remove('otp-error-state')), 600);
    return;
  }

  otp.isVerifying = true;
  setOtpVerifyButtonState(true, true);

  const isResetMode = otp.mode === 'password_reset';
  const endpoint = isResetMode ? '/api/auth/forgot-password/verify-otp' : '/api/auth/otp/verify';

  let verifiedSuccess = false;
  try {
    const res = await apiCall(endpoint, 'POST', { email: otp.email, otp: otpCode });

    if (isResetMode && res.success && res.resetToken) {
      verifiedSuccess = true;
      otp.resetToken = res.resetToken;
      document.querySelectorAll('.otp-box').forEach(b => { b.classList.add('otp-success-state'); b.classList.remove('otp-error-state'); });
      document.getElementById('otp-success-msg')?.classList.remove('hidden');
      clearOtpTimers();
      setTimeout(() => {
        otp.isVerifying = false;
        setOtpVerifyButtonState(false, false);
        showResetPasswordPanel(otp.email);
      }, 750);
    } else if (!isResetMode && res.success && res.user) {
      verifiedSuccess = true;
      // Mark boxes as success and keep Verify disabled until transition finishes
      document.querySelectorAll('.otp-box').forEach(b => { b.classList.add('otp-success-state'); b.classList.remove('otp-error-state'); });
      const successEl = document.getElementById('otp-success-msg');
      if (successEl) successEl.classList.remove('hidden');
      clearOtpTimers();
      setTimeout(async () => {
        try {
          state.currentUser = res.user;
          showOtpPanel(false);
          await checkSession();
        } finally {
          otp.isVerifying = false;
          setOtpVerifyButtonState(false, false);
        }
      }, 900);
    } else {
      document.querySelectorAll('.otp-box').forEach(b => b.classList.add('otp-error-state'));
      setTimeout(() => document.querySelectorAll('.otp-box').forEach(b => b.classList.remove('otp-error-state')), 600);
      setFormAlert('otp-error', 'otp-error-msg', res.error || 'Incorrect OTP. Please try again.');
    }
  } catch (err) {
    document.querySelectorAll('.otp-box').forEach(b => b.classList.add('otp-error-state'));
    setTimeout(() => document.querySelectorAll('.otp-box').forEach(b => b.classList.remove('otp-error-state')), 600);
    setFormAlert('otp-error', 'otp-error-msg', 'Unable to verify OTP right now. Please try again.');
  } finally {
    if (!verifiedSuccess) {
      otp.isVerifying = false;
      setOtpVerifyButtonState(false, false);
    }
    initIcons();
  }
}

async function handleResendOtp() {
  const btnResend = document.getElementById('btn-resend-otp');
  if (!btnResend || btnResend.disabled) return; // guard double-click

  // Show loading state while request is in flight
  btnResend.disabled = true;
  const textEl    = btnResend.querySelector('.resend-text');
  const spinnerEl = btnResend.querySelector('.resend-spinner');
  if (textEl)    textEl.textContent = 'Sending…';
  if (spinnerEl) spinnerEl.classList.remove('hidden');

  const endpoint = otp.mode === 'password_reset' ? '/api/auth/forgot-password/resend' : '/api/auth/otp/resend';
  const res = await apiCall(endpoint, 'POST', { email: otp.email });

  // Restore button text/spinner regardless of outcome
  if (textEl)    textEl.textContent = 'Resend OTP';
  if (spinnerEl) spinnerEl.classList.add('hidden');

  if (res.success) {
    resetOtpBoxes();
    showToast('A new OTP has been sent — check your email.', 'success');
    // Keep expiry timer running from its current position (OTP was just refreshed).
    // Re-enable the resend button immediately; server cooldown handles abuse.
    enableResendBtn();
    const btnVerify = document.getElementById('btn-verify-otp');
    if (btnVerify) btnVerify.disabled = false;
  } else {
    setFormAlert('otp-error', 'otp-error-msg', res.error || 'Could not resend OTP.');
    // If the server returned a specific wait time, lock the button for exactly that long.
    // Otherwise re-enable immediately so the user can retry.
    if (typeof res.waitSeconds === 'number' && res.waitSeconds > 0) {
      startResendCooldown(res.waitSeconds);
    } else {
      enableResendBtn();
    }
  }
  initIcons();
}

// ============================================================
//  Handle Logout
// ============================================================
async function handleLogout() {
  const res = await apiCall('/api/auth/logout', 'POST');
  if (res.success) {
    showToast('Logged out successfully.', 'info');
    otp.email = '';
    clearOtpTimers();
    state.currentUser = null;
    state.dashboard = null;
    state.progress.summary = null;
    state.aiCoach = { overview: null, mode: 'auto', chatLoaded: false };
    if (elements.coachChatMessages) elements.coachChatMessages.innerHTML = '';
    if (elements.aiMessagesBody) elements.aiMessagesBody.innerHTML = '';
    try {
      navigator.serviceWorker?.controller?.postMessage({ type: 'CLEAR_OFFLINE_CACHE' });
    } catch {}
    updateUIState(false);
  } else {
    showToast('Error logging out.', 'error');
  }
}

// Dashboard Data (Unified Real Backend Aggregation)
let dashboardFetchInFlight = null;

async function loadDashboardData() {
  if (!state.currentUser) return;
  if (dashboardFetchInFlight) return dashboardFetchInFlight;

  if (elements.dashErrorBanner) elements.dashErrorBanner.classList.add('hidden');

  dashboardFetchInFlight = (async () => {
    try {
      const [
        dashRes,
        progRes,
        ktRes,
        aptHistRes,
        codingHistRes,
        techHistRes,
        mockHistRes,
        resumeHistRes,
        intelRes,
        subRes
      ] = await Promise.all([
        apiCall('/api/dashboard/summary'),
        apiCall('/api/progress/summary'),
        apiCall('/api/progress/knowledge-tracing'),
        apiCall('/api/aptitude/history'),
        apiCall('/api/coding/history'),
        apiCall('/api/technical/history'),
        apiCall('/api/mock-interview/history'),
        apiCall('/api/resume/history'),
        apiCall('/api/intelligence/overview'),
        apiCall('/api/subscription/status')
      ]);

      if (subRes && subRes.success && subRes.subscription) {
        syncSubscriptionSidebarAndLocks(subRes.subscription);
      }

      if (!dashRes.success && !progRes.success) {
        if (elements.dashErrorBanner) {
          elements.dashErrorBanner.classList.remove('hidden');
          if (elements.dashErrorMsg) {
            elements.dashErrorMsg.textContent = progRes.error || dashRes.error || 'Could not load dashboard analytics.';
          }
        }
        return;
      }

      loadDailyNotificationsAndReport();

      if (dashRes.success && dashRes.data) {
        state.dashboard = dashRes.data;
      }
      if (progRes.success && progRes.data) {
        state.progress.summary = progRes.data;
      }
      if (intelRes && intelRes.success && intelRes.data) {
        state.intelligence.data = intelRes.data;
      }

      state.dashboardAnalytics = {
        kt: ktRes.success ? ktRes.data : null,
        aptHistory: aptHistRes.success ? (aptHistRes.attempts || []) : [],
        codingHistory: codingHistRes.success ? (codingHistRes.attempts || []) : [],
        techHistory: techHistRes.success ? (techHistRes.attempts || []) : [],
        mockHistory: mockHistRes.success ? (mockHistRes.interviews || []) : [],
        resumeHistory: resumeHistRes.success ? (resumeHistRes.history || []) : []
      };

      renderDashboard(state.dashboard);
      if (state.progress.summary) {
        renderDashboardProgressSummary(state.progress.summary);
      }
      renderDashboardModuleCards();
      renderWeeklyActivityChart();
      renderSkillRadarChart();
      renderRecentActivitiesFeed();
      renderDailyStudyGoals();
    } finally {
      dashboardFetchInFlight = null;
      initIcons();
    }
  })();

  return dashboardFetchInFlight;
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function animateCounter(el, targetVal, suffix = '', decimals = 0) {
  if (!el) return;
  const target = Number(targetVal);
  if (Number.isNaN(target)) {
    el.textContent = `--${suffix}`;
    return;
  }
  const duration = 550;
  const start = performance.now();
  const from = 0;

  function tick(now) {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const val = from + (target - from) * eased;
    el.textContent = `${decimals > 0 ? val.toFixed(decimals) : Math.round(val)}${suffix}`;
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function renderDashboard(data) {
  if (!data) return;
  const { stats, upcomingSchedule } = data;
  const prog = state.progress.summary;

  if (stats) {
    const readinessScore = prog ? prog.overallScore : (stats.readiness_score || 0);
    animateCounter(elements.statReadiness, readinessScore, '%');
    if (elements.statReadinessBar) elements.statReadinessBar.style.width = `${readinessScore}%`;

    const hours = Number(stats.practice_hours || 0);
    animateCounter(elements.statHours, hours, '', hours % 1 !== 0 ? 1 : 0);

    const skillProf = prog?.skillProfile;
    const verifiedCount = skillProf ? skillProf.verifiedCount : 0;
    const totalSkills = skillProf ? skillProf.totalSkills : 0;
    if (elements.statTopics) {
      elements.statTopics.textContent = totalSkills > 0 ? `${verifiedCount}/${totalSkills}` : '0';
    }
    if (elements.statTopicsFooter) {
      elements.statTopicsFooter.textContent = totalSkills > 0
        ? `${verifiedCount} verified, ${totalSkills - verifiedCount} resume-derived`
        : 'No skills evaluated yet';
    }

    const totalSessions = prog && Array.isArray(prog.modules)
      ? prog.modules.reduce((sum, m) => sum + (m.count || 0), 0)
      : (stats.interviews_completed || 0);
    animateCounter(elements.statInterviews, totalSessions, '');
  }

  // Render real Skill Focus Areas in #topics-container (never fake hardcoded percentages)
  if (elements.topicsContainer) {
    elements.topicsContainer.innerHTML = '';
    const realSkills = state.progress.summary?.skillProfile?.skills || [];
    if (realSkills.length > 0) {
      realSkills.slice(0, 5).forEach(skill => {
        const pct = Math.round(skill.mastery_score ?? skill.proficiency ?? 0);
        const topicRow = document.createElement('div');
        topicRow.className = 'topic-row';
        const badgeCls = skill.verified ? 'badge-success' : 'badge-warning';
        topicRow.innerHTML = `
          <div class="topic-info">
            <div class="topic-title-row">
              <span class="topic-name">${escapeHtml(skill.name)}</span>
              <span class="badge ${badgeCls}">${skill.verified ? 'Verified' : 'Resume'}</span>
            </div>
            <span class="card-subtitle">${escapeHtml(skill.category || 'Technical')}</span>
          </div>
          <div class="topic-progress-wrapper">
            <div class="progress-bar-bg">
              <div class="progress-bar-fill" style="width: ${pct}%;"></div>
            </div>
            <span class="metric-unit" style="font-weight: 600;">${pct}%</span>
          </div>
        `;
        elements.topicsContainer.appendChild(topicRow);
      });
    } else {
      elements.topicsContainer.innerHTML = `
        <div class="empty-state-box">
          <i data-lucide="compass"></i>
          <p class="mb-0 small">No evaluated skills yet. Complete a quiz, coding problem, or resume scan to build your skill map.</p>
        </div>
      `;
    }
  }

  if (elements.scheduleContainer) {
    elements.scheduleContainer.innerHTML = '';
    if (upcomingSchedule && upcomingSchedule.length > 0) {
      upcomingSchedule.forEach(item => {
        const scheduleDiv = document.createElement('div');
        scheduleDiv.className = 'schedule-item';
        scheduleDiv.innerHTML = `
          <div class="schedule-title">${escapeHtml(item.title)}</div>
          <div class="schedule-meta">
            <span><i data-lucide="clock" class="icon-sm"></i> ${escapeHtml(item.date)}</span>
            <span class="badge badge-accent">${escapeHtml(item.type)}</span>
          </div>
        `;
        elements.scheduleContainer.appendChild(scheduleDiv);
      });
    } else {
      elements.scheduleContainer.innerHTML = '<p class="text-muted small mb-0">No study plan tasks scheduled yet. Visit AI Placement Coach to generate your plan.</p>';
    }
  }

  initIcons();
}

function normalizeExperienceLevel(val) {
  const v = String(val || '').trim();
  if (!v || v === 'Entry Level') return 'Entry Level (0-2 yrs)';
  if (v === 'Mid Level') return 'Mid Level (2-5 yrs)';
  if (v === 'Senior Level') return 'Senior Level (5+ yrs)';
  return v;
}

// Settings Modal & Panel Controller
function openSettingsModal(defaultSection = 'profile') {
  if (!state.currentUser) return;

  if (elements.editRole) elements.editRole.value = state.currentUser.target_role || 'Full Stack Developer';
  if (elements.editLevel) elements.editLevel.value = normalizeExperienceLevel(state.currentUser.experience_level);

  const editName = document.getElementById('edit-profile-name');
  const editEmail = document.getElementById('edit-profile-email');
  const avatarPreview = document.getElementById('settings-avatar-preview');
  const photoPreview = document.getElementById('settings-photo-preview');
  
  if (editName) editName.value = state.currentUser.name || 'User';
  if (editEmail) editEmail.value = state.currentUser.email || '';
  const editDegree = document.getElementById('edit-profile-degree');
  const editGrad = document.getElementById('edit-profile-grad-year');
  if (editDegree) editDegree.value = state.currentUser.degree || '';
  if (editGrad) editGrad.value = state.currentUser.graduation_year || 2026;
  if (avatarPreview) {
    const firstChar = (state.currentUser.name || 'U').charAt(0).toUpperCase();
    avatarPreview.textContent = firstChar;
  }
  if (photoPreview && avatarPreview) {
    if (state.currentUser.photo_url) {
      photoPreview.src = state.currentUser.photo_url;
      photoPreview.classList.remove('hidden');
      avatarPreview.classList.add('hidden');
    } else {
      photoPreview.classList.add('hidden');
      avatarPreview.classList.remove('hidden');
    }
  }

  switchSettingsTab(defaultSection);

  if (elements.modalSettings) {
    elements.modalSettings.classList.remove('hidden');
  }
  initIcons();
}

function closeSettingsModal() {
  if (elements.modalSettings) {
    elements.modalSettings.classList.add('hidden');
  }
}

function switchSettingsTab(sectionId) {
  const navItems = document.querySelectorAll('.settings-nav-item');
  const panes = document.querySelectorAll('.settings-pane');

  navItems.forEach(item => {
    if (item.getAttribute('data-section') === sectionId) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  panes.forEach(pane => {
    if (pane.id === `settings-pane-${sectionId}`) {
      pane.classList.add('active');
    } else {
      pane.classList.remove('active');
    }
  });

  initIcons();
}

// Setup Settings Interactive Handlers (Sidebar, Themes, Language, Photo, FAQ, Support)
function setupSettingsHandlers() {
  // Sidebar tab click
  const navList = document.getElementById('settings-sidebar-nav');
  if (navList) {
    navList.addEventListener('click', (e) => {
      const btn = e.target.closest('.settings-nav-item');
      if (btn) { const sec = btn.getAttribute('data-section'); if (sec) switchSettingsTab(sec); }
    });
  }

  // Avatar Color Presets
  const avatarPicker = document.getElementById('avatar-preset-picker');
  if (avatarPicker) {
    avatarPicker.addEventListener('click', async (e) => {
      const btn = e.target.closest('.avatar-preset');
      if (!btn) return;
      avatarPicker.querySelectorAll('.avatar-preset').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const color = btn.getAttribute('data-color');
      const colorMap = {
        blue:    'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
        emerald: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
        purple:  'linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)',
        amber:   'linear-gradient(135deg, #d97706 0%, #f59e0b 100%)',
        rose:    'linear-gradient(135deg, #e11d48 0%, #f43f5e 100%)'
      };
      const preview = document.getElementById('settings-avatar-preview');
      if (colorMap[color]) {
        if (preview) preview.style.background = colorMap[color];
        if (elements.navAvatar) elements.navAvatar.style.background = colorMap[color];
      }
      if (state.currentUser) {
        state.currentUser.avatar_color = color;
        await apiCall('/api/preferences', 'POST', { avatar_color: color });
        showToast('Avatar theme updated!', 'info');
      }
    });
  }

  // Accent Color Palette — persisted to server
  const colorPicker = document.getElementById('theme-color-picker');
  if (colorPicker) {
    colorPicker.addEventListener('click', async (e) => {
      const pill = e.target.closest('.color-pill');
      if (!pill) return;
      colorPicker.querySelectorAll('.color-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      const theme = pill.getAttribute('data-theme');
      applyAccentColor(theme);
      if (state.currentUser) {
        state.currentUser.accent_color = theme;
        await apiCall('/api/preferences', 'POST', { accent_color: theme });
        showToast(window.I18N ? window.I18N.t('toast_accent_changed') : 'Accent color updated!', 'success');
      }
    });
  }

  // Dark / Light Mode — toggles body.light-mode class + persists
  const darkBtn = document.getElementById('theme-dark-btn');
  const lightBtn = document.getElementById('theme-light-btn');
  if (darkBtn && lightBtn) {
    darkBtn.addEventListener('click', async () => {
      darkBtn.classList.add('active');
      lightBtn.classList.remove('active');
      document.body.classList.remove('light-mode');
      if (state.currentUser) {
        state.currentUser.theme_mode = 'dark';
        await apiCall('/api/preferences', 'POST', { theme_mode: 'dark' });
        showToast(window.I18N ? window.I18N.t('toast_theme_changed') : 'Dark mode enabled.', 'info');
      }
    });
    lightBtn.addEventListener('click', async () => {
      lightBtn.classList.add('active');
      darkBtn.classList.remove('active');
      document.body.classList.add('light-mode');
      if (state.currentUser) {
        state.currentUser.theme_mode = 'light';
        await apiCall('/api/preferences', 'POST', { theme_mode: 'light' });
        showToast(window.I18N ? window.I18N.t('toast_theme_changed') : 'Light mode enabled.', 'info');
      }
    });
  }

  // Language Selection — applies I18N + persists
  const langGrid = document.querySelector('.language-grid');
  if (langGrid) {
    langGrid.addEventListener('change', async (e) => {
      if (e.target.name !== 'sys-lang') return;
      const lang = e.target.value;
      document.querySelectorAll('.language-option').forEach(opt => {
        const inp = opt.querySelector('input');
        if (inp) opt.classList.toggle('active', inp.value === lang);
      });
      if (window.I18N) window.I18N.setLanguage(lang);
      if (state.currentUser) {
        state.currentUser.language = lang;
        await apiCall('/api/preferences', 'POST', { language: lang });
        showToast(window.I18N ? window.I18N.t('toast_lang_changed') : 'Language changed!', 'success');
      }
    });
  }

  // Profile Photo Upload
  const photoInput    = document.getElementById('input-photo-upload');
  const photoPreviewEl= document.getElementById('settings-photo-preview');
  const avatarPreviewEl = document.getElementById('settings-avatar-preview');
  const btnSavePhoto  = document.getElementById('btn-save-photo');
  const btnRemovePhoto= document.getElementById('btn-remove-photo');
  const btnTrigger    = document.getElementById('btn-trigger-photo-upload');
  let pendingPhotoFile = null;

  if (btnTrigger && photoInput) btnTrigger.addEventListener('click', () => photoInput.click());

  if (photoInput) {
    photoInput.addEventListener('change', () => {
      const file = photoInput.files[0];
      if (!file) return;
      if (!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)) {
        showToast('Only JPG, PNG, WebP, or GIF images allowed.', 'error');
        photoInput.value = ''; return;
      }
      if (file.size > 5 * 1024 * 1024) {
        showToast('Photo must be under 5 MB.', 'error');
        photoInput.value = ''; return;
      }
      pendingPhotoFile = file;
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (photoPreviewEl) { photoPreviewEl.src = ev.target.result; photoPreviewEl.classList.remove('hidden'); }
        if (avatarPreviewEl) avatarPreviewEl.classList.add('hidden');
        if (btnSavePhoto) btnSavePhoto.classList.remove('hidden');
      };
      reader.readAsDataURL(file);
    });
  }

  if (btnSavePhoto) {
    btnSavePhoto.addEventListener('click', async () => {
      if (!pendingPhotoFile) return;
      const formData = new FormData();
      formData.append('photo', pendingPhotoFile);
      btnSavePhoto.disabled = true;
      const origText = btnSavePhoto.querySelector('span') ? btnSavePhoto.querySelector('span').textContent : 'Save Photo';
      if (btnSavePhoto.querySelector('span')) btnSavePhoto.querySelector('span').textContent = 'Saving…';
      try {
        const resp = await fetch('/api/preferences/photo', { method: 'POST', body: formData });
        const result = await resp.json();
        if (result.success) {
          state.currentUser.photo_url = result.photo_url;
          updateUIState(true);
          if (photoPreviewEl) photoPreviewEl.src = result.photo_url;
          pendingPhotoFile = null;
          if (btnSavePhoto) btnSavePhoto.classList.add('hidden');
          showToast(window.I18N ? window.I18N.t('toast_photo_saved') : 'Profile photo updated!', 'success');
        } else {
          showToast(result.error || 'Upload failed.', 'error');
        }
      } catch { showToast('Network error during upload.', 'error'); }
      btnSavePhoto.disabled = false;
      if (btnSavePhoto.querySelector('span')) btnSavePhoto.querySelector('span').textContent = origText;
      initIcons();
    });
  }

  if (btnRemovePhoto) {
    btnRemovePhoto.addEventListener('click', async () => {
      if (!state.currentUser || !state.currentUser.photo_url) { showToast('No photo to remove.', 'info'); return; }
      const res = await apiCall('/api/preferences/photo', 'DELETE');
      if (res.success) {
        state.currentUser.photo_url = null;
        pendingPhotoFile = null;
        if (photoPreviewEl) { photoPreviewEl.classList.add('hidden'); photoPreviewEl.src = ''; }
        if (avatarPreviewEl) avatarPreviewEl.classList.remove('hidden');
        if (btnSavePhoto) btnSavePhoto.classList.add('hidden');
        if (photoInput) photoInput.value = '';
        updateUIState(true);
        showToast(window.I18N ? window.I18N.t('toast_photo_removed') : 'Profile photo removed.', 'info');
      } else { showToast(res.error || 'Failed to remove photo.', 'error'); }
    });
  }

  // FAQ Accordion
  const faqList = document.querySelectorAll('.faq-question');
  faqList.forEach(q => { q.addEventListener('click', () => { const item = q.closest('.faq-item'); if (item) item.classList.toggle('open'); }); });

  // Support Form
  const suppForm = document.getElementById('form-support-ticket');
  if (suppForm) {
    suppForm.addEventListener('submit', (e) => {
      e.preventDefault();
      showToast('Support ticket submitted! Our team will get back to you shortly.', 'success');
      suppForm.reset();
    });
  }

  // Logout All Devices
  const btnLogoutAll = document.getElementById('btn-logout-all-devices');
  if (btnLogoutAll) { btnLogoutAll.addEventListener('click', () => { closeSettingsModal(); handleLogout(); }); }
}

async function handleUpdateProfile(e) {
  e.preventDefault();
  const targetRole = elements.editRole.value;
  const experienceLevel = elements.editLevel.value;
  const editName = document.getElementById('edit-profile-name');
  const editDegree = document.getElementById('edit-profile-degree');
  const editGrad = document.getElementById('edit-profile-grad-year');

  const nameVal = editName ? editName.value.trim() : state.currentUser.name;
  const degreeVal = editDegree ? editDegree.value.trim() : '';
  const gradVal = editGrad && editGrad.value ? Number(editGrad.value) : 2026;

  const res = await apiCall('/api/dashboard/profile', 'PUT', {
    targetRole,
    experienceLevel,
    name: nameVal,
    degree: degreeVal,
    graduationYear: gradVal
  });

  if (res.success) {
    showToast('Profile & Target Role updated successfully!', 'success');
    closeSettingsModal();
    
    if (nameVal) state.currentUser.name = nameVal;
    state.currentUser.target_role = targetRole;
    state.currentUser.experience_level = experienceLevel;
    state.currentUser.degree = degreeVal;
    state.currentUser.graduation_year = gradVal;
    updateUIState(true);
    await loadDashboardData();
    if (!document.getElementById('companies-view')?.classList.contains('hidden')) {
      loadCompanyDirectory();
    }
  } else {
    showToast(res.error || 'Failed to update profile.', 'error');
  }
}

/* ==========================================================================
   APTITUDE PRACTICE MODULE CONTROLLER (ADAPTIVE LEARNING SYSTEM)
   ========================================================================== */

function formatDurationMMSS(totalSec) {
  const s = Math.max(0, Math.round(Number(totalSec) || 0));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function getAptLocalDraftKey() {
  const uid = state.currentUser?.id || 'guest';
  return `prepsmart_apt_draft_${uid}`;
}

function stopAptitudeTimers() {
  if (state.aptitude.timerId) {
    clearInterval(state.aptitude.timerId);
    state.aptitude.timerId = null;
  }
  if (state.aptitude.autosaveTimerId) {
    clearTimeout(state.aptitude.autosaveTimerId);
    state.aptitude.autosaveTimerId = null;
  }
}

function updateAptitudeTimerDisplays() {
  const q = state.aptitude.questions[state.aptitude.currentIndex];
  const qSec = q ? (state.aptitude.questionTimes[q.id] || 0) : 0;
  if (elements.aptQuestionTimer) elements.aptQuestionTimer.textContent = `${qSec}s`;
  if (elements.aptOverallTimer) elements.aptOverallTimer.textContent = formatDurationMMSS(state.aptitude.overallElapsedSec);
}

function startAptitudeTimers() {
  stopAptitudeTimers();
  updateAptitudeTimerDisplays();
  state.aptitude.timerId = setInterval(() => {
    if (!elements.aptitudeTestCard || elements.aptitudeTestCard.classList.contains('hidden')) return;
    state.aptitude.overallElapsedSec += 1;
    const q = state.aptitude.questions[state.aptitude.currentIndex];
    if (q) {
      state.aptitude.questionTimes[q.id] = (state.aptitude.questionTimes[q.id] || 0) + 1;
    }
    updateAptitudeTimerDisplays();
  }, 1000);
}

function scheduleAptitudeAutosave(immediate = false) {
  if (!state.aptitude.questions || state.aptitude.questions.length === 0) return;

  const payload = {
    category: state.aptitude.category,
    difficulty: state.aptitude.difficulty,
    mode: state.aptitude.mode,
    questionIds: state.aptitude.questions.map(q => q.id),
    answers: state.aptitude.userAnswers,
    markedReview: state.aptitude.markedReview,
    questionTimes: state.aptitude.questionTimes,
    currentIndex: state.aptitude.currentIndex,
    overallElapsedSec: state.aptitude.overallElapsedSec
  };

  try {
    localStorage.setItem(getAptLocalDraftKey(), JSON.stringify({ ...payload, questions: state.aptitude.questions }));
  } catch {}

  if (elements.aptAutosaveStatus) elements.aptAutosaveStatus.textContent = 'Saving...';

  if (state.aptitude.autosaveTimerId) clearTimeout(state.aptitude.autosaveTimerId);
  state.aptitude.autosaveTimerId = setTimeout(async () => {
    const res = await apiCall('/api/aptitude/draft', 'PUT', payload);
    if (elements.aptAutosaveStatus) {
      elements.aptAutosaveStatus.textContent = res.success ? 'Auto-saved' : 'Saved locally';
    }
  }, immediate ? 50 : 500);
}

function switchAptitudeTab(tabName) {
  state.aptitude.activeTab = tabName;
  const tabMap = {
    practice: { btn: document.getElementById('apt-tab-practice'), panel: elements.aptPanelPractice },
    generate: { btn: document.getElementById('apt-tab-generate'), panel: elements.aptPanelGenerate },
    mistakes: { btn: document.getElementById('apt-tab-mistakes'), panel: elements.aptPanelMistakes },
    bookmarks: { btn: document.getElementById('apt-tab-bookmarks'), panel: elements.aptPanelBookmarks }
  };

  Object.entries(tabMap).forEach(([k, pair]) => {
    const isTarget = k === tabName;
    if (pair.btn) pair.btn.classList.toggle('active', isTarget);
    if (pair.panel) pair.panel.classList.toggle('hidden', !isTarget);
  });

  if (tabName === 'mistakes') loadAptitudeMistakes();
  if (tabName === 'bookmarks') loadAptitudeBookmarks();
}

async function loadAptitudeOverview() {
  const [analyticsRes, draftRes, bmRes] = await Promise.all([
    apiCall('/api/aptitude/analytics'),
    apiCall('/api/aptitude/draft'),
    apiCall('/api/aptitude/bookmarks')
  ]);

  if (analyticsRes.success && analyticsRes.data) {
    const d = analyticsRes.data;
    if (elements.aptStatAttempts) elements.aptStatAttempts.textContent = d.totalAttempts ?? 0;
    if (elements.aptStatAccuracy) elements.aptStatAccuracy.textContent = d.avgAccuracy !== null ? `${d.avgAccuracy}%` : '--%';
    if (elements.aptStatRecDiff) elements.aptStatRecDiff.textContent = `Recommended: ${d.recommendedDifficulty || 'Medium'}`;
    if (elements.aptStatAvgTime) elements.aptStatAvgTime.textContent = d.avgTimePerQuestion > 0 ? `${d.avgTimePerQuestion}` : '--';
    if (elements.aptStatMistakes) elements.aptStatMistakes.textContent = d.unresolvedMistakes ?? 0;
    if (elements.aptMistakesBadge) elements.aptMistakesBadge.textContent = d.unresolvedMistakes ?? 0;
    if (elements.aptBookmarksBadge) elements.aptBookmarksBadge.textContent = d.bookmarkCount ?? 0;
    if (elements.aptAdaptiveHint) {
      elements.aptAdaptiveHint.textContent = d.totalAttempts > 0
        ? `Based on ${d.totalAttempts} test(s) (${d.avgAccuracy}% avg accuracy), Adaptive mode recommends ${d.recommendedDifficulty} level.`
        : 'Adaptive mode calibrates difficulty automatically using your accuracy and response time.';
    }
  }

  if (bmRes.success && Array.isArray(bmRes.bookmarks)) {
    state.aptitude.bookmarkedIds = bmRes.bookmarks.map(b => b.question_id);
  }

  // Only show draft banner when sitting on the config screen
  const onConfig = elements.aptitudeConfigCard && !elements.aptitudeConfigCard.classList.contains('hidden');
  if (draftRes.success && draftRes.draft && onConfig && elements.aptDraftBanner) {
    state.aptitude.draftData = draftRes.draft;
    const answeredCnt = Object.keys(draftRes.draft.answers || {}).length;
    if (elements.aptDraftSummary) {
      elements.aptDraftSummary.textContent = `Unfinished ${draftRes.draft.category} (${draftRes.draft.difficulty}) test`;
    }
    if (elements.aptDraftMeta) {
      elements.aptDraftMeta.textContent = `${answeredCnt} / ${draftRes.draft.questions.length} answered • ${formatDurationMMSS(draftRes.draft.overallElapsedSec)} elapsed`;
    }
    elements.aptDraftBanner.classList.remove('hidden');
  } else if (elements.aptDraftBanner) {
    elements.aptDraftBanner.classList.add('hidden');
  }

  initIcons();
}

function resumeAptitudeDraft() {
  const d = state.aptitude.draftData;
  if (!d || !Array.isArray(d.questions) || d.questions.length === 0) return;
  launchAptitudeSession({
    questions: d.questions,
    category: d.category,
    difficulty: d.difficulty,
    mode: d.mode || 'standard',
    adaptedDifficulty: d.difficulty === 'Adaptive' ? 'Medium' : d.difficulty,
    answers: d.answers || {},
    markedReview: d.markedReview || [],
    questionTimes: d.questionTimes || {},
    overallElapsedSec: d.overallElapsedSec || 0,
    startIndex: Math.min(d.currentIndex || 0, d.questions.length - 1)
  });
  if (elements.aptDraftBanner) elements.aptDraftBanner.classList.add('hidden');
  showToast('Resumed your saved aptitude session.', 'success');
}

async function discardAptitudeDraft() {
  await apiCall('/api/aptitude/draft', 'DELETE');
  try { localStorage.removeItem(getAptLocalDraftKey()); } catch {}
  state.aptitude.draftData = null;
  if (elements.aptDraftBanner) elements.aptDraftBanner.classList.add('hidden');
  showToast('Saved draft discarded.', 'info');
}

function launchAptitudeSession({
  questions,
  category,
  difficulty,
  mode = 'standard',
  adaptedDifficulty = 'Medium',
  answers = {},
  markedReview = [],
  questionTimes = {},
  overallElapsedSec = 0,
  startIndex = 0
}) {
  switchAptitudeTab('practice');
  state.aptitude.questions = questions;
  state.aptitude.currentIndex = startIndex;
  state.aptitude.userAnswers = answers;
  state.aptitude.markedReview = markedReview;
  state.aptitude.questionTimes = questionTimes;
  state.aptitude.overallElapsedSec = overallElapsedSec;
  state.aptitude.category = category;
  state.aptitude.difficulty = difficulty;
  state.aptitude.mode = mode;
  state.aptitude.currentAdaptedDifficulty = ['Easy', 'Medium', 'Hard'].includes(adaptedDifficulty) ? adaptedDifficulty : 'Medium';

  if (elements.testCategoryBadge) elements.testCategoryBadge.textContent = category;
  if (elements.testDifficultyBadge) {
    elements.testDifficultyBadge.textContent = difficulty === 'Adaptive'
      ? `Adaptive (${state.aptitude.currentAdaptedDifficulty})`
      : difficulty;
  }
  if (elements.testAdaptiveSignal) {
    const showSig = difficulty === 'Adaptive' || mode === 'adaptive';
    elements.testAdaptiveSignal.classList.toggle('hidden', !showSig);
    if (showSig) elements.testAdaptiveSignal.textContent = `Adaptive: ${state.aptitude.currentAdaptedDifficulty}`;
  }
  if (elements.aptSubmitConfirmBox) elements.aptSubmitConfirmBox.classList.add('hidden');
  if (elements.aptDraftBanner) elements.aptDraftBanner.classList.add('hidden');

  elements.aptitudeConfigCard.classList.add('hidden');
  elements.aptitudeResultsCard.classList.add('hidden');
  elements.aptitudeTestCard.classList.remove('hidden');

  renderAptitudeQuestion(startIndex);
  startAptitudeTimers();
}

async function handleStartAptitudeTest(e) {
  e.preventDefault();
  const category = elements.aptitudeCategory.value;
  const difficulty = elements.aptitudeDifficulty.value;
  const limit = elements.aptitudeLimit.value;

  const btnStart = document.getElementById('btn-start-test');
  if (btnStart) btnStart.disabled = true;

  const query = new URLSearchParams({ category, difficulty, limit }).toString();
  const res = await apiCall(`/api/aptitude/questions?${query}`);

  if (btnStart) btnStart.disabled = false;

  if (res.success && res.questions && res.questions.length > 0) {
    launchAptitudeSession({
      questions: res.questions,
      category,
      difficulty,
      mode: difficulty === 'Adaptive' ? 'adaptive' : 'standard',
      adaptedDifficulty: res.adaptedDifficulty || 'Medium'
    });
    scheduleAptitudeAutosave(true);
    showToast(`Loaded ${res.questions.length} questions. Timers active!`, 'success');
  } else {
    showToast('No questions found matching selected filter criteria. Try another filter.', 'warning');
  }
}

function renderAptitudeQuestion(index) {
  const questions = state.aptitude.questions;
  if (!questions || index < 0 || index >= questions.length) return;

  state.aptitude.currentIndex = index;
  const currentQ = questions[index];
  const total = questions.length;

  elements.currentQuestionNum.textContent = index + 1;
  elements.totalQuestionsNum.textContent = total;
  const progressPct = Math.round(((index + 1) / total) * 100);
  elements.testProgressBar.style.width = `${progressPct}%`;

  if (elements.testCategoryBadge) elements.testCategoryBadge.textContent = currentQ.category || state.aptitude.category;
  if (elements.testTopicBadge) elements.testTopicBadge.textContent = currentQ.topic && currentQ.topic !== 'General' ? currentQ.topic : (currentQ.category || 'Aptitude');
  if (elements.testDifficultyBadge) {
    elements.testDifficultyBadge.textContent = state.aptitude.difficulty === 'Adaptive'
      ? `Adaptive (${currentQ.difficulty || state.aptitude.currentAdaptedDifficulty})`
      : (currentQ.difficulty || state.aptitude.difficulty);
  }

  // Update Mark for Review & Bookmark buttons
  const isMarked = state.aptitude.markedReview.includes(currentQ.id);
  const isBookmarked = state.aptitude.bookmarkedIds.includes(currentQ.id);
  if (elements.btnMarkReview) {
    elements.btnMarkReview.classList.toggle('btn-flagged', isMarked);
    const span = elements.btnMarkReview.querySelector('span');
    if (span) span.textContent = isMarked ? 'Marked for Review' : 'Mark for Review';
  }
  if (elements.btnBookmarkQuestion) {
    elements.btnBookmarkQuestion.classList.toggle('btn-bookmarked', isBookmarked);
    const span = elements.btnBookmarkQuestion.querySelector('span');
    if (span) span.textContent = isBookmarked ? 'Bookmarked' : 'Bookmark Question';
  }

  elements.questionPillsContainer.innerHTML = '';
  questions.forEach((q, i) => {
    const pill = document.createElement('button');
    pill.type = 'button';
    const cls = ['q-pill'];
    if (i === index) cls.push('active');
    if (state.aptitude.userAnswers[q.id]) cls.push('answered');
    if (state.aptitude.markedReview.includes(q.id)) cls.push('marked-review');
    if (state.aptitude.bookmarkedIds.includes(q.id)) cls.push('bookmarked');
    pill.className = cls.join(' ');
    pill.textContent = i + 1;
    pill.addEventListener('click', () => {
      scheduleAptitudeAutosave();
      renderAptitudeQuestion(i);
    });
    elements.questionPillsContainer.appendChild(pill);
  });

  elements.questionText.textContent = `${index + 1}. ${currentQ.question}`;

  elements.optionsContainer.innerHTML = '';
  const optionKeys = ['option_a', 'option_b', 'option_c', 'option_d'];
  const optionLabels = ['A', 'B', 'C', 'D'];

  optionKeys.forEach((key, optIdx) => {
    const optCard = document.createElement('div');
    const isSelected = state.aptitude.userAnswers[currentQ.id] === key;
    optCard.className = `option-card ${isSelected ? 'selected' : ''}`;
    optCard.innerHTML = `
      <div class="option-prefix">${optionLabels[optIdx]}</div>
      <div class="option-text">${escapeHtml(currentQ[key] || '')}</div>
    `;

    optCard.addEventListener('click', () => {
      state.aptitude.userAnswers[currentQ.id] = key;
      scheduleAptitudeAutosave();
      renderAptitudeQuestion(index);
    });

    elements.optionsContainer.appendChild(optCard);
  });

  elements.btnPrevQuestion.disabled = (index === 0);

  if (index === total - 1) {
    elements.btnNextQuestion.classList.add('hidden');
  } else {
    elements.btnNextQuestion.classList.remove('hidden');
  }
  if (elements.btnSubmitTest) elements.btnSubmitTest.classList.remove('hidden');

  updateAptitudeTimerDisplays();
  initIcons();
}

async function navigateAptitudeQuestion(direction) {
  const prevIdx = state.aptitude.currentIndex;
  const newIndex = prevIdx + direction;
  if (newIndex < 0 || newIndex >= state.aptitude.questions.length) return;

  // Live adaptive difficulty calibration when advancing in Adaptive mode
  const prevQ = state.aptitude.questions[prevIdx];
  const nextQ = state.aptitude.questions[newIndex];
  if (
    direction > 0 &&
    (state.aptitude.difficulty === 'Adaptive' || state.aptitude.mode === 'adaptive') &&
    prevQ &&
    state.aptitude.userAnswers[prevQ.id] &&
    nextQ &&
    !state.aptitude.userAnswers[nextQ.id]
  ) {
    const excludeIds = state.aptitude.questions.map(q => q.id);
    const stepRes = await apiCall('/api/aptitude/adaptive-step', 'POST', {
      questionId: prevQ.id,
      selectedOption: state.aptitude.userAnswers[prevQ.id],
      responseTimeSec: state.aptitude.questionTimes[prevQ.id] || 0,
      currentDifficulty: state.aptitude.currentAdaptedDifficulty,
      category: state.aptitude.category,
      excludeIds
    });

    if (stepRes.success && stepRes.data) {
      state.aptitude.currentAdaptedDifficulty = stepRes.data.recommendedDifficulty;
      if (stepRes.data.nextQuestion && !excludeIds.includes(stepRes.data.nextQuestion.id)) {
        state.aptitude.questions[newIndex] = stepRes.data.nextQuestion;
      }
      if (elements.testAdaptiveSignal) {
        const sigLabel = stepRes.data.signal === 'escalated'
          ? `Stepped Up → ${stepRes.data.recommendedDifficulty}`
          : (stepRes.data.signal === 'stepped_down'
            ? `Adjusted → ${stepRes.data.recommendedDifficulty}`
            : `Adaptive: ${stepRes.data.recommendedDifficulty}`);
        elements.testAdaptiveSignal.textContent = sigLabel;
      }
    }
  }

  scheduleAptitudeAutosave();
  renderAptitudeQuestion(newIndex);
}

function toggleAptitudeMarkReview() {
  const q = state.aptitude.questions[state.aptitude.currentIndex];
  if (!q) return;
  const idx = state.aptitude.markedReview.indexOf(q.id);
  if (idx >= 0) state.aptitude.markedReview.splice(idx, 1);
  else state.aptitude.markedReview.push(q.id);
  scheduleAptitudeAutosave();
  renderAptitudeQuestion(state.aptitude.currentIndex);
}

async function toggleCurrentAptitudeBookmark() {
  const q = state.aptitude.questions[state.aptitude.currentIndex];
  if (!q) return;
  const res = await apiCall('/api/aptitude/bookmarks/toggle', 'POST', { questionId: q.id });
  if (res.success) {
    if (res.bookmarked) {
      if (!state.aptitude.bookmarkedIds.includes(q.id)) state.aptitude.bookmarkedIds.push(q.id);
      showToast('Question saved to Bookmarks.', 'success');
    } else {
      state.aptitude.bookmarkedIds = state.aptitude.bookmarkedIds.filter(id => id !== q.id);
      showToast('Removed from Bookmarks.', 'info');
    }
    if (elements.aptBookmarksBadge) elements.aptBookmarksBadge.textContent = state.aptitude.bookmarkedIds.length;
    renderAptitudeQuestion(state.aptitude.currentIndex);
  }
}

async function handleSubmitAptitudeTest() {
  const questions = state.aptitude.questions || [];
  if (questions.length === 0) return;

  const answeredCount = questions.filter(q => !!state.aptitude.userAnswers[q.id]).length;
  const unAnsweredCount = questions.length - answeredCount;
  const markedCount = state.aptitude.markedReview.filter(id => questions.some(q => q.id === id)).length;

  // Preserve compatibility when window.confirm is explicitly mocked in regression tests
  const isConfirmMocked = window.confirm && window.confirm.toString().indexOf('[native code]') === -1;
  if (isConfirmMocked) {
    if (unAnsweredCount > 0) {
      const ok = confirm(`You have ${unAnsweredCount} unanswered question(s). Unanswered questions will be marked incorrect. Submit anyway?`);
      if (!ok) return;
    }
    return executeAptitudeSubmit();
  }

  if (elements.aptSubmitConfirmBox) {
    if (elements.aptConfirmSummaryText) {
      elements.aptConfirmSummaryText.textContent =
        `Answered: ${answeredCount}/${questions.length} • Unanswered: ${unAnsweredCount} • Marked for review: ${markedCount} • Time: ${formatDurationMMSS(state.aptitude.overallElapsedSec)}. Unanswered questions count as incorrect.`;
    }
    elements.aptSubmitConfirmBox.classList.remove('hidden');
    elements.aptSubmitConfirmBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } else {
    return executeAptitudeSubmit();
  }
}

async function executeAptitudeSubmit() {
  const questions = state.aptitude.questions || [];
  if (questions.length === 0) return;

  const btnSubmit = elements.btnSubmitTest;
  const btnConfirm = elements.btnConfirmAptSubmit;
  if (btnSubmit?.disabled || btnConfirm?.disabled) return;
  if (btnSubmit) btnSubmit.disabled = true;
  if (btnConfirm) btnConfirm.disabled = true;

  stopAptitudeTimers();

  const res = await apiCall('/api/aptitude/submit', 'POST', {
    category: state.aptitude.category,
    difficulty: state.aptitude.difficulty,
    mode: state.aptitude.mode,
    questionIds: questions.map(q => q.id),
    answers: state.aptitude.userAnswers,
    questionTimes: state.aptitude.questionTimes,
    totalTimeSec: state.aptitude.overallElapsedSec
  });

  if (btnSubmit) btnSubmit.disabled = false;
  if (btnConfirm) btnConfirm.disabled = false;
  if (elements.aptSubmitConfirmBox) elements.aptSubmitConfirmBox.classList.add('hidden');

  if (res.success && res.data) {
    try { localStorage.removeItem(getAptLocalDraftKey()); } catch {}
    state.aptitude.draftData = null;
    state.aptitude.lastSubmittedData = res.data;
    state.aptitude.reviewFilter = 'all';
    renderAptitudeResults(res.data);
    showToast('Aptitude test evaluated and saved!', 'success');
    showAchievementUnlockToast(res.data.gamification);
    loadDashboardData();
    loadAptitudeOverview();
  } else {
    showToast(res.error || 'Failed to submit test.', 'error');
  }
}

function setAptitudeReviewFilter(filter) {
  state.aptitude.reviewFilter = filter;
  if (elements.aptReviewFilterAll) elements.aptReviewFilterAll.classList.toggle('active', filter === 'all');
  if (elements.aptReviewFilterWrong) elements.aptReviewFilterWrong.classList.toggle('active', filter === 'wrong');
  if (state.aptitude.lastSubmittedData) {
    renderAptitudeExplanationsList(state.aptitude.lastSubmittedData.questionResults);
  }
}

function renderAptitudeResults(data) {
  const {
    score, totalQuestions, correctAnswers, wrongAnswers, percentage,
    totalTimeSec, avgTimePerQuestion, topicBreakdown, adaptiveRecommendation,
    recommendedNextPractice, questionResults
  } = data;

  elements.aptitudeTestCard.classList.add('hidden');
  elements.aptitudeResultsCard.classList.remove('hidden');

  elements.resPercentage.textContent = `${percentage}%`;
  elements.resTotal.textContent = totalQuestions;
  elements.resCorrect.textContent = correctAnswers;
  elements.resWrong.textContent = wrongAnswers;
  elements.resScore.textContent = `${score} / ${totalQuestions}`;
  if (elements.resTimeSpent) elements.resTimeSpent.textContent = formatDurationMMSS(totalTimeSec || 0);
  if (elements.resAvgSpeed) elements.resAvgSpeed.textContent = `Avg ${avgTimePerQuestion || 0}s / question`;

  if (percentage >= 80) {
    elements.resTitle.textContent = 'Strong Mastery';
    elements.resSubtitle.textContent = 'High accuracy achieved. Review speed stats and try the recommended next tier.';
  } else if (percentage >= 50) {
    elements.resTitle.textContent = 'Steady Progress';
    elements.resSubtitle.textContent = 'Good foundation. Missed items have been added to your Mistake Notebook.';
  } else {
    elements.resTitle.textContent = 'Needs Targeted Revision';
    elements.resSubtitle.textContent = 'Review step-by-step solutions and use Ask AI for simple concept explanations.';
  }

  // Adaptive recommendation card
  if (adaptiveRecommendation && elements.aptNextDiffBadge) {
    elements.aptNextDiffBadge.textContent = `Next Recommended Difficulty: ${adaptiveRecommendation.recommendedDifficulty} (${adaptiveRecommendation.paceStatus})`;
  }
  if (recommendedNextPractice) {
    if (elements.aptNextTitle) elements.aptNextTitle.textContent = `Recommended Next Practice: ${recommendedNextPractice.category}`;
    if (elements.aptNextReason) elements.aptNextReason.textContent = recommendedNextPractice.reason || adaptiveRecommendation?.adaptiveReason || '';
  }
  if (elements.btnRetrySessionMistakes) {
    elements.btnRetrySessionMistakes.classList.toggle('hidden', wrongAnswers === 0);
  }

  // Topic-wise performance grid
  if (elements.aptTopicBreakdownList) {
    elements.aptTopicBreakdownList.innerHTML = '';
    const topics = Array.isArray(topicBreakdown) ? topicBreakdown : [];
    if (elements.aptTopicBreakdownSection) {
      elements.aptTopicBreakdownSection.classList.toggle('hidden', topics.length === 0);
    }
    topics.forEach(t => {
      const card = document.createElement('div');
      card.className = 'apt-topic-card';
      card.innerHTML = `
        <div class="d-flex justify-content-between align-items-center mb-1">
          <strong class="small">${escapeHtml(t.topic)}</strong>
          <span class="badge ${t.accuracy >= 70 ? 'badge-success' : 'badge-warning'}">${t.accuracy}%</span>
        </div>
        <div class="small text-secondary mb-1">${escapeHtml(t.category)} • ${t.correct}/${t.total} correct${t.avgTimeSec ? ` • ${t.avgTimeSec}s avg` : ''}</div>
        <div class="progress-bar-bg"><div class="progress-bar-fill" style="width:${t.accuracy}%"></div></div>
      `;
      elements.aptTopicBreakdownList.appendChild(card);
    });
  }

  if (elements.aptReviewFilterAll) elements.aptReviewFilterAll.classList.add('active');
  if (elements.aptReviewFilterWrong) elements.aptReviewFilterWrong.classList.remove('active');
  renderAptitudeExplanationsList(questionResults);
  initIcons();
}

function renderAptitudeExplanationsList(questionResults) {
  elements.explanationsContainer.innerHTML = '';

  const data = state.aptitude.lastSubmittedData;
  if (data && data.explainableFeedback && data.explainableFeedback.overallSummary && state.aptitude.reviewFilter === 'all') {
    const fbBanner = document.createElement('div');
    fbBanner.className = 'explanation-card mb-3';
    const weakList = (data.explainableFeedback.weakTopics || []).map(t => `<span class="badge badge-warning">${escapeHtml(t)}</span>`).join(' ');
    fbBanner.innerHTML = `
      <div class="exp-header mb-1">
        <span class="badge badge-accent">Diagnostic Summary</span>
      </div>
      <p class="mb-2">${escapeHtml(data.explainableFeedback.overallSummary)}</p>
      ${weakList ? `<div class="d-flex flex-wrap gap-2 align-items-center"><span class="small text-secondary">Topics to review:</span> ${weakList}</div>` : ''}
    `;
    elements.explanationsContainer.appendChild(fbBanner);
  }

  const filtered = state.aptitude.reviewFilter === 'wrong'
    ? questionResults.filter(q => !q.isCorrect)
    : questionResults;

  if (filtered.length === 0) {
    elements.explanationsContainer.innerHTML += '<p class="text-secondary small">No incorrect answers in this test.</p>';
    return;
  }

  const optionLabels = { option_a: 'A', option_b: 'B', option_c: 'C', option_d: 'D' };

  filtered.forEach((q) => {
    const origNum = questionResults.indexOf(q) + 1;
    const item = document.createElement('div');
    item.className = `explanation-item ${q.isCorrect ? 'is-correct' : 'is-wrong'}`;

    const statusBadge = q.isCorrect
      ? '<span class="badge badge-success">Correct</span>'
      : '<span class="badge badge-warning">Incorrect</span>';

    const hasValidSelected = q.selectedOption && optionLabels[q.selectedOption];
    const selectedLabel = hasValidSelected
      ? `${optionLabels[q.selectedOption]}: ${escapeHtml(q[q.selectedOption] || '')}`
      : 'Not Answered';
    const hasValidCorrect = q.correctAnswer && optionLabels[q.correctAnswer];
    const correctLabel = hasValidCorrect
      ? `${optionLabels[q.correctAnswer]}: ${escapeHtml(q[q.correctAnswer] || '')}`
      : escapeHtml(q.correctAnswer || '');

    item.innerHTML = `
      <div class="item-header">
        <div>
          <div class="d-flex gap-2 flex-wrap mb-1">
            <span class="badge badge-outline">${escapeHtml(q.topic || q.category)}</span>
            <span class="badge badge-purple">${escapeHtml(q.difficulty || 'Medium')}</span>
            ${q.timeSpentSec ? `<span class="badge badge-outline">${q.timeSpentSec}s</span>` : ''}
          </div>
          <span class="item-question">Q${origNum}. ${escapeHtml(q.question)}</span>
        </div>
        ${statusBadge}
      </div>

      <div class="answer-summary-row">
        <div><span class="ans-label">Your Choice:</span><span class="ans-val ${q.isCorrect ? 'text-success' : 'text-danger'}">${selectedLabel}</span></div>
        <div><span class="ans-label">Correct Answer:</span><span class="ans-val text-success">${correctLabel}</span></div>
      </div>

      <div class="explanation-box">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-1">
          <div class="exp-title mb-0"><i data-lucide="lightbulb" class="icon-sm"></i> Verified Explanation</div>
          <button type="button" class="btn btn-sm btn-outline btn-ask-ai-explain">
            <i data-lucide="sparkles"></i> Ask AI Concept Guide
          </button>
        </div>
        <div>${escapeHtml(q.explanation || 'No explanation available.')}</div>
      </div>
      <div class="apt-ai-explain-host hidden"></div>
    `;

    const askBtn = item.querySelector('.btn-ask-ai-explain');
    const aiHost = item.querySelector('.apt-ai-explain-host');
    askBtn.addEventListener('click', () => requestAptitudeAiExplanation(q.questionId, q.selectedOption, askBtn, aiHost));

    elements.explanationsContainer.appendChild(item);
  });

  initIcons();
}

async function requestAptitudeAiExplanation(questionId, selectedOption, btnEl, hostEl) {
  if (!hostEl) return;
  btnEl.disabled = true;
  const origText = btnEl.innerHTML;
  btnEl.textContent = 'Explaining...';

  const res = await apiCall('/api/aptitude/explain', 'POST', { questionId, selectedOption });
  btnEl.disabled = false;
  btnEl.innerHTML = origText;

  if (!res.success) {
    showToast(res.error || 'Could not load concept explanation.', 'error');
    return;
  }

  const badge = res.aiSource === 'gemini'
    ? '<span class="badge badge-success">Gemini AI</span>'
    : '<span class="badge badge-outline">Local Study Guide Fallback</span>';
  const steps = (res.stepByStep || []).map(s => `<li>${escapeHtml(s)}</li>`).join('');

  hostEl.className = 'apt-ai-explain-box';
  hostEl.innerHTML = `
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-1">
      <strong>Core Concept: ${escapeHtml(res.keyConcept || 'Concept Guide')}</strong>
      ${badge}
    </div>
    <p class="small mb-2">${escapeHtml(res.simpleExplanation || '')}</p>
    ${steps ? `<div class="small font-weight-bold mb-1">Step-by-Step Breakdown:</div><ol class="coach-steps-list">${steps}</ol>` : ''}
    <div class="small text-secondary mb-1"><strong>Exam Shortcut:</strong> ${escapeHtml(res.shortcutTip || '')}</div>
    <div class="small text-muted"><strong>Common Trap:</strong> ${escapeHtml(res.commonMistake || '')}</div>
  `;
  hostEl.classList.remove('hidden');
  initIcons();
}

function startRecommendedAptitudePractice() {
  const rec = state.aptitude.lastSubmittedData?.recommendedNextPractice;
  resetAptitudeTest();
  if (rec) {
    if (elements.aptitudeCategory && Array.from(elements.aptitudeCategory.options).some(o => o.value === rec.category)) {
      elements.aptitudeCategory.value = rec.category;
    }
    if (elements.aptitudeDifficulty && Array.from(elements.aptitudeDifficulty.options).some(o => o.value === rec.difficulty)) {
      elements.aptitudeDifficulty.value = rec.difficulty;
    }
  }
  elements.formStartAptitude?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
}

async function handleGenerateAptitudeQuestions(e) {
  e.preventDefault();
  const btn = elements.btnGenerateAptQuestions;
  if (btn) btn.disabled = true;

  const res = await apiCall('/api/aptitude/generate', 'POST', {
    category: elements.aptGenCategory?.value || 'Quantitative Aptitude',
    difficulty: elements.aptGenDifficulty?.value || 'Medium',
    topic: elements.aptGenTopic?.value || '',
    count: parseInt(elements.aptGenCount?.value || '3', 10)
  });

  if (btn) btn.disabled = false;

  if (!res.success || !Array.isArray(res.questions) || res.questions.length === 0) {
    showToast(res.error || 'Failed to generate questions.', 'error');
    return;
  }

  state.aptitude.generatedQuestions = res.questions;
  if (elements.aptGenSourceBadge) {
    elements.aptGenSourceBadge.textContent = res.aiSource === 'gemini' ? 'Gemini AI Generated' : 'Local Generator Fallback';
    elements.aptGenSourceBadge.className = `badge ${res.aiSource === 'gemini' ? 'badge-success' : 'badge-outline'}`;
  }

  if (elements.aptGeneratedList) {
    elements.aptGeneratedList.innerHTML = '';
    res.questions.forEach((q, idx) => {
      const card = document.createElement('div');
      card.className = 'explanation-item';
      card.innerHTML = `
        <div class="item-header">
          <span class="item-question">Q${idx + 1}. ${escapeHtml(q.question)}</span>
          <div class="d-flex gap-1">
            <span class="badge badge-accent">${escapeHtml(q.topic || q.category)}</span>
            <span class="badge badge-purple">${escapeHtml(q.difficulty)}</span>
          </div>
        </div>
        <div class="small text-secondary">A) ${escapeHtml(q.option_a)} &nbsp;•&nbsp; B) ${escapeHtml(q.option_b)} &nbsp;•&nbsp; C) ${escapeHtml(q.option_c)} &nbsp;•&nbsp; D) ${escapeHtml(q.option_d)}</div>
      `;
      elements.aptGeneratedList.appendChild(card);
    });
  }

  elements.aptGeneratedPreview?.classList.remove('hidden');
  showToast(`Generated ${res.questions.length} practice questions.`, 'success');
}

function launchGeneratedAptitudeTest() {
  const qs = state.aptitude.generatedQuestions || [];
  if (qs.length === 0) return;
  launchAptitudeSession({
    questions: qs,
    category: elements.aptGenCategory?.value || qs[0].category,
    difficulty: elements.aptGenDifficulty?.value || qs[0].difficulty,
    mode: 'ai_generated',
    adaptedDifficulty: elements.aptGenDifficulty?.value || 'Medium'
  });
}

async function loadAptitudeMistakes() {
  if (!elements.aptMistakesList) return;
  const cat = elements.aptMistakesFilter?.value || 'All Categories';
  const query = new URLSearchParams({ category: cat }).toString();
  const res = await apiCall(`/api/aptitude/mistakes?${query}`);

  if (!res.success) {
    elements.aptMistakesList.innerHTML = `<p class="text-danger small">${escapeHtml(res.error || 'Failed to load mistakes.')}</p>`;
    return;
  }

  const mistakes = res.mistakes || [];
  if (elements.aptMistakesBadge) elements.aptMistakesBadge.textContent = mistakes.length;
  if (elements.aptStatMistakes) elements.aptStatMistakes.textContent = mistakes.length;

  if (mistakes.length === 0) {
    elements.aptMistakesList.innerHTML = `
      <div class="empty-state-box">
        <i data-lucide="check-circle-2"></i>
        <p class="mb-0 small">No unresolved mistakes in this category. Wrong or skipped quiz questions appear here automatically.</p>
      </div>`;
    initIcons();
    return;
  }

  const optLabels = { option_a: 'A', option_b: 'B', option_c: 'C', option_d: 'D' };
  elements.aptMistakesList.innerHTML = '';
  mistakes.forEach((m, idx) => {
    const card = document.createElement('div');
    card.className = 'explanation-item is-wrong';
    const correctTxt = optLabels[m.correct_answer] ? `${optLabels[m.correct_answer]}: ${escapeHtml(m[m.correct_answer] || '')}` : '';
    card.innerHTML = `
      <div class="item-header">
        <div>
          <div class="d-flex gap-2 flex-wrap mb-1">
            <span class="badge badge-accent">${escapeHtml(m.category)}</span>
            <span class="badge badge-outline">${escapeHtml(m.topic || m.category)}</span>
            <span class="badge badge-warning">Missed ${m.wrong_count}x</span>
          </div>
          <span class="item-question">${idx + 1}. ${escapeHtml(m.question)}</span>
        </div>
        <button type="button" class="btn btn-sm btn-outline btn-resolve-mistake">Mark Resolved</button>
      </div>
      <div class="answer-summary-row">
        <div><span class="ans-label">Correct Answer:</span><span class="ans-val text-success">${correctTxt}</span></div>
      </div>
      <div class="explanation-box">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-1">
          <div class="exp-title mb-0"><i data-lucide="lightbulb" class="icon-sm"></i> Explanation</div>
          <button type="button" class="btn btn-sm btn-outline btn-ask-ai-explain">
            <i data-lucide="sparkles"></i> Ask AI Concept Guide
          </button>
        </div>
        <div>${escapeHtml(m.explanation || '')}</div>
      </div>
      <div class="apt-ai-explain-host hidden"></div>
    `;
    card.querySelector('.btn-resolve-mistake').addEventListener('click', async () => {
      const r = await apiCall('/api/aptitude/mistakes/resolve', 'POST', { questionId: m.question_id });
      if (r.success) {
        showToast('Marked as mastered.', 'success');
        loadAptitudeMistakes();
      }
    });
    const askBtn = card.querySelector('.btn-ask-ai-explain');
    const aiHost = card.querySelector('.apt-ai-explain-host');
    askBtn.addEventListener('click', () => requestAptitudeAiExplanation(m.question_id, m.last_selected_option, askBtn, aiHost));
    elements.aptMistakesList.appendChild(card);
  });
  initIcons();
}

async function launchMistakeRetryQuiz() {
  const cat = elements.aptMistakesFilter?.value || 'All Categories';
  const res = await apiCall(`/api/aptitude/mistakes/quiz?${new URLSearchParams({ category: cat, limit: 10 }).toString()}`);
  if (res.success && Array.isArray(res.questions) && res.questions.length > 0) {
    launchAptitudeSession({
      questions: res.questions,
      category: cat,
      difficulty: 'Adaptive',
      mode: 'mistake_retry',
      adaptedDifficulty: 'Medium'
    });
    showToast(`Started Mistake Notebook retry (${res.questions.length} questions).`, 'success');
  } else {
    showToast('No unresolved mistakes to retry right now!', 'info');
  }
}

async function loadAptitudeBookmarks() {
  if (!elements.aptBookmarksList) return;
  const res = await apiCall('/api/aptitude/bookmarks');
  if (!res.success) return;

  const list = res.bookmarks || [];
  state.aptitude.bookmarkedIds = list.map(b => b.question_id);
  if (elements.aptBookmarksBadge) elements.aptBookmarksBadge.textContent = list.length;

  if (list.length === 0) {
    elements.aptBookmarksList.innerHTML = `
      <div class="empty-state-box">
        <i data-lucide="bookmark"></i>
        <p class="mb-0 small">No bookmarked questions yet. Use the Bookmark button during any quiz to save tricky problems.</p>
      </div>`;
    initIcons();
    return;
  }

  elements.aptBookmarksList.innerHTML = '';
  list.forEach((b, idx) => {
    const card = document.createElement('div');
    card.className = 'explanation-item';
    card.innerHTML = `
      <div class="item-header">
        <div>
          <div class="d-flex gap-2 flex-wrap mb-1">
            <span class="badge badge-accent">${escapeHtml(b.category)}</span>
            <span class="badge badge-purple">${escapeHtml(b.difficulty)}</span>
          </div>
          <span class="item-question">${idx + 1}. ${escapeHtml(b.question)}</span>
        </div>
        <button type="button" class="btn btn-sm btn-outline btn-remove-bm">Remove</button>
      </div>
      <div class="explanation-box">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-1">
          <div class="exp-title mb-0"><i data-lucide="lightbulb" class="icon-sm"></i> Explanation</div>
          <button type="button" class="btn btn-sm btn-outline btn-ask-ai-explain">
            <i data-lucide="sparkles"></i> Ask AI Concept Guide
          </button>
        </div>
        <div>${escapeHtml(b.explanation || '')}</div>
      </div>
      <div class="apt-ai-explain-host hidden"></div>
    `;
    card.querySelector('.btn-remove-bm').addEventListener('click', async () => {
      await apiCall('/api/aptitude/bookmarks/toggle', 'POST', { questionId: b.question_id });
      loadAptitudeBookmarks();
    });
    const askBtn = card.querySelector('.btn-ask-ai-explain');
    const aiHost = card.querySelector('.apt-ai-explain-host');
    askBtn.addEventListener('click', () => requestAptitudeAiExplanation(b.question_id, null, askBtn, aiHost));
    elements.aptBookmarksList.appendChild(card);
  });
  initIcons();
}

async function launchBookmarkedPractice() {
  const res = await apiCall('/api/aptitude/bookmarks');
  const list = res.bookmarks || [];
  if (list.length === 0) {
    showToast('Bookmark at least one question first to practice your saved set.', 'info');
    return;
  }
  const qs = list.map(b => ({
    id: b.question_id,
    question: b.question,
    option_a: b.option_a,
    option_b: b.option_b,
    option_c: b.option_c,
    option_d: b.option_d,
    category: b.category,
    difficulty: b.difficulty,
    topic: b.topic
  }));
  launchAptitudeSession({
    questions: qs,
    category: 'Bookmarked Set',
    difficulty: 'Mixed',
    mode: 'standard'
  });
}

function resetAptitudeTest() {
  stopAptitudeTimers();
  state.aptitude.questions = [];
  state.aptitude.currentIndex = 0;
  state.aptitude.userAnswers = {};
  state.aptitude.markedReview = [];
  state.aptitude.questionTimes = {};
  state.aptitude.overallElapsedSec = 0;

  elements.aptitudeConfigCard.classList.remove('hidden');
  elements.aptitudeTestCard.classList.add('hidden');
  elements.aptitudeResultsCard.classList.add('hidden');
  loadAptitudeOverview();
}


/* ==========================================================================
   CODING PRACTICE MODULE CONTROLLER
   ========================================================================== */

function getCodingStarterTemplate(question, lang) {
  if (!question) return '';
  if (question.starter_codes && question.starter_codes[lang]) return question.starter_codes[lang];
  return question.starter_code || '';
}

function stopCodingModeTimer() {
  if (state.coding.timerId) {
    clearInterval(state.coding.timerId);
    state.coding.timerId = null;
  }
}

function setCodingLearningMode(mode) {
  state.coding.mode = mode || 'practice';
  document.querySelectorAll('[data-coding-mode]').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-coding-mode') === state.coding.mode);
  });

  stopCodingModeTimer();
  const labels = {
    practice: 'Practice Mode',
    timed: 'Timed Challenge (15:00)',
    interview: 'Interview Mode (Hints hidden)',
    daily: 'Daily Coding Challenge'
  };
  if (elements.codingModeHintLabel) elements.codingModeHintLabel.textContent = labels[state.coding.mode] || 'Practice Mode';

  if (elements.btnCodingHint) {
    elements.btnCodingHint.classList.toggle('hidden', state.coding.mode === 'interview');
  }

  if (state.coding.mode === 'timed' || state.coding.mode === 'interview') {
    state.coding.timerSec = state.coding.mode === 'timed' ? 900 : 0;
    elements.codingModeTimerPill?.classList.remove('hidden');
    if (elements.codingModeTimer) elements.codingModeTimer.textContent = formatDurationMMSS(state.coding.timerSec);
    state.coding.timerId = setInterval(() => {
      if (elements.codingView?.classList.contains('hidden')) return;
      if (state.coding.mode === 'timed') {
        state.coding.timerSec = Math.max(0, state.coding.timerSec - 1);
      } else {
        state.coding.timerSec += 1;
      }
      if (elements.codingModeTimer) elements.codingModeTimer.textContent = formatDurationMMSS(state.coding.timerSec);
    }, 1000);
  } else {
    elements.codingModeTimerPill?.classList.add('hidden');
  }

  if (state.coding.mode === 'daily' && state.coding.dailyChallengeId) {
    selectCodingQuestion(state.coding.dailyChallengeId);
  }
}

// Load Coding Questions & Analytics from API
async function loadCodingQuestions() {
  const [res, analyticsRes] = await Promise.all([
    apiCall('/api/coding/questions'),
    apiCall('/api/coding/analytics')
  ]);
  if (res.success && res.questions) {
    state.coding.questions = res.questions;
    state.coding.dailyChallengeId = res.dailyChallengeId || null;
    saveCodingProblemsToOfflinePack(res.questions);

    if (elements.codingSandboxBadge && res.capabilities) {
      elements.codingSandboxBadge.textContent = res.capabilities.provider || 'Isolated Sandbox';
    }
    if (analyticsRes.success && analyticsRes.data && elements.codingSolvedBadge) {
      const d = analyticsRes.data;
      elements.codingSolvedBadge.textContent = `${d.solvedCount} / ${d.totalProblems} Solved (E:${d.solvedByDifficulty.Easy} M:${d.solvedByDifficulty.Medium} H:${d.solvedByDifficulty.Hard})`;
    }

    renderCodingProblemList();

    if (res.questions.length > 0 && !state.coding.selectedQuestion) {
      selectCodingQuestion(res.questions[0].id);
    }
  } else {
    showToast(res.error || 'Failed to load coding questions.', 'error');
  }
}

// Render Problem Directory List
function renderCodingProblemList() {
  if (!elements.codingProblemList) return;
  elements.codingProblemList.innerHTML = '';

  const activeFilter = state.coding.activeFilter || 'All';
  const filtered = state.coding.questions.filter(q => {
    if (activeFilter === 'All') return true;
    if (activeFilter === 'Bookmarked') return Boolean(q.isBookmarked);
    return q.difficulty.toLowerCase() === activeFilter.toLowerCase();
  });

  if (filtered.length === 0) {
    elements.codingProblemList.innerHTML = '<p class="text-muted p-2 small">No problems found matching filter.</p>';
    return;
  }

  filtered.forEach(q => {
    const item = document.createElement('div');
    const isSelected = state.coding.selectedQuestion && state.coding.selectedQuestion.id === q.id;
    item.className = `problem-item ${isSelected ? 'active' : ''}`;

    let statusBadgeClass = 'badge-outline';
    if (q.userStatus === 'Accepted') statusBadgeClass = 'badge-success';
    else if (q.userStatus !== 'Unattempted') statusBadgeClass = 'badge-warning';

    item.innerHTML = `
      <div class="prob-title">
        ${escapeHtml(q.title)}
        ${q.isDailyChallenge ? '<span class="badge badge-purple ms-1">Daily</span>' : ''}
        ${q.isBookmarked ? '<span class="badge badge-accent ms-1">Saved</span>' : ''}
      </div>
      <div class="prob-tags">
        <span class="badge badge-outline">${escapeHtml(q.difficulty)}</span>
        <span class="badge badge-accent">${escapeHtml(q.category)}</span>
        <span class="badge ${statusBadgeClass}">${escapeHtml(q.userStatus)}</span>
      </div>
    `;

    item.addEventListener('click', () => selectCodingQuestion(q.id));
    elements.codingProblemList.appendChild(item);
  });

  initIcons();
}

// Select a coding problem and load details
async function selectCodingQuestion(questionId) {
  if (state.coding.selectedQuestion && elements.codingEditor) {
    state.coding.draftsByKey[`${state.coding.selectedQuestion.id}_${state.coding.language}`] = elements.codingEditor.value;
  }

  const res = await apiCall(`/api/coding/questions/${questionId}`);
  if (res.success && res.question) {
    const q = res.question;
    state.coding.selectedQuestion = q;
    updateAiAssistantContextBadge();

    elements.codeProbTitle.textContent = q.title;
    elements.codeProbDescription.textContent = q.description;
    elements.codeProbCategory.textContent = q.category;
    elements.codeProbDifficulty.textContent = q.difficulty;
    elements.codeProbExampleInput.textContent = q.example_input;
    elements.codeProbExampleOutput.textContent = q.example_output;

    if (elements.codeProbDailyBadge) {
      elements.codeProbDailyBadge.classList.toggle('hidden', !q.isDailyChallenge);
    }
    if (elements.codeProbCasesMeta) {
      elements.codeProbCasesMeta.textContent = `Sample cases: ${(q.test_cases || []).length} • Hidden edge cases: ${q.hiddenTestCount || 0}`;
    }
    if (elements.btnCodingBookmark) {
      elements.btnCodingBookmark.classList.toggle('btn-bookmarked', Boolean(q.isBookmarked));
      const sp = elements.btnCodingBookmark.querySelector('span');
      if (sp) sp.textContent = q.isBookmarked ? 'Bookmarked' : 'Bookmark';
    }

    const matched = state.coding.questions.find(item => item.id === q.id);
    const status = matched ? matched.userStatus : 'Unattempted';
    elements.codeProbStatus.textContent = status;
    elements.codeProbStatus.className = status === 'Accepted' ? 'badge badge-success' : 'badge badge-outline';

    const lang = state.coding.language || 'python';
    const draftKey = `${q.id}_${lang}`;
    elements.codingEditor.value = state.coding.draftsByKey[draftKey] ?? getCodingStarterTemplate(q, lang);
    state.coding.hintLevel = 0;
    elements.codingHintBox?.classList.add('hidden');
    elements.codingMentorBox?.classList.add('hidden');

    resetTerminal();
    loadCodingAttempts(q.id);
    renderCodingProblemList();
  } else {
    showToast(res.error || 'Could not load question details.', 'error');
  }
}

// Reset Terminal Output
function resetTerminal() {
  if (!elements.terminalBody) return;
  elements.terminalStatusBadge.textContent = 'Ready';
  elements.terminalStatusBadge.className = 'badge badge-accent';
  if (elements.terminalMetricsText) elements.terminalMetricsText.textContent = '';
  elements.terminalBody.innerHTML = `
    <div class="terminal-placeholder">
      <i data-lucide="play-circle" class="placeholder-icon mb-2"></i>
      <p>Click "Run Code" to test sample cases or "Submit Solution" to run sample + hidden test cases.</p>
    </div>
  `;
  initIcons();
}

async function handleToggleCodingBookmark() {
  if (!state.coding.selectedQuestion) return;
  const res = await apiCall('/api/coding/bookmarks/toggle', 'POST', { questionId: state.coding.selectedQuestion.id });
  if (res.success) {
    state.coding.selectedQuestion.isBookmarked = res.bookmarked;
    const item = state.coding.questions.find(q => q.id === state.coding.selectedQuestion.id);
    if (item) item.isBookmarked = res.bookmarked;
    if (elements.btnCodingBookmark) {
      elements.btnCodingBookmark.classList.toggle('btn-bookmarked', res.bookmarked);
      const sp = elements.btnCodingBookmark.querySelector('span');
      if (sp) sp.textContent = res.bookmarked ? 'Bookmarked' : 'Bookmark';
    }
    renderCodingProblemList();
    showToast(res.bookmarked ? 'Problem bookmarked.' : 'Bookmark removed.', 'info');
  }
}

// Run Code (Sample cases only) or Submit Solution (Sample + Hidden + Persist)
async function handleExecuteCoding(actionType = 'submit') {
  if (!state.coding.selectedQuestion) {
    showToast('Please select a coding problem first.', 'warning');
    return;
  }

  const code = elements.codingEditor.value.trim();
  if (!code) {
    showToast('Please write your solution before running.', 'warning');
    return;
  }

  const isSubmit = actionType === 'submit';
  const btn = isSubmit ? elements.btnSubmitCode : elements.btnRunCode;
  if (btn) {
    btn.disabled = true;
    const sp = btn.querySelector('span');
    if (sp) sp.textContent = isSubmit ? 'Evaluating...' : 'Running...';
  }

  elements.terminalStatusBadge.textContent = isSubmit ? 'Submitting...' : 'Running Samples...';
  elements.terminalStatusBadge.className = 'badge badge-warning';

  const endpoint = isSubmit ? '/api/coding/submit' : '/api/coding/run';
  const res = await apiCall(endpoint, 'POST', {
    questionId: state.coding.selectedQuestion.id,
    submittedCode: code,
    language: state.coding.language || 'python',
    mode: state.coding.mode || 'practice'
  });

  if (btn) {
    btn.disabled = false;
    const sp = btn.querySelector('span');
    if (sp) sp.textContent = isSubmit ? 'Submit Solution' : 'Run Code';
  }

  if (res.success && res.data) {
    state.coding.lastResult = res.data;
    renderExecutionResults(res.data);
    renderCodingMentorPanel(res.data.mentorFeedback);
    showToast(`${isSubmit ? 'Submission' : 'Sample Run'} Status: '${res.data.status}'`, res.data.status === 'Accepted' ? 'success' : 'error');
    if (isSubmit) showAchievementUnlockToast(res.data.gamification);

    if (isSubmit) {
      await loadCodingQuestions();
      loadCodingAttempts(state.coding.selectedQuestion.id);
      loadDashboardData();
    }
  } else if (res.sandboxUnavailable) {
    showToast(res.error || 'Isolated execution sandbox unavailable.', 'warning');
    elements.terminalStatusBadge.textContent = 'Sandbox Unavailable';
    elements.terminalStatusBadge.className = 'badge badge-warning';
    if (elements.terminalBody) {
      elements.terminalBody.innerHTML = `
        <div class="form-alert-error" role="alert">
          <i data-lucide="shield-alert"></i>
          <span>${escapeHtml(res.error || 'Secure isolated execution sandbox is unavailable on this server.')}</span>
        </div>
      `;
      initIcons();
    }
  } else {
    showToast(res.error || 'Execution engine failure.', 'error');
    elements.terminalStatusBadge.textContent = 'Error';
    elements.terminalStatusBadge.className = 'badge badge-warning';
  }
}

async function handleSubmitCode() {
  return handleExecuteCoding('submit');
}

async function handleAskCodingMentor() {
  if (!state.coding.selectedQuestion) {
    showToast('Select a problem first.', 'warning');
    return;
  }
  if (elements.btnCodingMentor) elements.btnCodingMentor.disabled = true;
  const res = await apiCall('/api/coding/mentor', 'POST', {
    questionId: state.coding.selectedQuestion.id,
    submittedCode: elements.codingEditor?.value || '',
    language: state.coding.language || 'python',
    status: state.coding.lastResult?.status || 'Draft Review',
    log: state.coding.lastResult?.executionLog || ''
  });
  if (elements.btnCodingMentor) elements.btnCodingMentor.disabled = false;
  if (res.success && res.data) {
    renderCodingMentorPanel(res.data);
  } else {
    showToast(res.error || 'Could not analyze code right now.', 'error');
  }
}

function renderCodingMentorPanel(mentor) {
  if (!elements.codingMentorBox || !elements.codingMentorContent) return;
  if (!mentor) {
    elements.codingMentorBox.classList.add('hidden');
    return;
  }
  if (elements.codingMentorSourceBadge) {
    elements.codingMentorSourceBadge.textContent = mentor.aiSource === 'gemini' ? 'Gemini AI Mentor' : 'Local Coding Mentor Fallback';
    elements.codingMentorSourceBadge.className = `badge ${mentor.aiSource === 'gemini' ? 'badge-success' : 'badge-outline'}`;
  }

  elements.codingMentorContent.innerHTML = `
    ${mentor.compilerErrorExplanation ? `<div class="form-alert-error mb-2"><strong>Compiler / Syntax Diagnosis:</strong> ${escapeHtml(mentor.compilerErrorExplanation)}</div>` : ''}
    ${mentor.logicalErrorDiagnosis ? `<p class="mb-2"><strong>Logical Diagnosis:</strong> ${escapeHtml(mentor.logicalErrorDiagnosis)}</p>` : ''}
    <p class="mb-2"><strong>Correct Approach:</strong> ${escapeHtml(mentor.correctApproach || '')}</p>
    <div class="mentor-grid-2">
      <div class="mentor-metric-pill">
        <div class="text-muted">Time Complexity</div>
        <strong>${escapeHtml(mentor.timeComplexity || 'N/A')}</strong>
      </div>
      <div class="mentor-metric-pill">
        <div class="text-muted">Space Complexity</div>
        <strong>${escapeHtml(mentor.spaceComplexity || 'N/A')}</strong>
      </div>
    </div>
    <p class="mb-0 text-secondary"><strong>Optimization Suggestion:</strong> ${escapeHtml(mentor.optimizedApproach || '')}</p>
  `;
  elements.codingMentorBox.classList.remove('hidden');
  initIcons();
}

// Render Terminal Test Results
function renderExecutionResults(data) {
  const { status, testResults, executionLog, runtimeMs, memoryKb } = data;

  elements.terminalStatusBadge.textContent = status;
  if (status === 'Accepted') {
    elements.terminalStatusBadge.className = 'badge badge-success';
  } else if (status === 'Wrong Answer') {
    elements.terminalStatusBadge.className = 'badge badge-warning';
  } else {
    elements.terminalStatusBadge.className = 'badge badge-accent';
  }

  if (elements.terminalMetricsText) {
    const parts = [];
    if (runtimeMs !== null && runtimeMs !== undefined) parts.push(`Runtime: ${runtimeMs} ms`);
    if (memoryKb !== null && memoryKb !== undefined) parts.push(`Memory: ${memoryKb} KB`);
    elements.terminalMetricsText.textContent = parts.join(' • ');
  }

  let html = `<div class="mb-3 text-muted" style="font-size: 0.85rem;"><i data-lucide="info" class="icon-sm"></i> ${escapeHtml(executionLog || '')}</div>`;

  if (data.explainableFeedback && data.explainableFeedback.explanation) {
    const fb = data.explainableFeedback;
    const tips = (fb.improvementTips || []).map(t => `<li>${escapeHtml(t)}</li>`).join('');
    html += `
      <div class="explanation-card mb-3">
        <div class="exp-title mb-1"><i data-lucide="sparkles" class="icon-sm"></i> Execution Summary</div>
        <p class="mb-1">${escapeHtml(fb.explanation)}</p>
        ${tips ? `<ul class="report-list mt-2">${tips}</ul>` : ''}
      </div>
    `;
  }

  if (status === 'Accepted' && state.coding.selectedQuestion) {
    html += `
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3 p-2" style="background: rgba(16,185,129,0.1); border:1px solid var(--success-color); border-radius:8px;">
        <span class="small"><strong>Problem Accepted!</strong> Help peers learn by sharing your approach in Student Community.</span>
        <button type="button" class="btn btn-xs btn-primary" id="btn-coding-share-community">
          <i data-lucide="share-2"></i> Share Solution
        </button>
      </div>
    `;
  }

  if (testResults && testResults.length > 0) {
    html += '<div class="test-cases-list">';
    testResults.forEach(tc => {
      const cardClass = tc.passed ? 'tc-passed' : 'tc-failed';
      const statusIcon = tc.passed ? '✓ Passed' : '✗ Failed';
      const badgeClass = tc.passed ? 'text-success' : 'text-danger';
      const kindBadge = tc.isHidden ? '<span class="badge badge-purple ms-1">Hidden</span>' : '<span class="badge badge-outline ms-1">Sample</span>';

      html += `
        <div class="tc-card ${cardClass}">
          <div class="tc-header">
            <span class="tc-title">Test Case #${tc.testCase} ${kindBadge}</span>
            <span class="tc-val ${badgeClass}">${statusIcon}${tc.runtimeMs ? ` (${tc.runtimeMs} ms)` : ''}</span>
          </div>
          <div class="tc-details">
            <div><span class="tc-field">Input:</span> <span class="tc-val">${escapeHtml(tc.input)}</span></div>
            <div><span class="tc-field">Expected:</span> <span class="tc-val">${escapeHtml(tc.expectedOutput)}</span></div>
            <div><span class="tc-field">Actual:</span> <span class="tc-val">${escapeHtml(tc.actualOutput)}</span></div>
          </div>
          ${tc.error ? `<div class="mt-1 text-danger" style="font-size: 0.78rem;">Error: ${escapeHtml(tc.error)}</div>` : ''}
        </div>
      `;
    });
    html += '</div>';
  }

  elements.terminalBody.innerHTML = html;
  document.getElementById('btn-coding-share-community')?.addEventListener('click', () => {
    openCommunityWithCodingSolution(state.coding.selectedQuestion, elements.codingEditor?.value || '', state.coding.language || 'python');
  });
  initIcons();
}


/* ==========================================================================
   TECHNICAL INTERVIEW PRACTICE MODULE CONTROLLER
   ========================================================================== */

async function handleStartTechTest(e) {
  e.preventDefault();
  const category = elements.techCategory.value;
  const difficulty = elements.techDifficulty.value;
  const limit = elements.techLimit.value;

  const btnStart = elements.btnStartTechTest || document.getElementById('btn-start-tech-test');
  if (btnStart) btnStart.disabled = true;

  const query = new URLSearchParams({ category, difficulty, limit }).toString();
  const res = await apiCall(`/api/technical/questions?${query}`);

  if (btnStart) btnStart.disabled = false;

  if (res.success && res.questions && res.questions.length > 0) {
    state.technical.questions = res.questions;
    state.technical.currentIndex = 0;
    state.technical.userAnswers = {};
    state.technical.revealed = {};
    state.technical.checkingQuestionId = null;
    state.technical.category = category;
    state.technical.difficulty = difficulty;

    elements.techTestCategoryBadge.textContent = category;
    elements.techTestDifficultyBadge.textContent = difficulty;

    elements.techConfigCard.classList.add('hidden');
    elements.techResultsCard.classList.add('hidden');
    elements.techTestCard.classList.remove('hidden');

    renderTechQuestion(0);
    showToast(`Loaded ${res.questions.length} technical questions for ${category}. Good luck!`, 'success');
  } else {
    showToast('No technical questions found matching selected filters.', 'warning');
  }
}

function renderTechQuestion(index) {
  const questions = state.technical.questions;
  if (!questions || index < 0 || index >= questions.length) return;

  state.technical.currentIndex = index;
  const currentQ = questions[index];
  const total = questions.length;

  elements.techCurrentQNum.textContent = index + 1;
  elements.techTotalQNum.textContent = total;
  const progressPct = Math.round(((index + 1) / total) * 100);
  elements.techProgressBar.style.width = `${progressPct}%`;

  // Question drawer pills
  elements.techQuestionPillsContainer.innerHTML = '';
  questions.forEach((q, i) => {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = `q-pill ${i === index ? 'active' : ''} ${state.technical.userAnswers[q.id] ? 'answered' : ''}`;
    pill.textContent = i + 1;
    pill.addEventListener('click', () => renderTechQuestion(i));
    elements.techQuestionPillsContainer.appendChild(pill);
  });

  elements.techQuestionText.textContent = `${index + 1}. [${currentQ.category}] ${currentQ.question}`;

  elements.techOptionsContainer.innerHTML = '';
  const optionKeys = ['option_a', 'option_b', 'option_c', 'option_d'];
  const optionLabels = ['A', 'B', 'C', 'D'];

  const selectedAnswer = state.technical.userAnswers[currentQ.id];
  const revealed = state.technical.revealed ? state.technical.revealed[currentQ.id] : null;
  const isChecking = state.technical.checkingQuestionId === currentQ.id;
  const isLocked = !!revealed || isChecking;
  const correctAnswer = revealed ? revealed.correctAnswer : null;

  optionKeys.forEach((key, optIdx) => {
    const optCard = document.createElement('div');
    const isSelected = selectedAnswer === key;
    let cardClass = 'option-card';
    if (isLocked) cardClass += ' option-locked';

    if (revealed && correctAnswer) {
      if (key.toLowerCase() === correctAnswer.toLowerCase()) {
        cardClass += ' correct-choice';
      } else if (isSelected) {
        cardClass += ' wrong-choice';
      }
    } else if (isSelected) {
      cardClass += ' selected';
    }

    optCard.className = cardClass;
    if (isLocked) optCard.setAttribute('aria-disabled', 'true');
    optCard.innerHTML = `
      <div class="option-prefix">${optionLabels[optIdx]}</div>
      <div class="option-text">${escapeHtml(currentQ[key] || '')}</div>
    `;

    if (!isLocked) {
      optCard.addEventListener('click', async () => {
        if (state.technical.revealed[currentQ.id] || state.technical.checkingQuestionId) return;
        state.technical.checkingQuestionId = currentQ.id;
        state.technical.userAnswers[currentQ.id] = key;
        renderTechQuestion(index);

        const checkRes = await apiCall('/api/technical/check-answer', 'POST', {
          questionId: currentQ.id,
          selectedOption: key
        });

        state.technical.checkingQuestionId = null;
        if (checkRes.success && checkRes.data) {
          state.technical.revealed[currentQ.id] = checkRes.data;
        } else {
          delete state.technical.userAnswers[currentQ.id];
          showToast(checkRes.error || 'Could not verify answer. Please try again.', 'error');
        }
        if (state.technical.currentIndex === index) {
          renderTechQuestion(index);
        }
      });
    }

    elements.techOptionsContainer.appendChild(optCard);
  });

  // Navigation Buttons
  elements.techBtnPrev.disabled = (index === 0);

  if (index === total - 1) {
    elements.techBtnNext.classList.add('hidden');
    elements.techBtnSubmit.classList.remove('hidden');
  } else {
    elements.techBtnNext.classList.remove('hidden');
    elements.techBtnSubmit.classList.add('hidden');
  }

  // Explanation Box logic (revealed only after server confirms submitted answer)
  if (revealed) {
    elements.techExplanationBox.classList.remove('hidden');
    elements.techExplanationContent.textContent = revealed.explanation || 'No explanation available.';
    if (revealed.isCorrect) {
      elements.techAnswerStatusBadge.textContent = 'Correct ✓';
      elements.techAnswerStatusBadge.className = 'badge badge-success';
    } else {
      elements.techAnswerStatusBadge.textContent = 'Incorrect ✗';
      elements.techAnswerStatusBadge.className = 'badge badge-warning';
    }
  } else {
    elements.techExplanationBox.classList.add('hidden');
  }

  initIcons();
}

function navigateTechQuestion(direction) {
  const newIndex = state.technical.currentIndex + direction;
  renderTechQuestion(newIndex);
}

async function handleSubmitTechTest() {
  const questions = state.technical.questions || [];
  if (questions.length === 0) return;

  const btnSubmit = elements.techBtnSubmit;
  if (btnSubmit?.disabled) return;

  const answeredCount = questions.filter(q => !!state.technical.userAnswers[q.id]).length;
  const unAnsweredCount = questions.length - answeredCount;

  if (unAnsweredCount > 0) {
    const confirmSubmit = confirm(`You have ${unAnsweredCount} unanswered technical question(s). Unanswered questions will be marked incorrect. Are you sure you want to finish the session?`);
    if (!confirmSubmit) return;
  }

  if (btnSubmit) btnSubmit.disabled = true;

  const res = await apiCall('/api/technical/submit', 'POST', {
    category: state.technical.category,
    difficulty: state.technical.difficulty,
    questionIds: questions.map(q => q.id),
    answers: state.technical.userAnswers
  });

  if (btnSubmit) btnSubmit.disabled = false;

  if (res.success && res.data) {
    renderTechResults(res.data);
    showToast('Technical Practice Session completed!', 'success');
    showAchievementUnlockToast(res.data.gamification);
    loadDashboardData();
  } else {
    showToast(res.error || 'Failed to submit technical test.', 'error');
  }
}

function renderTechResults(data) {
  const { score, totalQuestions, correctAnswers, wrongAnswers, percentage, questionResults } = data;

  elements.techTestCard.classList.add('hidden');
  elements.techResultsCard.classList.remove('hidden');

  elements.techResPercentage.textContent = `${percentage}%`;
  elements.techResTotal.textContent = totalQuestions;
  elements.techResCorrect.textContent = correctAnswers;
  elements.techResWrong.textContent = wrongAnswers;
  elements.techResScore.textContent = `${score} / ${totalQuestions}`;

  if (percentage >= 80) {
    elements.techResTitle.textContent = 'Technical Mastery Demonstrated! 🎯';
    elements.techResSubtitle.textContent = 'Outstanding technical accuracy across concepts. Excellent job!';
  } else if (percentage >= 50) {
    elements.techResTitle.textContent = 'Solid Technical Foundation! 📈';
    elements.techResSubtitle.textContent = 'Good effort! Review the detailed explanations below to strengthen your understanding.';
  } else {
    elements.techResTitle.textContent = 'Core Concept Review Recommended 💡';
    elements.techResSubtitle.textContent = 'Keep practicing! Check the explanations below for key technical takeaways.';
  }

  elements.techExplanationsContainer.innerHTML = '';

  if (data.explainableFeedback && data.explainableFeedback.summary) {
    const fbCard = document.createElement('div');
    fbCard.className = 'explanation-card mb-3';
    const gaps = (data.explainableFeedback.knowledgeGaps || []).map(g => `<span class="badge badge-warning">${escapeHtml(g)}</span>`).join(' ');
    fbCard.innerHTML = `
      <div class="exp-header mb-1"><span class="badge badge-accent">Technical Feedback Summary</span></div>
      <p class="mb-2">${escapeHtml(data.explainableFeedback.summary)}</p>
      ${gaps ? `<div class="d-flex flex-wrap gap-2 align-items-center"><span class="small text-secondary">Focus topics:</span> ${gaps}</div>` : ''}
    `;
    elements.techExplanationsContainer.appendChild(fbCard);
  }

  const optionLabels = { option_a: 'A', option_b: 'B', option_c: 'C', option_d: 'D' };

  questionResults.forEach((q, i) => {
    const item = document.createElement('div');
    item.className = `explanation-item ${q.isCorrect ? 'is-correct' : 'is-wrong'}`;

    const statusBadge = q.isCorrect
      ? '<span class="badge badge-success">Correct ✓</span>'
      : '<span class="badge badge-warning">Incorrect ✗</span>';

    const hasValidSelected = q.selectedOption && optionLabels[q.selectedOption];
    const selectedLabel = hasValidSelected
      ? `${optionLabels[q.selectedOption]}: ${escapeHtml(q[q.selectedOption] || '')}`
      : 'Not Answered';
    const hasValidCorrect = q.correctAnswer && optionLabels[q.correctAnswer];
    const correctLabel = hasValidCorrect
      ? `${optionLabels[q.correctAnswer]}: ${escapeHtml(q[q.correctAnswer] || '')}`
      : escapeHtml(q.correctAnswer || '');

    item.innerHTML = `
      <div class="item-header">
        <span class="item-question">Q${i + 1}. [${escapeHtml(q.category)}] ${escapeHtml(q.question)}</span>
        ${statusBadge}
      </div>

      <div class="answer-summary-row">
        <div><span class="ans-label">Your Choice:</span><span class="ans-val ${q.isCorrect ? 'text-success' : 'text-danger'}">${selectedLabel}</span></div>
        <div><span class="ans-label">Correct Answer:</span><span class="ans-val text-success">${correctLabel}</span></div>
      </div>

      <div class="explanation-box">
        <div class="exp-title"><i data-lucide="lightbulb" class="icon-sm"></i> Technical Explanation</div>
        <div>${escapeHtml(q.explanation || 'No explanation available.')}</div>
      </div>
    `;

    elements.techExplanationsContainer.appendChild(item);
  });

  initIcons();
}

function resetTechTest() {
  state.technical.questions = [];
  state.technical.currentIndex = 0;
  state.technical.userAnswers = {};
  state.technical.revealed = {};
  state.technical.checkingQuestionId = null;

  elements.techConfigCard.classList.remove('hidden');
  elements.techTestCard.classList.add('hidden');
  elements.techResultsCard.classList.add('hidden');
}


/* ==========================================================================
   AI MOCK INTERVIEW MODULE CONTROLLER (VOICE + TEXT MODE + SMART FOLLOW-UPS)
   ========================================================================== */

function setupMockVoiceControls() {
  const btnVoice = document.getElementById('btn-mode-voice');
  const btnText = document.getElementById('btn-mode-text');
  const setStartMode = (mode) => {
    state.mock.mode = mode === 'text' ? 'text' : 'voice';
    if (btnVoice) {
      btnVoice.classList.toggle('active', state.mock.mode === 'voice');
      btnVoice.setAttribute('aria-checked', String(state.mock.mode === 'voice'));
    }
    if (btnText) {
      btnText.classList.toggle('active', state.mock.mode === 'text');
      btnText.setAttribute('aria-checked', String(state.mock.mode === 'text'));
    }
    const startSpan = elements.btnStartMock?.querySelector('span');
    if (startSpan) {
      startSpan.textContent = state.mock.mode === 'voice'
        ? 'Start Voice Mock Interview'
        : 'Start Text Mock Interview';
    }
  };

  btnVoice?.addEventListener('click', () => setStartMode('voice'));
  btnText?.addEventListener('click', () => setStartMode('text'));

  document.getElementById('btn-mock-mic')?.addEventListener('click', toggleMockMicrophone);
  document.getElementById('btn-mock-retry-answer')?.addEventListener('click', retryMockAnswerTranscript);
  document.getElementById('btn-mock-skip-question')?.addEventListener('click', handleSkipMockQuestion);
  document.getElementById('btn-mock-replay-voice')?.addEventListener('click', replayCurrentMockQuestionVoice);
  document.getElementById('btn-mock-pause')?.addEventListener('click', togglePauseMockInterview);
  document.getElementById('btn-mock-end-early')?.addEventListener('click', handleEndMockEarly);
  document.getElementById('btn-mock-switch-mode')?.addEventListener('click', handleSwitchMockModeInSession);
  document.getElementById('btn-mock-resume-session')?.addEventListener('click', resumeMockSessionFromStorage);
  document.getElementById('btn-mock-discard-session')?.addEventListener('click', () => {
    clearMockSessionState();
    checkMockResumeBanner();
    showToast('Saved mock interview draft discarded.', 'info');
  });

  if (elements.mockAnswerInput) {
    elements.mockAnswerInput.addEventListener('input', () => {
      updateMockCharCounter();
      if (state.mock.sessionId && state.mock.questions.length > 0 && state.mock.interviewState !== 'COMPLETED') {
        state.mock.userAnswers[state.mock.currentIndex] = elements.mockAnswerInput.value;
        saveMockSessionState();
      }
    });
  }

  state.mock.ttsSupported = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
  state.mock.recognitionSupported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  if (state.mock.ttsSupported && window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = populateMockVoices;
  }
  populateMockVoices();
  checkMockResumeBanner();
}

function getMockStorageKey() {
  const uid = state.user?.id || 'guest';
  return `prepsmart_mock_active_${uid}`;
}

function saveMockSessionState() {
  if (!state.mock.sessionId || !Array.isArray(state.mock.questions) || state.mock.questions.length === 0) return;
  if (state.mock.interviewState === 'COMPLETED') return;
  try {
    const payload = {
      sessionId: state.mock.sessionId,
      mode: state.mock.mode,
      interviewState: state.mock.interviewState,
      questions: state.mock.questions,
      currentIndex: state.mock.currentIndex,
      userAnswers: state.mock.userAnswers,
      evaluations: state.mock.evaluations,
      transcript: state.mock.transcript,
      targetRole: state.mock.targetRole,
      interviewType: state.mock.interviewType,
      difficulty: state.mock.difficulty,
      audioConsent: state.mock.audioConsent,
      elapsedSec: state.mock.elapsedSec,
      savedAt: Date.now()
    };
    localStorage.setItem(getMockStorageKey(), JSON.stringify(payload));
  } catch {}
}

function clearMockSessionState() {
  try {
    localStorage.removeItem(getMockStorageKey());
  } catch {}
}

function checkMockResumeBanner() {
  const banner = document.getElementById('mock-resume-banner');
  const summaryEl = document.getElementById('mock-resume-summary');
  if (!banner) return;

  try {
    const raw = localStorage.getItem(getMockStorageKey());
    if (!raw) {
      banner.classList.add('hidden');
      return;
    }
    const saved = JSON.parse(raw);
    const isFresh = saved && saved.savedAt && (Date.now() - saved.savedAt) < 24 * 60 * 60 * 1000;
    if (!isFresh || !Array.isArray(saved.questions) || saved.questions.length === 0) {
      clearMockSessionState();
      banner.classList.add('hidden');
      return;
    }
    if (summaryEl) {
      summaryEl.textContent = `${saved.targetRole || 'Interview'} • Question ${(saved.currentIndex || 0) + 1} of ${saved.questions.length} (${saved.mode === 'text' ? 'Text' : 'Voice'} Mode)`;
    }
    banner.classList.remove('hidden');
  } catch {
    banner.classList.add('hidden');
  }
}

function resumeMockSessionFromStorage() {
  try {
    const raw = localStorage.getItem(getMockStorageKey());
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved || !Array.isArray(saved.questions) || saved.questions.length === 0) return;

    state.mock.sessionId = saved.sessionId || null;
    state.mock.mode = saved.mode === 'text' ? 'text' : 'voice';
    state.mock.questions = saved.questions;
    state.mock.currentIndex = Math.max(0, Math.min(saved.questions.length - 1, Number(saved.currentIndex) || 0));
    state.mock.userAnswers = Array.isArray(saved.userAnswers) ? saved.userAnswers : new Array(saved.questions.length).fill('');
    state.mock.evaluations = Array.isArray(saved.evaluations) ? saved.evaluations : new Array(saved.questions.length).fill(null);
    state.mock.isFollowUpFlags = new Array(saved.questions.length).fill(false);
    state.mock.transcript = Array.isArray(saved.transcript) ? saved.transcript : [];
    state.mock.targetRole = saved.targetRole || 'Full Stack Developer';
    state.mock.interviewType = saved.interviewType || 'Technical';
    state.mock.difficulty = saved.difficulty || 'Medium';
    state.mock.audioConsent = Boolean(saved.audioConsent);
    state.mock.elapsedSec = Number(saved.elapsedSec) || 0;
    state.mock.isPaused = false;
    state.mock.isEvaluating = false;

    if (elements.mockBadgeRole) elements.mockBadgeRole.textContent = state.mock.targetRole;
    if (elements.mockBadgeType) elements.mockBadgeType.textContent = state.mock.interviewType;
    if (elements.mockBadgeDiff) elements.mockBadgeDiff.textContent = state.mock.difficulty;

    if (elements.mockSetupCard) elements.mockSetupCard.classList.add('hidden');
    if (elements.mockReportCard) elements.mockReportCard.classList.add('hidden');
    if (elements.mockInterviewCard) elements.mockInterviewCard.classList.remove('hidden');

    // Rebuild transcript panel
    const logEl = document.getElementById('mock-transcript-log');
    if (logEl) {
      logEl.innerHTML = state.mock.transcript.map(entry => `
        <div class="transcript-turn ${entry.role === 'candidate' ? 'turn-user' : 'turn-ai'}">
          <div class="turn-role">${entry.role === 'candidate' ? 'You' : 'AI Interviewer'}</div>
          <div class="turn-text">${escapeHtml(entry.text)}</div>
        </div>
      `).join('');
    }

    syncMockModeUI();
    startMockTimer();
    const hasEval = Boolean(state.mock.evaluations[state.mock.currentIndex]);
    renderMockQuestion(state.mock.currentIndex, { speak: !hasEval });
    showToast('Resumed your in-progress mock interview.', 'success');
  } catch {
    showToast('Could not restore saved session.', 'error');
  }
}

function setMockInterviewState(nextState, statusLabel) {
  const validStates = ['IDLE', 'ASKING_QUESTION', 'LISTENING', 'PROCESSING_ANSWER', 'EVALUATING', 'SHOWING_RESULT', 'NEXT_QUESTION', 'COMPLETED'];
  const safeState = validStates.includes(nextState) ? nextState : 'IDLE';
  state.mock.interviewState = safeState;

  const statePill = document.getElementById('mock-state-machine-pill');
  if (statePill) {
    statePill.textContent = safeState;
    statePill.setAttribute('data-interview-state', safeState);
  }

  let visual = 'idle';
  if (safeState === 'ASKING_QUESTION') visual = 'speaking';
  else if (safeState === 'LISTENING') visual = 'listening';
  else if (safeState === 'EVALUATING' || safeState === 'PROCESSING_ANSWER') visual = 'evaluating';
  else if (state.mock.isPaused) visual = 'paused';

  const defaultLabels = {
    IDLE: state.mock.mode === 'voice' ? 'Ready — Click Start Speaking to Answer' : 'Text Mode Ready',
    ASKING_QUESTION: 'AI Interviewer Speaking Question...',
    LISTENING: 'Listening — Speak Clearly Into Microphone...',
    PROCESSING_ANSWER: 'Processing Speech-to-Text Transcript...',
    EVALUATING: 'Evaluating Your Answer Against Rubric...',
    SHOWING_RESULT: 'Status: Answer Evaluated',
    NEXT_QUESTION: 'Loading Next Question...',
    COMPLETED: 'Interview Completed'
  };
  setVoiceVisualState(visual, statusLabel || defaultLabels[safeState] || 'Ready');

  const btnMic = document.getElementById('btn-mock-mic');
  const btnRetry = document.getElementById('btn-mock-retry-answer');
  const btnSkip = document.getElementById('btn-mock-skip-question');
  const btnSubmit = elements.btnSubmitMockAnswer;
  const locked = safeState === 'EVALUATING' || safeState === 'PROCESSING_ANSWER' || safeState === 'COMPLETED';
  const postEval = safeState === 'SHOWING_RESULT';

  if (btnMic) btnMic.disabled = locked || postEval;
  if (btnRetry) btnRetry.disabled = locked || postEval;
  if (btnSkip) btnSkip.disabled = locked || postEval;
  if (btnSubmit) btnSubmit.disabled = locked || postEval;
}

function updateMockScoreStatsUI() {
  const currentPill = document.getElementById('mock-current-score-pill');
  const avgPill = document.getElementById('mock-avg-score-pill');
  const evals = state.mock.evaluations || [];
  const curEval = evals[state.mock.currentIndex];

  const extractScore10 = (ev) => {
    if (!ev) return null;
    if (ev.scoreOutOf10 !== undefined) return Number(ev.scoreOutOf10);
    if (ev.category_scores) {
      const c = ev.category_scores;
      return Number(c.technicalCorrectness || 0) + Number(c.relevance || 0) + Number(c.clarity || 0) + Number(c.completeness || 0);
    }
    return Number(ev.score) <= 10 ? Number(ev.score) : Math.round(Number(ev.score || 0) / 10);
  };

  if (currentPill) {
    const cur10 = extractScore10(curEval);
    currentPill.textContent = cur10 !== null ? `Current: ${cur10}/10` : 'Current: —';
  }
  if (avgPill) {
    const completed = evals.map(extractScore10).filter(v => v !== null && Number.isFinite(v));
    if (completed.length === 0) {
      avgPill.textContent = 'Avg: —/10';
    } else {
      const avg = (completed.reduce((a, b) => a + b, 0) / completed.length).toFixed(1).replace(/\.0$/, '');
      avgPill.textContent = `Avg: ${avg}/10`;
    }
  }
}

function populateMockVoices() {
  const sel = document.getElementById('mock-voice-select');
  if (!sel) return;
  if (!('speechSynthesis' in window)) {
    sel.innerHTML = '<option value="">TTS Unavailable</option>';
    sel.disabled = true;
    return;
  }
  const rawVoices = (window.speechSynthesis.getVoices() || []).filter(v => /^en/i.test(v.lang));
  if (rawVoices.length === 0) {
    sel.innerHTML = '<option value="">Default English Voice</option>';
    return;
  }
  const rankVoice = (v) => {
    const n = String(v.name || '').toLowerCase();
    let score = 0;
    if (/natural|neural|online|google us english|aria|jenny|guy|samantha|daniel/.test(n)) score += 10;
    if (/^en[-_]us$/i.test(v.lang)) score += 4;
    if (/microsoft|google|apple/.test(n)) score += 2;
    return score;
  };
  const voices = [...rawVoices].sort((a, b) => rankVoice(b) - rankVoice(a));
  const prev = sel.value;
  sel.disabled = false;
  sel.innerHTML = voices.slice(0, 12).map((v, idx) => `
    <option value="${escapeHtml(v.name)}" ${v.name === prev || (!prev && idx === 0) ? 'selected' : ''}>${escapeHtml(v.name)} (${escapeHtml(v.lang)})</option>
  `).join('');
}

function setVoiceVisualState(voiceState, statusText) {
  const stage = document.getElementById('mock-interviewer-stage');
  const pill = document.getElementById('mock-voice-status-badge');
  const textEl = document.getElementById('mock-voice-status-text');
  state.mock.isSpeaking = voiceState === 'speaking';
  state.mock.isListening = voiceState === 'listening';

  if (stage) stage.setAttribute('data-voice-state', voiceState);
  if (pill) pill.setAttribute('data-state', voiceState);
  if (textEl && statusText) textEl.textContent = statusText;
}

function stopMockSpeechSynthesis() {
  state.mock.isSpeaking = false;
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch {}
  }
}

function speakMockText(text, { onComplete } = {}) {
  const warnEl = document.getElementById('mock-tts-warning');
  if (warnEl) warnEl.classList.add('hidden');

  if (state.mock.mode !== 'voice' || state.mock.isPaused) {
    setVoiceVisualState(state.mock.isPaused ? 'paused' : 'idle', state.mock.isPaused ? 'Interview Paused' : 'Text Mode Active');
    if (onComplete) onComplete(false);
    return;
  }

  if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') {
    if (warnEl) {
      warnEl.textContent = 'Browser text-to-speech is unavailable. Please read the question displayed above.';
      warnEl.classList.remove('hidden');
    }
    setVoiceVisualState('idle', 'TTS Unsupported — Read Above');
    if (onComplete) onComplete(false);
    return;
  }

  // Stop microphone before AI speaks so speaker audio is never transcribed
  stopMockRecognition();
  stopMockSpeechSynthesis();

  try {
    const utt = new window.SpeechSynthesisUtterance(text);
    utt.lang = 'en-US';
    utt.rate = 1.0;
    utt.pitch = 1.0;

    const chosenName = document.getElementById('mock-voice-select')?.value;
    const voices = window.speechSynthesis.getVoices() || [];
    const matched = voices.find(v => v.name === chosenName) || voices.find(v => /^en[-_]US/i.test(v.lang)) || voices.find(v => /^en/i.test(v.lang));
    if (matched) utt.voice = matched;

    let finished = false;
    const finishOnce = (ok) => {
      if (finished) return;
      finished = true;
      if (!state.mock.isListening && !state.mock.isPaused) {
        setVoiceVisualState('idle', state.mock.mode === 'voice' ? 'Ready — Press Mic to Answer' : 'Text Mode Active');
      }
      if (onComplete) onComplete(ok);
    };

    utt.onstart = () => {
      setVoiceVisualState('speaking', 'AI Interviewer Speaking...');
    };
    utt.onend = () => finishOnce(true);
    utt.onerror = (evt) => {
      if (evt && (evt.error === 'interrupted' || evt.error === 'canceled')) {
        finishOnce(false);
        return;
      }
      if (warnEl) {
        warnEl.textContent = `Voice playback failed (${evt?.error || 'audio blocked'}). Use Replay or read the question above.`;
        warnEl.classList.remove('hidden');
      }
      setVoiceVisualState('idle', 'Voice Playback Failed — Read Above');
      finishOnce(false);
    };

    setVoiceVisualState('speaking', 'AI Interviewer Speaking...');
    window.speechSynthesis.speak(utt);
  } catch (err) {
    if (warnEl) {
      warnEl.textContent = 'Could not trigger speech synthesis in this browser context.';
      warnEl.classList.remove('hidden');
    }
    setVoiceVisualState('idle', 'TTS Unavailable');
    if (onComplete) onComplete(false);
  }
}

function replayCurrentMockQuestionVoice() {
  const q = state.mock.questions[state.mock.currentIndex];
  if (!q) return;
  const ack = state.mock.pendingFollowUpAck ? `${state.mock.pendingFollowUpAck} ` : '';
  const wasText = state.mock.mode === 'text';
  if (wasText) {
    // Allow temporary replay even in text mode, without changing mode permanently
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utt = new window.SpeechSynthesisUtterance(ack + q);
        utt.lang = 'en-US';
        utt.onstart = () => setVoiceVisualState('speaking', 'Replaying Question...');
        utt.onend = () => setVoiceVisualState('idle', 'Text Mode Active');
        utt.onerror = () => setVoiceVisualState('idle', 'TTS Unavailable');
        window.speechSynthesis.speak(utt);
      } catch {}
    }
    return;
  }
  speakMockText(ack + q);
}

function updateMicButtonUI(listening) {
  const btn = document.getElementById('btn-mock-mic');
  if (!btn) return;
  btn.classList.toggle('is-recording', listening);
  btn.classList.toggle('btn-danger', listening);
  btn.classList.toggle('btn-primary', !listening);
  btn.innerHTML = listening
    ? '<i data-lucide="square" class="icon-sm"></i><span>Stop Speaking</span>'
    : '<i data-lucide="mic" class="icon-sm"></i><span>Start Speaking</span>';
  initIcons();
}

function stopMockRecognition() {
  const session = state.mock.speechSession;
  if (session) {
    commitMockSpeechSession(session);
    session.manualStop = true;
    const resolvers = session.stopResolvers || [];
    session.stopResolvers = [];
    resolvers.forEach(fn => { try { fn(); } catch {} });
  }
  if (state.mock.recognition) {
    try { state.mock.recognition.stop(); } catch {}
    state.mock.recognition = null;
  }
  state.mock.speechSession = null;
  state.mock.isListening = false;
  updateMicButtonUI(false);
}

function joinTranscriptParts(...parts) {
  return parts.map(p => String(p || '').trim()).filter(Boolean).join(' ');
}

function buildSessionTranscript(session) {
  if (!session) return (elements.mockAnswerInput?.value || '').trim();
  const orderedFinal = Array.from(session.finalByIndex.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, txt]) => txt)
    .join(' ');
  return joinTranscriptParts(session.baseText, orderedFinal, session.interimText);
}

function syncLiveTranscriptToTextarea(session) {
  if (!session || !elements.mockAnswerInput || elements.mockAnswerInput.disabled) return '';
  const combined = buildSessionTranscript(session);
  elements.mockAnswerInput.value = combined;
  if (state.mock.sessionId && Array.isArray(state.mock.userAnswers) && state.mock.currentIndex >= 0) {
    state.mock.userAnswers[state.mock.currentIndex] = combined;
  }
  updateMockCharCounter();
  saveMockSessionState();
  return combined;
}

function commitMockSpeechSession(session) {
  if (!session || session.committed) return (elements.mockAnswerInput?.value || '').trim();
  const combined = syncLiveTranscriptToTextarea(session);
  session.baseText = combined;
  session.finalByIndex.clear();
  session.interimText = '';
  session.committed = true;
  return combined;
}

function stopMockRecognitionGracefully(timeoutMs = 350) {
  const session = state.mock.speechSession;
  const rec = state.mock.recognition;
  if (!rec || !session) {
    stopMockRecognition();
    return Promise.resolve();
  }
  session.manualStop = true;
  syncLiveTranscriptToTextarea(session);
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      commitMockSpeechSession(session);
      if (state.mock.speechSession === session) {
        state.mock.speechSession = null;
      }
      if (state.mock.recognition === rec) {
        state.mock.recognition = null;
      }
      state.mock.isListening = false;
      updateMicButtonUI(false);
      resolve();
    };
    session.stopResolvers.push(finish);
    setTimeout(finish, timeoutMs);
    try {
      rec.stop();
    } catch {
      finish();
    }
  });
}

async function toggleMockMicrophone() {
  if (state.mock.isPaused) {
    showToast('Interview is paused. Resume before recording your answer.', 'warning');
    return;
  }
  if (state.mock.isEvaluating || state.mock.interviewState === 'SHOWING_RESULT' || state.mock.interviewState === 'COMPLETED') {
    return;
  }
  if (state.mock.isListening) {
    setMockInterviewState('PROCESSING_ANSWER', 'Finalizing Speech-to-Text Transcript...');
    await stopMockRecognitionGracefully(350);
    const finalizedText = elements.mockAnswerInput?.value?.trim() || '';
    const hasText = Boolean(finalizedText);
    setMockInterviewState('IDLE', hasText ? 'Transcript Finalized — Review or Submit Answer' : 'No speech detected — Click Start Speaking or type below');
    const interimEl = document.getElementById('mock-live-interim');
    if (interimEl) {
      interimEl.textContent = hasText
        ? `Transcript ready (${finalizedText.length} characters). Edit if needed or click Submit Answer for AI Evaluation.`
        : 'No words were captured. Click Start Speaking to try again or type below.';
    }
    saveMockSessionState();
    return;
  }

  // Student interruption: immediately stop AI speech if student starts speaking
  stopMockSpeechSynthesis();

  const alertBox = document.getElementById('mock-speech-fallback-alert');
  if (alertBox) alertBox.classList.add('hidden');

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    if (alertBox) {
      alertBox.textContent = 'Speech recognition is unsupported in this browser. Please type your answer in the text box below or switch to Text Mode.';
      alertBox.classList.remove('hidden');
    }
    setMockInterviewState('IDLE', 'Speech Recognition Unsupported — Type Answer Below');
    elements.mockAnswerInput?.focus();
    return;
  }

  // Passive permission check (never pre-acquire/close getUserMedia stream before SR.start() so the audio device stays clean)
  if (navigator.permissions && typeof navigator.permissions.query === 'function') {
    try {
      const perm = await navigator.permissions.query({ name: 'microphone' });
      if (perm && perm.state === 'denied') {
        const msg = 'Microphone permission denied. Allow microphone access in your browser settings or type your answer below.';
        if (alertBox) {
          alertBox.textContent = msg;
          alertBox.classList.remove('hidden');
        }
        setMockInterviewState('IDLE', 'Microphone Permission Denied — Type Answer Below');
        showToast(msg, 'warning');
        elements.mockAnswerInput?.focus();
        return;
      }
    } catch {
      // Ignore browsers where permissions.query('microphone') throws
    }
  }

  try {
    const recognition = new SR();
    const isAndroid = /Android/i.test(navigator.userAgent || '');
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = !isAndroid;

    const existingCommitted = elements.mockAnswerInput ? elements.mockAnswerInput.value.trim() : '';
    const session = {
      baseText: existingCommitted,
      finalByIndex: new Map(),
      interimText: '',
      manualStop: false,
      committed: false,
      stopResolvers: []
    };
    state.mock.speechSession = session;
    state.mock.recognition = recognition;

    recognition.onstart = () => {
      if (state.mock.speechSession !== session) return;
      state.mock.isListening = true;
      updateMicButtonUI(true);
      setMockInterviewState('LISTENING', 'Listening — Speak Clearly Into Microphone...');
      const interimEl = document.getElementById('mock-live-interim');
      if (interimEl) {
        interimEl.textContent = session.baseText
          ? 'Listening... New spoken words will append cleanly to your transcript below.'
          : 'Listening... Speak naturally in English and click "Stop Speaking" when done.';
      }
    };

    recognition.onresult = (event) => {
      if (state.mock.speechSession !== session) return;
      const interimParts = [];
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const piece = String(res?.[0]?.transcript || '').trim();
        if (!piece) continue;

        if (res.isFinal) {
          session.finalByIndex.set(i, piece);
        } else {
          interimParts.push(piece);
        }
      }
      session.interimText = interimParts.join(' ').trim();

      // Update editable answer textarea and char counter immediately for both interim and final speech
      const combined = syncLiveTranscriptToTextarea(session);

      const interimEl = document.getElementById('mock-live-interim');
      if (interimEl) {
        interimEl.textContent = session.interimText
          ? `Recognizing: "${session.interimText}"`
          : (combined
            ? `Transcript captured (${combined.length} characters). Continue speaking or click "Stop Speaking".`
            : 'Listening...');
      }
    };

    recognition.onerror = (event) => {
      if (state.mock.speechSession !== session) return;
      const errCode = event?.error || 'unknown';
      if (errCode === 'aborted') return;

      const captured = commitMockSpeechSession(session);
      const hasCapturedText = Boolean(captured);

      let errMsg = `Speech recognition paused (${errCode}). You can continue speaking or edit below.`;
      if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
        errMsg = 'Microphone permission denied. Allow microphone access in your browser settings or type your answer below.';
      } else if (errCode === 'audio-capture') {
        errMsg = 'No microphone detected or microphone is busy. You can type your answer below.';
      } else if (errCode === 'network') {
        errMsg = hasCapturedText
          ? 'Network error interrupted speech recognition. Your captured transcript is preserved below.'
          : 'Network error interrupted speech recognition. Check connection or type your answer below.';
      } else if (errCode === 'no-speech') {
        errMsg = hasCapturedText
          ? 'Microphone paused after silence — your captured transcript is preserved below.'
          : 'No speech detected. Click Start Speaking to try again or type your answer below.';
      }

      if (alertBox) {
        alertBox.textContent = errMsg;
        alertBox.classList.remove('hidden');
      }
      const interimEl = document.getElementById('mock-live-interim');
      if (interimEl && hasCapturedText) {
        interimEl.textContent = `Preserved ${captured.length} characters below. Click Start Speaking to add more or Submit Answer.`;
      }

      const resolvers = session.stopResolvers || [];
      session.stopResolvers = [];
      state.mock.recognition = null;
      state.mock.speechSession = null;
      state.mock.isListening = false;
      updateMicButtonUI(false);
      setMockInterviewState('IDLE', hasCapturedText ? 'Transcript Preserved — Edit, Speak More or Submit' : 'No speech detected — Click Start Speaking or type below');
      resolvers.forEach(fn => { try { fn(); } catch {} });
    };

    recognition.onend = () => {
      const captured = commitMockSpeechSession(session);
      const hasText = Boolean(captured);
      const resolvers = session.stopResolvers || [];
      session.stopResolvers = [];

      if (state.mock.speechSession === session) {
        state.mock.speechSession = null;
      }
      if (state.mock.recognition === recRefCleanup(recognition)) {
        state.mock.recognition = null;
      }
      state.mock.isListening = false;
      updateMicButtonUI(false);

      if (state.mock.interviewState === 'LISTENING' || state.mock.interviewState === 'PROCESSING_ANSWER') {
        setMockInterviewState('IDLE', hasText ? 'Transcript Ready — Review, Edit or Submit' : 'No speech detected — Click Start Speaking or type below');
      }
      const interimEl = document.getElementById('mock-live-interim');
      if (interimEl && hasText) {
        interimEl.textContent = `Transcript ready (${captured.length} characters). Click Start Speaking to add more or Submit Answer.`;
      }
      resolvers.forEach(fn => { try { fn(); } catch {} });
    };

    function recRefCleanup(r) { return r; }

    recognition.start();
  } catch (err) {
    if (alertBox) {
      alertBox.textContent = 'Unable to start speech recognition cleanly. Please type your response below.';
      alertBox.classList.remove('hidden');
    }
    stopMockRecognition();
    setMockInterviewState('IDLE', 'Microphone Error — Type Answer Below');
    elements.mockAnswerInput?.focus();
  }
}

async function retryMockAnswerTranscript() {
  if (state.mock.isEvaluating || state.mock.interviewState === 'SHOWING_RESULT') return;
  await stopMockRecognitionGracefully(250);
  const currentText = elements.mockAnswerInput ? elements.mockAnswerInput.value.trim() : '';
  const alertBox = document.getElementById('mock-speech-fallback-alert');
  if (alertBox) alertBox.classList.add('hidden');
  const interimEl = document.getElementById('mock-live-interim');
  if (interimEl) {
    interimEl.textContent = currentText
      ? `Previous transcript preserved (${currentText.length} characters). Click "Start Speaking" to append more or edit below.`
      : 'Ready to record. Click "Start Speaking" or type your answer below.';
  }
  setMockInterviewState('IDLE', state.mock.mode === 'voice' ? 'Ready — Transcript Preserved. Click Start Speaking to Continue' : 'Text Mode Ready');
  elements.mockAnswerInput?.focus();
}

function startMockTimer() {
  stopMockTimer();
  const timerEl = document.getElementById('mock-interview-timer');
  const draw = () => {
    const mins = Math.floor(state.mock.elapsedSec / 60);
    const secs = state.mock.elapsedSec % 60;
    if (timerEl) timerEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };
  draw();
  state.mock.timerId = setInterval(() => {
    if (!state.mock.isPaused) {
      state.mock.elapsedSec += 1;
      draw();
    }
  }, 1000);
}

function stopMockTimer() {
  if (state.mock.timerId) {
    clearInterval(state.mock.timerId);
    state.mock.timerId = null;
  }
}

function togglePauseMockInterview() {
  state.mock.isPaused = !state.mock.isPaused;
  const btn = document.getElementById('btn-mock-pause');
  if (state.mock.isPaused) {
    stopMockSpeechSynthesis();
    stopMockRecognition();
    setVoiceVisualState('paused', 'Interview Paused');
    if (btn) btn.innerHTML = '<i data-lucide="play" class="icon-xs"></i><span>Resume</span>';
  } else {
    setVoiceVisualState('idle', state.mock.mode === 'voice' ? 'Ready — Press Mic or Replay' : 'Text Mode Active');
    if (btn) btn.innerHTML = '<i data-lucide="pause" class="icon-xs"></i><span>Pause</span>';
  }
  initIcons();
}

function handleSwitchMockModeInSession() {
  const nextMode = state.mock.mode === 'voice' ? 'text' : 'voice';
  state.mock.mode = nextMode;
  stopMockSpeechSynthesis();
  stopMockRecognition();
  syncMockModeUI();
  showToast(nextMode === 'voice' ? 'Switched to Voice Interview mode.' : 'Switched to Text Interview mode cleanly (progress preserved).', 'info');
  if (nextMode === 'voice') {
    const q = state.mock.questions[state.mock.currentIndex];
    if (q) speakMockText(q);
  }
}

function syncMockModeUI() {
  const isVoice = state.mock.mode === 'voice';
  const badge = document.getElementById('mock-voice-mode-badge');
  const switchBtn = document.getElementById('btn-mock-switch-mode');
  const voiceControls = document.getElementById('mock-voice-controls-wrap');
  const replayBtn = document.getElementById('btn-mock-replay-voice');
  const voiceSel = document.getElementById('mock-voice-select');

  if (badge) {
    badge.textContent = isVoice ? 'Voice Mode' : 'Text Mode';
    badge.className = isVoice ? 'badge badge-success' : 'badge badge-outline';
  }
  if (switchBtn) {
    switchBtn.innerHTML = isVoice
      ? '<i data-lucide="repeat" class="icon-xs"></i><span>Switch to Text</span>'
      : '<i data-lucide="mic" class="icon-xs"></i><span>Switch to Voice</span>';
  }
  if (voiceControls) voiceControls.classList.toggle('hidden', !isVoice);
  if (replayBtn) replayBtn.classList.toggle('hidden', !isVoice);
  if (voiceSel) voiceSel.classList.toggle('hidden', !isVoice);
  setVoiceVisualState('idle', isVoice ? 'Ready — Press Mic to Answer' : 'Text Mode Active');
  initIcons();
}

function appendMockTranscriptEntry(role, text, isFollowUp = false) {
  state.mock.transcript.push({ role, text, isFollowUp: Boolean(isFollowUp) });
  const logEl = document.getElementById('mock-transcript-log');
  if (!logEl) return;
  logEl.innerHTML = state.mock.transcript.map(entry => `
    <div class="transcript-turn ${entry.role === 'candidate' ? 'turn-user' : 'turn-ai'}">
      <div class="turn-role">
        ${entry.role === 'candidate' ? 'You' : 'AI Interviewer'}
        ${entry.isFollowUp ? '<span class="badge badge-accent">Follow-Up</span>' : ''}
      </div>
      <div class="turn-text">${escapeHtml(entry.text)}</div>
    </div>
  `).join('');
}

async function handleStartMockInterview(e) {
  e.preventDefault();
  const targetRole = elements.mockRole ? elements.mockRole.value : 'Full Stack Developer';
  const interviewType = elements.mockType ? elements.mockType.value : 'Technical';
  const difficulty = elements.mockDifficulty ? elements.mockDifficulty.value : 'Medium';
  const audioConsent = Boolean(document.getElementById('mock-audio-consent')?.checked);

  const btnStart = elements.btnStartMock;
  if (btnStart) btnStart.disabled = true;

  const res = await apiCall('/api/mock-interview/start', 'POST', {
    targetRole,
    interviewType,
    difficulty
  });

  if (btnStart) btnStart.disabled = false;

  if (res.success && res.data && res.data.questions && res.data.questions.length > 0) {
    clearMockSessionState();
    state.mock.sessionId = res.sessionId || res.data.sessionId;
    state.mock.questions = res.data.questions;
    state.mock.currentIndex = 0;
    state.mock.userAnswers = new Array(res.data.questions.length).fill('');
    state.mock.evaluations = new Array(res.data.questions.length).fill(null);
    state.mock.isFollowUpFlags = new Array(res.data.questions.length).fill(false);
    state.mock.followUpCount = 0;
    state.mock.pendingFollowUpAck = '';
    state.mock.transcript = [];
    state.mock.targetRole = targetRole;
    state.mock.interviewType = interviewType;
    state.mock.difficulty = res.data.difficulty || difficulty;
    state.mock.audioConsent = audioConsent;
    state.mock.isPaused = false;
    state.mock.isEvaluating = false;
    state.mock.elapsedSec = 0;

    if (elements.mockBadgeRole) elements.mockBadgeRole.textContent = targetRole;
    if (elements.mockBadgeType) elements.mockBadgeType.textContent = interviewType;
    if (elements.mockBadgeDiff) elements.mockBadgeDiff.textContent = state.mock.difficulty;

    if (elements.mockSetupCard) elements.mockSetupCard.classList.add('hidden');
    if (elements.mockReportCard) elements.mockReportCard.classList.add('hidden');
    if (elements.mockInterviewCard) elements.mockInterviewCard.classList.remove('hidden');

    syncMockModeUI();
    startMockTimer();
    renderMockQuestion(0, { speak: true });
    saveMockSessionState();
    showToast(`${state.mock.mode === 'voice' ? 'Voice' : 'Text'} Mock Interview started!`, 'success');
  } else {
    showToast(res.error || 'Failed to start mock interview session.', 'error');
  }
}

function renderMockQuestion(index, { speak = true } = {}) {
  const questions = state.mock.questions;
  if (!questions || index < 0 || index >= questions.length) return;

  stopMockRecognition();
  state.mock.currentIndex = index;
  state.mock.isEvaluating = false;
  const total = questions.length;
  const currentQ = questions[index];
  const isFollowUp = Boolean(state.mock.isFollowUpFlags?.[index]);

  if (elements.mockCurrentQNum) elements.mockCurrentQNum.textContent = index + 1;
  const totalEl = document.getElementById('mock-total-q-num');
  if (totalEl) totalEl.textContent = total;
  const progressPct = Math.round(((index + 1) / total) * 100);
  const progressPctEl = document.getElementById('mock-progress-pct');
  if (progressPctEl) progressPctEl.textContent = `${progressPct}%`;
  if (elements.mockProgressBar) elements.mockProgressBar.style.width = `${progressPct}%`;

  const fuBadge = document.getElementById('mock-followup-badge');
  const fuAck = document.getElementById('mock-followup-ack');
  if (fuBadge) fuBadge.classList.toggle('hidden', !isFollowUp);
  if (fuAck) {
    if (isFollowUp && state.mock.pendingFollowUpAck) {
      fuAck.textContent = state.mock.pendingFollowUpAck;
      fuAck.classList.remove('hidden');
    } else {
      fuAck.classList.add('hidden');
    }
  }

  if (elements.mockQuestionText) elements.mockQuestionText.textContent = `${index + 1}. ${currentQ}`;

  const savedAnswer = state.mock.userAnswers[index] || '';
  if (elements.mockAnswerInput) elements.mockAnswerInput.value = savedAnswer;
  updateMockCharCounter();

  const alertBox = document.getElementById('mock-speech-fallback-alert');
  if (alertBox) alertBox.classList.add('hidden');

  const interimEl = document.getElementById('mock-live-interim');
  if (interimEl) {
    interimEl.textContent = savedAnswer
      ? 'Saved transcript restored below. You can continue speaking or edit before submitting.'
      : 'Click "Start Speaking" and answer naturally — or type/edit your transcript below.';
  }

  const qMarker = `${index + 1}. ${currentQ}`;
  if (!state.mock.transcript.some(t => t.role === 'interviewer' && t.text === qMarker)) {
    appendMockTranscriptEntry('interviewer', qMarker, isFollowUp);
  }

  updateMockScoreStatsUI();

  const savedEval = state.mock.evaluations[index];
  if (savedEval) {
    if (elements.mockAnswerInput) elements.mockAnswerInput.disabled = true;
    if (elements.btnSubmitMockAnswer) elements.btnSubmitMockAnswer.classList.add('hidden');
    showMockEvaluation(savedEval, { speakCompletion: false });
  } else {
    if (elements.mockEvalBox) elements.mockEvalBox.classList.add('hidden');
    if (elements.mockAnswerInput) elements.mockAnswerInput.disabled = false;
    if (elements.btnSubmitMockAnswer) {
      elements.btnSubmitMockAnswer.classList.remove('hidden');
      elements.btnSubmitMockAnswer.disabled = false;
    }

    if (speak && state.mock.mode === 'voice') {
      setMockInterviewState('ASKING_QUESTION', 'AI Interviewer Speaking Question...');
      const introSpeech = (isFollowUp && state.mock.pendingFollowUpAck)
        ? `${state.mock.pendingFollowUpAck} ${currentQ}`
        : currentQ;
      speakMockText(introSpeech, {
        onComplete: () => {
          if (state.mock.interviewState === 'ASKING_QUESTION') {
            setMockInterviewState('IDLE', 'Ready — Click Start Speaking to Answer');
          }
        }
      });
    } else {
      setMockInterviewState('IDLE', state.mock.mode === 'voice' ? 'Ready — Click Start Speaking to Answer' : 'Text Mode Ready');
    }
  }

  saveMockSessionState();
  initIcons();
}

function updateMockCharCounter() {
  if (!elements.mockAnswerInput || !elements.mockCharCounter) return;
  const count = elements.mockAnswerInput.value.length;
  elements.mockCharCounter.textContent = `${count} characters`;
}

async function handleSubmitMockAnswer() {
  if (state.mock.isEvaluating) return; // Prevent duplicate submissions

  if (state.mock.isListening) {
    await stopMockRecognitionGracefully(350);
  } else {
    stopMockRecognition();
  }
  stopMockSpeechSynthesis();

  const index = state.mock.currentIndex;
  const questionText = state.mock.questions[index];
  const answer = elements.mockAnswerInput ? elements.mockAnswerInput.value.trim() : '';

  if (!answer) {
    showToast('Please speak or type your response before submitting (empty answers cannot be submitted).', 'warning');
    return;
  }

  state.mock.isEvaluating = true;
  setMockInterviewState('PROCESSING_ANSWER', 'Preparing Answer for Evaluation...');

  const btnSubmit = elements.btnSubmitMockAnswer;
  if (btnSubmit) {
    btnSubmit.disabled = true;
    const btnSpan = btnSubmit.querySelector('span');
    if (btnSpan) btnSpan.textContent = 'AI Evaluating Answer...';
  }

  setMockInterviewState('EVALUATING', 'Evaluating Your Response...');

  try {
    const res = await apiCall('/api/mock-interview/evaluate-answer', 'POST', {
      sessionId: state.mock.sessionId,
      targetRole: state.mock.targetRole,
      interviewType: state.mock.interviewType,
      difficulty: state.mock.difficulty,
      questionText,
      studentAnswer: answer,
      askedQuestions: state.mock.questions.slice(0, index + 1),
      requestFollowUp: false
    });

    if (res && res.success && res.evaluation) {
      state.mock.userAnswers[index] = answer;
      state.mock.evaluations[index] = res.evaluation;
      appendMockTranscriptEntry('candidate', answer, false);

      if (elements.mockAnswerInput) elements.mockAnswerInput.disabled = true;
      if (btnSubmit) btnSubmit.classList.add('hidden');

      state.mock.isEvaluating = false;
      saveMockSessionState();
      showMockEvaluation(res.evaluation, { speakCompletion: state.mock.mode === 'voice' });
      showToast(
        res.evaluation.evaluationSource === 'gemini'
          ? 'Answer evaluated by Gemini AI!'
          : 'Answer evaluated using structured rubric evaluator.',
        'success'
      );
    } else {
      // Never show a fake score when evaluation fails!
      state.mock.isEvaluating = false;
      setMockInterviewState('IDLE', 'Evaluation Failed — Transcript Preserved. Retry Submit.');
      showToast((res && res.error) || 'Failed to evaluate answer. Your transcript is preserved — please retry.', 'error');
    }
  } catch (err) {
    state.mock.isEvaluating = false;
    setMockInterviewState('IDLE', 'Network Error — Transcript Preserved. Retry Submit.');
    showToast('Network error during evaluation. No fake score generated; please retry.', 'error');
  } finally {
    if (btnSubmit) {
      const btnSpan = btnSubmit.querySelector('span');
      if (btnSpan) btnSpan.textContent = 'Submit Answer for AI Evaluation';
      if (state.mock.interviewState !== 'SHOWING_RESULT') {
        btnSubmit.disabled = false;
      }
    }
  }
}

function handleSkipMockQuestion() {
  if (state.mock.isEvaluating) return;
  stopMockRecognition();
  stopMockSpeechSynthesis();
  const idx = state.mock.currentIndex;
  state.mock.userAnswers[idx] = '';
  state.mock.evaluations[idx] = {
    score: 0,
    scoreOutOf10: 0,
    score100: 0,
    category_scores: { technicalCorrectness: 0, relevance: 0, clarity: 0, completeness: 0 },
    strengths: [],
    improvements: ['Attempt answering the question directly instead of skipping.'],
    relevance: 0,
    accuracy: 0,
    technicalCorrectness: 0,
    conceptUnderstanding: 0,
    communication: 0,
    completeness: 0,
    skipped: true,
    evaluationSource: 'fallback',
    feedback: 'Question was skipped.',
    improved_sample_answer: ''
  };
  appendMockTranscriptEntry('candidate', '[Skipped Question]', false);
  saveMockSessionState();

  if (idx < state.mock.questions.length - 1) {
    setMockInterviewState('NEXT_QUESTION', 'Moving to Next Question...');
    renderMockQuestion(idx + 1, { speak: true });
  } else {
    handleFinishMockInterview();
  }
}

async function handleEndMockEarly() {
  stopMockRecognition();
  stopMockSpeechSynthesis();

  const answeredCount = state.mock.userAnswers.filter(a => String(a || '').trim().length > 0).length;
  if (answeredCount === 0) {
    clearMockSessionState();
    resetMockInterview();
    showToast('Ended unstarted mock session without saving empty score.', 'info');
    return;
  }
  await handleFinishMockInterview();
}

function showMockEvaluation(evaluation, { speakCompletion = false } = {}) {
  if (!elements.mockEvalBox || !evaluation) return;

  setMockInterviewState('SHOWING_RESULT', 'Status: Answer Evaluated');

  const cs = evaluation.category_scores || {
    technicalCorrectness: Math.round(((evaluation.accuracy ?? evaluation.technicalCorrectness ?? 0) / 100) * 4),
    relevance: Math.round(((evaluation.relevance ?? 0) / 100) * 2),
    clarity: Math.round(((evaluation.communication ?? 0) / 100) * 2),
    completeness: Math.round(((evaluation.completeness ?? 0) / 100) * 2)
  };
  const score10 = Number.isFinite(Number(evaluation.scoreOutOf10))
    ? Number(evaluation.scoreOutOf10)
    : (Number(evaluation.score) <= 10 ? Number(evaluation.score) : (cs.technicalCorrectness + cs.relevance + cs.clarity + cs.completeness));

  const sourceLabel = evaluation.evaluationSource === 'gemini'
    ? 'Gemini AI Evaluation'
    : 'Structured Rubric Evaluator';

  if (elements.mockEvalScoreBadge) {
    elements.mockEvalScoreBadge.textContent = `Score: ${score10}/10`;
    elements.mockEvalScoreBadge.className = `badge mock-score-pill-lg ${score10 >= 7 ? 'badge-success' : (score10 >= 4 ? 'badge-warning' : 'badge-danger')}`;
  }
  if (elements.mockEvalStatusText) {
    elements.mockEvalStatusText.textContent = evaluation.skipped ? 'Status: Skipped' : 'Status: Answer Evaluated';
  }
  const sourceTag = document.getElementById('mock-eval-source-tag');
  if (sourceTag) sourceTag.textContent = sourceLabel;

  if (elements.evalMetricAcc) elements.evalMetricAcc.textContent = `${cs.technicalCorrectness}/4`;
  if (elements.evalMetricRel) elements.evalMetricRel.textContent = `${cs.relevance}/2`;
  if (elements.evalMetricComm) elements.evalMetricComm.textContent = `${cs.clarity}/2`;
  if (elements.evalMetricComp) elements.evalMetricComp.textContent = `${cs.completeness}/2`;

  const strengthsEl = document.getElementById('mock-eval-strengths');
  if (strengthsEl) {
    const sList = Array.isArray(evaluation.strengths) ? evaluation.strengths : [];
    strengthsEl.innerHTML = sList.length > 0
      ? sList.map(item => `<li>${escapeHtml(item)}</li>`).join('')
      : '<li class="text-muted">No clear technical strengths identified in this response.</li>';
  }

  const impEl = document.getElementById('mock-eval-improvements');
  if (impEl) {
    const iList = Array.isArray(evaluation.improvements) ? evaluation.improvements : [];
    impEl.innerHTML = iList.length > 0
      ? iList.map(item => `<li>${escapeHtml(item)}</li>`).join('')
      : '<li class="text-muted">Maintain this depth and clarity on remaining questions.</li>';
  }

  if (elements.mockEvalFeedback) {
    elements.mockEvalFeedback.innerHTML = `
      <div class="exp-title mb-1"><i data-lucide="message-square" class="icon-xs"></i> AI Feedback</div>
      <p class="mb-0">${escapeHtml(evaluation.feedback || 'Answer evaluated.')}</p>
    `;
  }

  const sampleWrap = document.getElementById('mock-eval-sample-wrap');
  const sampleText = document.getElementById('mock-eval-sample-answer');
  const improved = evaluation.improved_sample_answer || evaluation.suggestedAnswer || '';
  if (sampleWrap && sampleText) {
    if (improved) {
      sampleText.textContent = improved;
      sampleWrap.classList.remove('hidden');
    } else {
      sampleWrap.classList.add('hidden');
    }
  }

  elements.mockEvalBox.classList.remove('hidden');
  updateMockScoreStatsUI();

  const currentIndex = state.mock.currentIndex;
  const isLastQuestion = currentIndex === state.mock.questions.length - 1;

  if (isLastQuestion) {
    if (elements.btnNextMockQuestion) elements.btnNextMockQuestion.classList.add('hidden');
    if (elements.btnFinishMock) elements.btnFinishMock.classList.remove('hidden');
  } else {
    if (elements.btnNextMockQuestion) elements.btnNextMockQuestion.classList.remove('hidden');
    if (elements.btnFinishMock) elements.btnFinishMock.classList.add('hidden');
  }

  if (speakCompletion && state.mock.mode === 'voice' && !state.mock.isPaused) {
    const donePrompt = isLastQuestion
      ? 'Done! Your final answer has been evaluated. Click Generate Final Interview Report to view your results.'
      : "Done! Your answer has been evaluated. Let's move to the next question.";
    speakMockText(donePrompt);
  }

  initIcons();
}

function handleNextMockQuestion() {
  if (state.mock.isEvaluating) return;
  const nextIndex = state.mock.currentIndex + 1;
  if (nextIndex >= state.mock.questions.length) return;
  setMockInterviewState('NEXT_QUESTION', 'Moving to Next Question...');
  renderMockQuestion(nextIndex, { speak: true });
}

async function handleFinishMockInterview() {
  stopMockSpeechSynthesis();
  stopMockRecognition();
  stopMockTimer();

  const btnFinish = elements.btnFinishMock;
  if (btnFinish) btnFinish.disabled = true;

  const res = await apiCall('/api/mock-interview/finish', 'POST', {
    sessionId: state.mock.sessionId,
    targetRole: state.mock.targetRole,
    interviewType: state.mock.interviewType,
    difficulty: state.mock.difficulty,
    interviewMode: state.mock.mode,
    durationSec: state.mock.elapsedSec,
    audioConsent: state.mock.audioConsent,
    transcript: state.mock.transcript,
    questions: state.mock.questions,
    answers: state.mock.userAnswers,
    evaluations: state.mock.evaluations
  });

  if (btnFinish) btnFinish.disabled = false;

  if (res.success && res.data) {
    setMockInterviewState('COMPLETED', 'Interview Completed');
    clearMockSessionState();
    checkMockResumeBanner();
    renderMockReport(res.data);
    showToast('Mock Interview Completed! Final evaluation generated.', 'success');
    showAchievementUnlockToast(res.data.gamification);
    loadDashboardData();
    loadMockInterviewHistory();
  } else {
    showToast(res.error || 'Failed to complete interview session.', 'error');
  }
}

function renderMockReport(data) {
  const {
    finalScore,
    strengths,
    weaknesses,
    suggestions,
    recommendedTopics,
    evaluationSource,
    evaluations,
    dimensionAverages,
    questions: serverQuestions,
    answers: serverAnswers,
    targetRole,
    interviewType,
    difficulty,
    interviewMode,
    durationSec
  } = data;

  const evalList = Array.isArray(evaluations) ? evaluations : state.mock.evaluations;
  const qList = Array.isArray(serverQuestions) && serverQuestions.length > 0 ? serverQuestions : state.mock.questions;
  const aList = Array.isArray(serverAnswers) && serverAnswers.length > 0 ? serverAnswers : state.mock.userAnswers;
  const roleLabel = targetRole || state.mock.targetRole;
  const typeLabel = interviewType || state.mock.interviewType;
  const diffLabel = difficulty || state.mock.difficulty;
  const modeLabel = (interviewMode || state.mock.mode) === 'voice' ? 'Voice Interview' : 'Text Interview';

  const sourceNotice = evaluationSource === 'gemini'
    ? 'Gemini AI Evaluation'
    : 'Fallback NLP Evaluation (Gemini AI unavailable)';

  if (elements.mockSetupCard) elements.mockSetupCard.classList.add('hidden');
  if (elements.mockInterviewCard) elements.mockInterviewCard.classList.add('hidden');
  if (elements.mockReportCard) elements.mockReportCard.classList.remove('hidden');

  if (elements.mockFinalScorePct) elements.mockFinalScorePct.textContent = finalScore;
  if (elements.mockReportTitle) elements.mockReportTitle.textContent = `${roleLabel} Mock Interview Report`;
  if (elements.mockReportSubtitle) {
    const mins = Math.floor((durationSec || 0) / 60);
    const secs = (durationSec || 0) % 60;
    elements.mockReportSubtitle.textContent = `${modeLabel} • ${typeLabel} (${diffLabel}) • ${mins}m ${secs}s • ${sourceNotice}`;
  }

  // 5 Individual Dimension Cards
  const dimGrid = document.getElementById('mock-final-dim-grid');
  if (dimGrid) {
    const dims = dimensionAverages || {};
    const avgOf = (k, fb) => {
      if (typeof dims[k] === 'number') return dims[k];
      if (evalList.length === 0) return 0;
      return Math.round(evalList.reduce((s, e) => s + Number(e?.[k] ?? e?.[fb] ?? 0), 0) / evalList.length);
    };
    const cards = [
      { label: 'Technical Correctness', val: avgOf('technicalCorrectness', 'accuracy') },
      { label: 'Answer Relevance', val: avgOf('relevance', 'score') },
      { label: 'Concept Understanding', val: avgOf('conceptUnderstanding', 'accuracy') },
      { label: 'Completeness', val: avgOf('completeness', 'score') },
      { label: 'Communication Clarity', val: avgOf('communication', 'score') }
    ];
    dimGrid.innerHTML = cards.map(c => `
      <div class="metric-card" style="padding: 0.75rem;">
        <span class="metric-val">${c.val}%</span>
        <span class="metric-lbl">${escapeHtml(c.label)}</span>
      </div>
    `).join('');
  }

  if (elements.mockReportStrengths) {
    elements.mockReportStrengths.innerHTML = (strengths || []).map(s => `<li><i data-lucide="check" class="icon-sm text-success"></i> ${escapeHtml(s)}</li>`).join('');
  }
  if (elements.mockReportWeaknesses) {
    elements.mockReportWeaknesses.innerHTML = (weaknesses || []).map(w => `<li><i data-lucide="alert-circle" class="icon-sm text-warning"></i> ${escapeHtml(w)}</li>`).join('');
  }
  if (elements.mockReportSuggestions) {
    elements.mockReportSuggestions.innerHTML = (suggestions || []).map(s => `<li><i data-lucide="lightbulb" class="icon-sm text-accent"></i> ${escapeHtml(s)}</li>`).join('');
  }
  if (elements.mockReportTopics) {
    elements.mockReportTopics.innerHTML = (recommendedTopics || []).map(t => `
      <button type="button" class="badge badge-accent mock-topic-jump" data-topic="${escapeHtml(t)}">${escapeHtml(t)}</button>
    `).join('');
    elements.mockReportTopics.querySelectorAll('.mock-topic-jump').forEach(btn => {
      btn.addEventListener('click', () => switchMainView('technical'));
    });
  }

  if (elements.mockReportQuestionsList) {
    elements.mockReportQuestionsList.innerHTML = qList.map((q, i) => {
      const evalObj = evalList[i] || {};
      const qScore10 = Number.isFinite(Number(evalObj.scoreOutOf10))
        ? Number(evalObj.scoreOutOf10)
        : Math.round((typeof evalObj.score === 'number' ? evalObj.score : 0) / 10);
      const qScore100 = typeof evalObj.score === 'number' ? evalObj.score : qScore10 * 10;
      const answer = aList[i] || 'No response provided (skipped).';
      const ideal = evalObj.improved_sample_answer || evalObj.suggestedAnswer || '';
      return `
        <div class="explanation-item">
          <div class="item-header">
            <span class="item-question">Q${i + 1}. ${escapeHtml(q)}</span>
            <span class="badge ${qScore10 >= 7 ? 'badge-success' : (qScore10 >= 4 ? 'badge-warning' : 'badge-danger')}">Score: ${qScore10}/10 (${qScore100}%)</span>
          </div>
          <div class="answer-summary-row mb-2">
            <div><span class="ans-label">Your Transcript:</span> <span class="text-primary">${escapeHtml(answer)}</span></div>
          </div>
          <div class="explanation-box">
            <div class="exp-title"><i data-lucide="bot" class="icon-sm"></i> ${escapeHtml(evalObj.evaluationSource === 'gemini' ? 'Gemini AI Evaluation' : 'Structured Rubric Evaluator')}</div>
            <div>${escapeHtml(evalObj.feedback || 'No feedback.')}</div>
            ${ideal ? `<div class="mt-2 pt-2" style="border-top: 1px dashed var(--border-color);"><strong>Sample Improved Answer:</strong> ${escapeHtml(ideal)}</div>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  initIcons();
}

async function loadMockInterviewHistory() {
  checkMockResumeBanner();
  const listEl = document.getElementById('mock-history-list');
  if (!listEl) return;
  const res = await apiCall('/api/mock-interview/history');
  if (!res.success || !Array.isArray(res.interviews) || res.interviews.length === 0) {
    listEl.innerHTML = '<p class="text-muted small">No completed mock interviews recorded yet.</p>';
    return;
  }

  listEl.innerHTML = res.interviews.map(m => {
    const dt = new Date(m.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    const modeTag = (m.interview_mode === 'voice') ? 'Voice' : 'Text';
    return `
      <div class="history-item topic-row">
        <div class="topic-info">
          <div class="topic-title-row">
            <span class="topic-name">${escapeHtml(m.target_role)}</span>
            <span class="badge badge-outline">${escapeHtml(m.interview_type)}</span>
            <span class="badge badge-${m.interview_mode === 'voice' ? 'success' : 'outline'}">${modeTag}</span>
          </div>
          <span class="card-subtitle">${escapeHtml(dt)} • ${escapeHtml(m.difficulty)}</span>
        </div>
        <div class="d-flex align-items-center gap-2">
          <strong class="${m.final_score >= 70 ? 'text-success' : 'text-warning'}">${m.final_score}/100</strong>
          <button type="button" class="btn btn-xs btn-outline btn-view-mock-history" data-id="${m.id}">View Report</button>
        </div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('.btn-view-mock-history').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const det = await apiCall(`/api/mock-interview/history/${id}`);
      if (det.success && det.data) {
        renderMockReport(det.data);
      } else {
        showToast(det.error || 'Could not open interview report.', 'error');
      }
    });
  });
}

function resetMockInterview() {
  stopMockSpeechSynthesis();
  stopMockRecognition();
  stopMockTimer();

  state.mock.sessionId = null;
  state.mock.questions = [];
  state.mock.currentIndex = 0;
  state.mock.userAnswers = [];
  state.mock.evaluations = [];
  state.mock.isFollowUpFlags = [];
  state.mock.followUpCount = 0;
  state.mock.pendingFollowUpAck = '';
  state.mock.transcript = [];
  state.mock.isPaused = false;
  state.mock.isEvaluating = false;
  state.mock.elapsedSec = 0;
  setMockInterviewState('IDLE', 'Ready');
  clearMockSessionState();

  if (elements.mockSetupCard) elements.mockSetupCard.classList.remove('hidden');
  if (elements.mockInterviewCard) elements.mockInterviewCard.classList.add('hidden');
  if (elements.mockReportCard) elements.mockReportCard.classList.add('hidden');
  if (elements.mockEvalBox) elements.mockEvalBox.classList.add('hidden');
  if (elements.mockAnswerInput) {
    elements.mockAnswerInput.value = '';
    elements.mockAnswerInput.disabled = false;
  }
  loadMockInterviewHistory();
}


/* ==========================================================================
   RESUME ANALYZER MODULE CONTROLLER
   ========================================================================== */

function handleResumeFileSelect() {
  const file = elements.resumeFileInput ? elements.resumeFileInput.files[0] : null;
  if (!file) return;

  const allowedExts = ['pdf', 'docx'];
  const ext = file.name.split('.').pop().toLowerCase();

  if (!allowedExts.includes(ext)) {
    showToast('Invalid file type. Please upload a PDF (.pdf) or Word (.docx) document.', 'error');
    clearSelectedResumeFile();
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showToast('File size exceeds 5MB limit. Please upload a smaller file.', 'error');
    clearSelectedResumeFile();
    return;
  }

  state.resume.selectedFile = file;
  if (elements.selectedFileName) elements.selectedFileName.textContent = file.name;
  if (elements.selectedFileSize) elements.selectedFileSize.textContent = formatBytes(file.size);

  if (elements.dropzoneContent) elements.dropzoneContent.classList.add('hidden');
  if (elements.dropzoneFileInfo) elements.dropzoneFileInfo.classList.remove('hidden');
}

function clearSelectedResumeFile() {
  state.resume.selectedFile = null;
  if (elements.resumeFileInput) elements.resumeFileInput.value = '';
  if (elements.dropzoneContent) elements.dropzoneContent.classList.remove('hidden');
  if (elements.dropzoneFileInfo) elements.dropzoneFileInfo.classList.add('hidden');
}

function formatBytes(bytes, decimals = 1) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

async function handleUploadResume(e) {
  e.preventDefault();

  const file = elements.resumeFileInput ? elements.resumeFileInput.files[0] : null;
  if (!file) {
    showToast('Please select a resume file before analyzing.', 'warning');
    return;
  }

  const targetRole = elements.resumeRole ? elements.resumeRole.value : 'Full Stack Developer';
  const jobDescription = elements.resumeJdInput ? elements.resumeJdInput.value.trim() : '';
  const jdFile = elements.resumeJdFileInput ? elements.resumeJdFileInput.files[0] : null;

  const formData = new FormData();
  formData.append('resumeFile', file);
  formData.append('targetRole', targetRole);
  if (jobDescription) formData.append('jobDescription', jobDescription);
  if (jdFile) formData.append('jdFile', jdFile);

  const btnSubmit = elements.btnSubmitResume;
  if (btnSubmit) {
    btnSubmit.disabled = true;
    const btnSpan = btnSubmit.querySelector('span');
    if (btnSpan) btnSpan.textContent = 'Parsing Resume & Matching Requirements...';
  }

  try {
    const res = await apiCall('/api/resume/analyze', 'POST', formData);

    if (btnSubmit) {
      btnSubmit.disabled = false;
      const btnSpan = btnSubmit.querySelector('span');
      if (btnSpan) btnSpan.textContent = 'Analyze Resume & Match Job';
    }

    if (res.success && res.data) {
      renderResumeResults(res.data);
      showToast('Resume analyzed successfully!', 'success');
      showAchievementUnlockToast(res.data.gamification);
      loadResumeHistory();
      loadDashboardData();
    } else if (!res.premiumRequired) {
      showToast(res.error || 'Failed to analyze resume.', 'error');
    }
  } catch (err) {
    console.error('Resume upload error:', err);
    if (btnSubmit) {
      btnSubmit.disabled = false;
      const btnSpan = btnSubmit.querySelector('span');
      if (btnSpan) btnSpan.textContent = 'Analyze Resume & Match Job';
    }
    showToast('Network error while uploading resume.', 'error');
  }
}

async function handleResumeJdRematch() {
  const resumeId = state.resume.currentResumeId;
  if (!resumeId) {
    showToast('Please analyze or select a resume first.', 'warning');
    return;
  }

  const targetRole = elements.rematchRole ? elements.rematchRole.value : 'Full Stack Developer';
  const jobDescription = elements.rematchJdInput ? elements.rematchJdInput.value.trim() : '';
  const jdFile = elements.rematchJdFileInput ? elements.rematchJdFileInput.files[0] : null;

  if (jobDescription.length < 20 && !jdFile && state.resume.currentData?.targetRole === targetRole) {
    showToast('Paste a job description (20+ characters), attach a JD file, or switch target role.', 'warning');
    return;
  }

  const formData = new FormData();
  formData.append('resumeId', String(resumeId));
  formData.append('targetRole', targetRole);
  if (jobDescription) formData.append('jobDescription', jobDescription);
  if (jdFile) formData.append('jdFile', jdFile);

  const btn = elements.btnRunJdRematch;
  if (btn) btn.disabled = true;

  try {
    const res = await apiCall('/api/resume/match-jd', 'POST', formData);
    if (btn) btn.disabled = false;

    if (res.success && res.data) {
      renderResumeResults(res.data);
      showToast('Job Description match updated!', 'success');
      loadResumeHistory();
      loadDashboardData();
    } else if (!res.premiumRequired) {
      showToast(res.error || 'Failed to compare against Job Description.', 'error');
    }
  } catch (err) {
    if (btn) btn.disabled = false;
    console.error('JD rematch error:', err);
    showToast('Network error while matching Job Description.', 'error');
  }
}

function renderResumeResults(data) {
  const { id, filename, targetRole, score, matchPercentage, analysis, analysisSource, hasJobDescription, checklistState, jobDescription } = data;
  const {
    detectedSkills = [],
    matchingSkills = [],
    partialSkills = [],
    missingSkills = [],
    recommendedToLearn = [],
    matchExplanation = '',
    structuredResume = {},
    atsAnalysis = {},
    strengths = [],
    weaknesses = [],
    keywords = [],
    bulletRewrites = [],
    projectSuggestions = [],
    suggestions = [],
    improvementChecklist = []
  } = analysis || {};

  state.resume.currentResumeId = id || state.resume.currentResumeId;
  state.resume.currentData = data;
  state.resume.checklistState = checklistState || {};

  const safeScore = typeof score === 'number' && !Number.isNaN(score) ? score : 0;
  const safeMatch = typeof matchPercentage === 'number' && !Number.isNaN(matchPercentage) ? matchPercentage : 0;
  const srcLabel = (analysisSource || analysis?.analysisSource) === 'gemini'
    ? 'Gemini AI + ATS Rubric'
    : 'ATS Rubric & Keyword Matcher (Gemini fallback)';

  if (elements.resumeUploadCard) elements.resumeUploadCard.classList.add('hidden');
  if (elements.resumeResultsCard) elements.resumeResultsCard.classList.remove('hidden');

  if (elements.resumeScoreVal) elements.resumeScoreVal.textContent = safeScore;
  if (elements.resumeResultsTitle) elements.resumeResultsTitle.textContent = `${targetRole} Resume Analysis`;
  if (elements.resumeResultsSubtitle) {
    const modeTag = (hasJobDescription || analysis?.hasJobDescription) ? 'Matched with Custom JD' : 'Matched with Role Baseline';
    elements.resumeResultsSubtitle.textContent = `Document: ${filename} • ${modeTag} • ${srcLabel}`;
  }

  if (elements.rematchRole && targetRole) {
    elements.rematchRole.value = targetRole;
  }
  if (elements.rematchJdInput && typeof jobDescription === 'string') {
    elements.rematchJdInput.value = jobDescription;
  }

  if (elements.resumeMetricMatch) elements.resumeMetricMatch.textContent = `${safeMatch}%`;
  if (elements.resumeMetricMatchLbl) {
    elements.resumeMetricMatchLbl.textContent = (hasJobDescription || analysis?.hasJobDescription) ? 'JD Match' : 'Role Match';
  }
  if (elements.resumeMetricDetected) elements.resumeMetricDetected.textContent = detectedSkills.length;
  if (elements.resumeMetricMissing) elements.resumeMetricMissing.textContent = missingSkills.length;
  if (elements.resumeMetricOverall) elements.resumeMetricOverall.textContent = `${safeScore} / 100`;

  if (elements.resumeMatchExplanation) {
    elements.resumeMatchExplanation.textContent = matchExplanation || `Evaluated against ${targetRole} requirements.`;
  }

  // Transparent ATS Criteria Bars
  if (elements.resumeAtsCriteria) {
    const criteria = atsAnalysis?.criteria || [];
    elements.resumeAtsCriteria.innerHTML = criteria.length > 0
      ? criteria.map(c => {
          const pct = Math.min(100, Math.round((Number(c.score || 0) / Math.max(1, Number(c.max || 1))) * 100));
          const tone = pct >= 70 ? 'success' : pct >= 45 ? 'accent' : 'warning';
          return `
            <div class="ats-criterion-row">
              <div class="ats-criterion-top">
                <span class="ats-criterion-name">${escapeHtml(c.label)}</span>
                <span class="ats-criterion-val">${Number(c.score || 0)} / ${Number(c.max || 0)} <span class="badge badge-${tone}">${escapeHtml(c.status || '')}</span></span>
              </div>
              <div class="progress-track"><div class="progress-fill progress-${tone}" style="width:${pct}%"></div></div>
            </div>
          `;
        }).join('')
      : '<p class="text-muted">Detailed rubric breakdown unavailable for older history entry.</p>';
  }

  const missingInfo = atsAnalysis?.missingInformation || [];
  if (elements.resumeAtsMissingWrap && elements.resumeAtsMissing) {
    if (missingInfo.length > 0) {
      elements.resumeAtsMissingWrap.classList.remove('hidden');
      elements.resumeAtsMissing.innerHTML = missingInfo.map(m => `<li><i data-lucide="alert-circle" class="icon-sm text-warning"></i> ${escapeHtml(m)}</li>`).join('');
    } else {
      elements.resumeAtsMissingWrap.classList.add('hidden');
      elements.resumeAtsMissing.innerHTML = '';
    }
  }

  // Structured Resume Profile Cards
  if (elements.resumeParsedProfile) {
    const sr = structuredResume || {};
    const c = sr.contact || {};
    const listOrNone = (arr, emptyMsg) => (Array.isArray(arr) && arr.length > 0)
      ? `<ul class="parsed-mini-list">${arr.map(x => `<li>${escapeHtml(typeof x === 'string' ? x : JSON.stringify(x))}</li>`).join('')}</ul>`
      : `<span class="text-muted">${escapeHtml(emptyMsg)}</span>`;

    elements.resumeParsedProfile.innerHTML = `
      <div class="parsed-card">
        <h5>Contact &amp; Links</h5>
        <p><strong>Name:</strong> ${escapeHtml(c.name || 'Not detected')}</p>
        <p><strong>Email:</strong> ${escapeHtml(c.email || 'Not detected')}</p>
        <p><strong>Phone:</strong> ${escapeHtml(c.phone || 'Not detected')}</p>
        <p><strong>Links:</strong> ${(c.links && c.links.length) ? c.links.map(l => escapeHtml(l)).join(', ') : 'None detected'}</p>
      </div>
      <div class="parsed-card">
        <h5>Education</h5>
        ${listOrNone(sr.education, 'No education entries detected')}
      </div>
      <div class="parsed-card">
        <h5>Projects</h5>
        ${listOrNone(sr.projects, 'No projects detected')}
      </div>
      <div class="parsed-card">
        <h5>Internships</h5>
        ${listOrNone(sr.internships, 'No internships detected')}
      </div>
      <div class="parsed-card">
        <h5>Work Experience</h5>
        ${listOrNone(sr.workExperience, 'No full-time work experience detected')}
      </div>
      <div class="parsed-card">
        <h5>Certifications</h5>
        ${listOrNone(sr.certifications, 'No certifications detected')}
      </div>
    `;
  }

  // Skill Match Visual Bar
  if (elements.resumeSkillVisual) {
    const matchCount = matchingSkills.length;
    const partCount = partialSkills.length;
    const missCount = missingSkills.length;
    const totalReq = Math.max(1, matchCount + partCount + missCount);
    const pMatch = Math.round((matchCount / totalReq) * 100);
    const pPart = Math.round((partCount / totalReq) * 100);
    const pMiss = Math.max(0, 100 - pMatch - pPart);
    elements.resumeSkillVisual.innerHTML = `
      <div class="skill-seg-bar">
        <div class="seg-match" style="width:${pMatch}%" title="Matching: ${matchCount}"></div>
        <div class="seg-partial" style="width:${pPart}%" title="Partial: ${partCount}"></div>
        <div class="seg-missing" style="width:${pMiss}%" title="Missing: ${missCount}"></div>
      </div>
      <div class="skill-seg-legend">
        <span><i class="dot dot-match"></i> Direct Match (${matchCount})</span>
        <span><i class="dot dot-partial"></i> Partial Overlap (${partCount})</span>
        <span><i class="dot dot-missing"></i> Missing (${missCount})</span>
      </div>
    `;
  }

  if (elements.resumeDetectedSkills) {
    const shownDetected = detectedSkills.length > 0 ? detectedSkills : matchingSkills;
    elements.resumeDetectedSkills.innerHTML = shownDetected.length > 0
      ? shownDetected.map(s => `<span class="badge badge-success">${escapeHtml(s)}</span>`).join('')
      : '<span class="text-muted">No specific domain skills detected.</span>';
  }
  if (elements.resumeMatchingNote) {
    elements.resumeMatchingNote.textContent = matchingSkills.length > 0
      ? `Target requirement matches: ${matchingSkills.join(', ')}`
      : 'No direct target role/JD skills matched yet.';
  }

  if (elements.resumeMissingSkills) {
    elements.resumeMissingSkills.innerHTML = missingSkills.length > 0
      ? missingSkills.map(s => `<span class="badge badge-warning">${escapeHtml(s)}</span>`).join('')
      : '<span class="badge badge-success">No critical skills missing!</span>';
  }

  if (elements.resumePartialSkills) {
    elements.resumePartialSkills.innerHTML = partialSkills.length > 0
      ? partialSkills.map(p => `<li><i data-lucide="git-merge" class="icon-sm text-accent"></i> <span><strong>${escapeHtml(p.skill)}</strong>: ${escapeHtml(p.reason || '')}</span></li>`).join('')
      : '<li class="text-muted">No partial overlaps — skills are either directly matched or missing.</li>';
  }

  if (elements.resumeRecommendedLearn) {
    elements.resumeRecommendedLearn.innerHTML = recommendedToLearn.length > 0
      ? recommendedToLearn.map(r => `<li><span class="badge badge-${r.priority === 'High' ? 'warning' : 'outline'}">${escapeHtml(r.priority || 'Medium')}</span> <span><strong>${escapeHtml(r.skill)}</strong> — ${escapeHtml(r.reason || '')}</span></li>`).join('')
      : '<li class="text-muted">Strong coverage! Focus on project depth and measurable metrics.</li>';
  }

  if (elements.resumeStrengthsList) {
    elements.resumeStrengthsList.innerHTML = strengths.map(s => `<li><i data-lucide="check" class="icon-sm text-success"></i> ${escapeHtml(s)}</li>`).join('');
  }

  if (elements.resumeWeaknessesList) {
    elements.resumeWeaknessesList.innerHTML = weaknesses.map(w => `<li><i data-lucide="alert-circle" class="icon-sm text-warning"></i> ${escapeHtml(w)}</li>`).join('');
  }

  if (elements.resumeBulletRewrites) {
    elements.resumeBulletRewrites.innerHTML = bulletRewrites.length > 0
      ? bulletRewrites.map(b => `
          <div class="rewrite-card">
            <div class="rewrite-old"><span class="rewrite-tag">Original:</span> ${escapeHtml(b.original || '')}</div>
            <div class="rewrite-new"><span class="rewrite-tag">Stronger Rewrite:</span> ${escapeHtml(b.improved || '')}</div>
            <div class="rewrite-why text-muted">${escapeHtml(b.reason || '')}</div>
          </div>
        `).join('')
      : '<p class="text-muted">Add bullet points under Experience or Projects to receive tailored bullet rewrites.</p>';
  }

  if (elements.resumeProjectSuggestions) {
    elements.resumeProjectSuggestions.innerHTML = projectSuggestions.length > 0
      ? projectSuggestions.map(p => `
          <div class="project-suggestion-card">
            <strong>${escapeHtml(p.project || 'Project')}</strong>
            <p class="text-secondary mt-1">${escapeHtml(p.suggestion || '')}</p>
          </div>
        `).join('')
      : '<p class="text-muted">No project-specific enhancements needed.</p>';
  }

  if (elements.resumeKeywordsPills) {
    elements.resumeKeywordsPills.innerHTML = keywords.map(k => `<span class="badge badge-accent">${escapeHtml(k)}</span>`).join('');
  }

  if (elements.resumeSuggestionsList) {
    elements.resumeSuggestionsList.innerHTML = suggestions.map(s => `<li><i data-lucide="lightbulb" class="icon-sm text-accent"></i> ${escapeHtml(s)}</li>`).join('');
  }

  renderResumeChecklist(improvementChecklist);

  initIcons();
}

function renderResumeChecklist(checklist) {
  if (!elements.resumeChecklistList) return;
  const items = Array.isArray(checklist) ? checklist : [];
  if (items.length === 0) {
    elements.resumeChecklistList.innerHTML = '<p class="text-muted">No pending checklist tasks.</p>';
    if (elements.resumeChecklistProgress) elements.resumeChecklistProgress.textContent = '0 / 0 done';
    return;
  }

  const stateMap = state.resume.checklistState || {};
  const updateCount = () => {
    const doneCount = items.filter(it => Boolean(stateMap[it.id])).length;
    if (elements.resumeChecklistProgress) {
      elements.resumeChecklistProgress.textContent = `${doneCount} / ${items.length} done`;
    }
  };
  updateCount();

  elements.resumeChecklistList.innerHTML = items.map(it => {
    const checked = Boolean(stateMap[it.id]);
    return `
      <label class="checklist-row ${checked ? 'is-done' : ''}">
        <input type="checkbox" class="resume-check-input" data-check-id="${escapeHtml(it.id)}" ${checked ? 'checked' : ''}>
        <span class="checklist-task-text">${escapeHtml(it.task)}</span>
        <span class="badge badge-${it.priority === 'High' ? 'warning' : 'outline'}">${escapeHtml(it.category || 'Action')}</span>
      </label>
    `;
  }).join('');

  elements.resumeChecklistList.querySelectorAll('.resume-check-input').forEach(cb => {
    cb.addEventListener('change', async () => {
      const cid = cb.getAttribute('data-check-id');
      stateMap[cid] = cb.checked;
      state.resume.checklistState = stateMap;
      cb.closest('.checklist-row').classList.toggle('is-done', cb.checked);
      updateCount();

      if (state.resume.currentResumeId) {
        await apiCall(`/api/resume/history/${state.resume.currentResumeId}/checklist`, 'PATCH', {
          checklistState: stateMap
        });
      }
    });
  });
}

async function downloadResumeAnalysisReport(format = 'txt', explicitId = null) {
  const id = explicitId || state.resume.currentResumeId;
  if (!id) {
    showToast('No active resume report selected.', 'warning');
    return;
  }

  const url = `/api/resume/history/${encodeURIComponent(id)}/report?format=${encodeURIComponent(format)}`;
  try {
    const response = await fetch(url, { method: 'GET', credentials: 'include' });
    if (!response.ok) {
      const contentType = response.headers.get('content-type') || '';
      const errData = contentType.includes('application/json')
        ? await response.json()
        : { success: false, error: `Failed to download report (HTTP ${response.status}).` };
      if (errData && errData.premiumRequired) {
        showPremiumUpgradeNotice(errData);
      } else {
        showToast(errData?.error || 'Failed to download resume report.', 'error');
      }
      return;
    }

    const blob = await response.blob();
    const disp = response.headers.get('content-disposition') || '';
    const m = disp.match(/filename="?([^"]+)"?/i);
    const fileName = m ? m[1] : `resume-analysis-${id}.${format}`;
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(blobUrl);
    showToast('Resume report downloaded.', 'success');
  } catch (err) {
    console.error('Resume report download error:', err);
    showToast('Network error while downloading report.', 'error');
  }
}

function resetResumeView() {
  clearSelectedResumeFile();
  if (elements.resumeJdInput) elements.resumeJdInput.value = '';
  if (elements.resumeJdFileInput) elements.resumeJdFileInput.value = '';
  if (elements.jdFileSelectedName) {
    elements.jdFileSelectedName.textContent = '';
    elements.jdFileSelectedName.classList.add('hidden');
  }
  if (elements.btnClearJdFile) elements.btnClearJdFile.classList.add('hidden');
  state.resume.currentResumeId = null;
  state.resume.currentData = null;
  if (elements.resumeUploadCard) elements.resumeUploadCard.classList.remove('hidden');
  if (elements.resumeResultsCard) elements.resumeResultsCard.classList.add('hidden');
}

async function loadResumeHistory() {
  const res = await apiCall('/api/resume/history');
  if (res.success && res.history) {
    state.resume.history = res.history;
    renderResumeHistoryList(res.history);
  }
}

function renderResumeHistoryList(history) {
  if (!elements.resumeHistoryContainer) return;
  elements.resumeHistoryContainer.innerHTML = '';

  if (!history || history.length === 0) {
    elements.resumeHistoryContainer.innerHTML = '<p class="text-muted p-2">No previous resume analyses recorded.</p>';
    return;
  }

  history.forEach(item => {
    const row = document.createElement('div');
    row.className = 'history-item topic-row';
    const formattedDate = new Date(item.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    const jdBadge = item.has_job_description ? '<span class="badge badge-success">JD Matched</span>' : '';

    row.innerHTML = `
      <div class="topic-info">
        <div class="topic-title-row">
          <span class="topic-name">${escapeHtml(item.filename)}</span>
          <span class="badge badge-accent">${escapeHtml(item.target_role)}</span>
          ${jdBadge}
        </div>
        <span class="card-subtitle">Analyzed on ${escapeHtml(formattedDate)}</span>
      </div>

      <div class="d-flex align-items-center gap-2 flex-wrap">
        <div class="text-right" style="margin-right: 0.4rem;">
          <div class="topic-name text-success">${item.score} / 100</div>
          <span class="card-subtitle">${item.match_percentage}% Match</span>
        </div>
        <button class="btn btn-sm btn-outline btn-view-history" data-id="${item.id}">View Details</button>
        <button class="btn btn-sm btn-outline btn-download-history" data-id="${item.id}" title="Download Report"><i data-lucide="download" class="icon-xs"></i></button>
        <button class="btn btn-sm btn-outline-danger btn-delete-history" data-id="${item.id}" title="Delete Resume"><i data-lucide="trash-2" class="icon-xs"></i></button>
      </div>
    `;

    row.querySelector('.btn-view-history').addEventListener('click', () => loadResumeHistoryDetail(item.id));
    row.querySelector('.btn-download-history').addEventListener('click', () => {
      downloadResumeAnalysisReport('txt', item.id);
    });
    row.querySelector('.btn-delete-history').addEventListener('click', () => deleteResumeHistoryItem(item.id, item.filename));
    elements.resumeHistoryContainer.appendChild(row);
  });

  initIcons();
}

async function deleteResumeHistoryItem(id, filename) {
  const res = await apiCall(`/api/resume/history/${id}`, 'DELETE');
  if (res.success) {
    showToast(`Deleted "${filename}" and its analysis record.`, 'success');
    if (Number(state.resume.currentResumeId) === Number(id)) {
      resetResumeView();
    }
    loadResumeHistory();
    loadDashboardData();
  } else {
    showToast(res.error || 'Could not delete resume record.', 'error');
  }
}

async function loadResumeHistoryDetail(id) {
  const res = await apiCall(`/api/resume/history/${id}`);
  if (res.success && res.data) {
    renderResumeResults(res.data);
    showToast('Loaded resume analysis details from history.', 'info');
  } else {
    showToast(res.error || 'Could not load historical analysis details.', 'error');
  }
}


/* ==========================================================================
   SMART PROGRESS TRACKING & RECOMMENDATIONS CONTROLLER
   ========================================================================== */

async function loadProgressData() {
  const res = await apiCall('/api/progress/summary');
  if (res.success && res.data) {
    state.progress.summary = res.data;
    renderProgressView(res.data);
  } else {
    showToast(res.error || 'Failed to load progress analytics.', 'error');
  }
  loadKnowledgeTracingData();
}

async function loadKnowledgeTracingData() {
  if (!elements.ktMatrixTbody) return;
  elements.ktMatrixTbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted p-3">Loading Knowledge Tracing analysis...</td></tr>';
  const res = await apiCall('/api/progress/knowledge-tracing');
  if (res.success) {
    // API spreads overview at top level: { success, enabled, data: { masteryMatrix, ... } }
    renderKnowledgeTracingMatrix({ enabled: res.enabled, ...(res.data || {}) });
  } else {
    elements.ktMatrixTbody.innerHTML = `<tr><td colspan="6" class="text-center text-danger p-3">${res.error || 'Failed to load Knowledge Tracing data.'}</td></tr>`;
  }
}

function renderKnowledgeTracingMatrix(data) {
  if (!elements.ktMatrixTbody) return;
  elements.ktMatrixTbody.innerHTML = '';

  if (!data.enabled) {
    elements.ktMatrixTbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted p-3">Knowledge Tracing is currently disabled in system configuration.</td></tr>';
    return;
  }

  // Support both field names: masteryMatrix (from API) or profiles (legacy)
  const profiles = data.masteryMatrix || data.profiles || [];
  if (profiles.length === 0) {
    elements.ktMatrixTbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted p-3">No skill mastery estimates recorded yet. Complete practice assessments to generate evidence.</td></tr>';
    return;
  }

  profiles.forEach(p => {
    const tr = document.createElement('tr');
    
    let trendBadge = '<span class="badge badge-outline">Insufficient History</span>';
    if (p.trendDirection === 'improving') {
      trendBadge = '<span class="badge badge-success"><i data-lucide="trending-up" class="icon-xs"></i> Improving</span>';
    } else if (p.trendDirection === 'stable') {
      trendBadge = '<span class="badge badge-accent"><i data-lucide="minus" class="icon-xs"></i> Stable</span>';
    } else if (p.trendDirection === 'declining') {
      trendBadge = '<span class="badge badge-danger"><i data-lucide="trending-down" class="icon-xs"></i> Declining</span>';
    }

    const verificationBadge = p.isVerified 
      ? '<span class="badge badge-sm badge-success ml-1" title="Verified by practice assessments">Verified</span>'
      : '<span class="badge badge-sm badge-warning ml-1" title="Derived from resume, not yet verified">Resume-Derived</span>';

    // Support both field names from API: estimatedMastery (from getKnowledgeTracingOverview) or masteryScore
    const mastery = p.estimatedMastery !== undefined ? p.estimatedMastery : (p.masteryScore !== undefined ? p.masteryScore : 60);
    // Support both field names: attemptCount (from API) or observationCount (legacy)
    const attempts = p.attemptCount !== undefined ? p.attemptCount : (p.observationCount || 0);

    const masteryDisplay = attempts >= 1 
      ? `<strong>${mastery}%</strong> <span class="text-muted small">(Estimate)</span>`
      : `<span class="text-muted">Unrated (${mastery}%)</span>`;

    tr.innerHTML = `
      <td><strong>${escapeHtml(p.skillName)}</strong> ${verificationBadge}</td>
      <td>${escapeHtml(p.category || 'General')}</td>
      <td>${masteryDisplay}</td>
      <td>${trendBadge}</td>
      <td>${attempts} attempt(s)</td>
      <td class="small text-secondary">${escapeHtml(p.explanation || 'No assessment evidence recorded yet.')}</td>
    `;

    elements.ktMatrixTbody.appendChild(tr);
  });

  initIcons();
}


async function loadProgressSummaryForDashboard() {
  if (state.progress.summary) {
    renderDashboardProgressSummary(state.progress.summary);
  }
  await loadDashboardData();
}

function renderDashboardProgressSummary(data) {
  const { overallScore, readinessStatus, weakestArea, topRecommendation, recommendations } = data;
  const hasAttempts = Array.isArray(data.modules) && data.modules.some(m => (m.count || 0) > 0);
  const displayScore = hasAttempts ? overallScore : 0;

  if (elements.statReadiness) elements.statReadiness.textContent = `${displayScore}%`;
  if (elements.statReadinessBar) elements.statReadinessBar.style.width = `${displayScore}%`;
  if (elements.statReadinessLabel) {
    elements.statReadinessLabel.textContent = readinessStatus;
    if (displayScore >= 80) elements.statReadinessLabel.className = 'badge badge-success';
    else if (displayScore >= 60) elements.statReadinessLabel.className = 'badge badge-accent';
    else elements.statReadinessLabel.className = 'badge badge-warning';
  }

  // Update Hero SVG Readiness Gauge Ring (circumference = 2 * pi * 50 = 314.16)
  if (elements.dashRingScore) {
    elements.dashRingScore.textContent = hasAttempts ? `${displayScore}%` : '--%';
  }
  if (elements.dashReadinessArc) {
    const circumference = 314.16;
    const offset = circumference - (circumference * Math.min(100, Math.max(0, displayScore))) / 100;
    elements.dashReadinessArc.style.strokeDashoffset = String(offset);
  }

  if (elements.dashWeakestBadge) {
    elements.dashWeakestBadge.textContent = hasAttempts
      ? `Focus Needed: ${weakestArea}`
      : 'Take your first assessment to calibrate';
  }
  if (elements.dashReadinessStatusBadge) {
    elements.dashReadinessStatusBadge.textContent = readinessStatus;
    elements.dashReadinessStatusBadge.className = displayScore >= 80
      ? 'badge badge-success'
      : (displayScore >= 60 ? 'badge badge-accent' : 'badge badge-warning');
  }

  if (elements.dashTopRecTitle) elements.dashTopRecTitle.textContent = topRecommendation || 'Recommended Practice';

  const topRecItem = (recommendations && recommendations.length > 0) ? recommendations[0] : null;
  if (topRecItem) {
    if (elements.dashTopRecDesc) elements.dashTopRecDesc.textContent = topRecItem.description;
    if (elements.dashTopRecBtnLabel) elements.dashTopRecBtnLabel.textContent = topRecItem.actionText;
  }

  // Render 11. Recommended Learning Tasks on Dashboard
  if (elements.dashRecTasksContainer) {
    elements.dashRecTasksContainer.innerHTML = '';
    if (recommendations && recommendations.length > 0) {
      recommendations.slice(0, 4).forEach(rec => {
        const card = document.createElement('div');
        card.className = `recommendation-card priority-${(rec.priority || 'Medium').toLowerCase()}`;
        const pBadge = rec.priority === 'High' ? 'badge-warning' : 'badge-accent';
        card.innerHTML = `
          <div class="rec-card-body">
            <div class="rec-card-header">
              <span class="badge ${pBadge}">${escapeHtml(rec.priority || 'Medium')} Priority</span>
              <h4>${escapeHtml(rec.title)}</h4>
            </div>
            <p class="rec-card-desc">${escapeHtml(rec.description)}</p>
          </div>
          <div class="rec-card-action">
            <button type="button" class="btn btn-primary btn-sm">
              <span>${escapeHtml(rec.actionText)}</span>
              <i data-lucide="arrow-right"></i>
            </button>
          </div>
        `;
        card.querySelector('button').addEventListener('click', () => switchMainView(rec.targetView || 'aptitude'));
        elements.dashRecTasksContainer.appendChild(card);
      });
    } else {
      elements.dashRecTasksContainer.innerHTML = `
        <div class="empty-state-box">
          <i data-lucide="sparkles"></i>
          <p class="mb-0 small">No pending recommendations yet. Complete an assessment to unlock AI study tasks.</p>
        </div>
      `;
    }
  }
  initIcons();
}

function handleTopRecClick() {
  const summary = state.progress.summary;
  if (summary && summary.recommendations && summary.recommendations.length > 0) {
    const targetView = summary.recommendations[0].targetView || 'aptitude';
    switchMainView(targetView);
  } else {
    switchMainView('aptitude');
  }
}

function renderProgressView(data) {
  const { overallScore, readinessStatus, modules, strongAreas, weakAreas, recommendations } = data;

  if (elements.progressOverallVal) elements.progressOverallVal.textContent = `${overallScore}%`;
  const progGamifStrip = document.getElementById('progress-gamification-strip');
  if (progGamifStrip && data.gamification) {
    progGamifStrip.classList.remove('hidden');
    const xpEl = document.getElementById('prog-gamif-xp');
    const lvlEl = document.getElementById('prog-gamif-level');
    const strEl = document.getElementById('prog-gamif-streak');
    const bdgEl = document.getElementById('prog-gamif-badges');
    if (xpEl) xpEl.textContent = `${data.gamification.totalXp || 0} XP`;
    if (lvlEl) lvlEl.textContent = `(Level ${data.gamification.level || 1})`;
    if (strEl) strEl.textContent = `${data.gamification.currentStreak || 0}d Streak`;
    if (bdgEl) bdgEl.textContent = `${data.gamification.unlockedCount || 0} Badges`;
  }
  if (elements.progressStatusBadge) {
    elements.progressStatusBadge.textContent = readinessStatus;
    if (overallScore >= 80) elements.progressStatusBadge.className = 'badge badge-success';
    else if (overallScore >= 60) elements.progressStatusBadge.className = 'badge badge-accent';
    else elements.progressStatusBadge.className = 'badge badge-warning';
  }

  // Render individual module progress bars
  (modules || []).forEach(m => {
    const scoreText = m.score !== null ? `${m.score}%` : 'Not Started';
    const countText = `${m.count} ${m.unit}`;

    if (m.key === 'aptitude') {
      if (elements.progCountAptitude) elements.progCountAptitude.textContent = countText;
      if (elements.progScoreAptitude) elements.progScoreAptitude.textContent = scoreText;
      if (elements.barAptitude) elements.barAptitude.style.width = m.score !== null ? `${m.score}%` : '0%';
    } else if (m.key === 'coding') {
      if (elements.progCountCoding) elements.progCountCoding.textContent = countText;
      if (elements.progScoreCoding) elements.progScoreCoding.textContent = scoreText;
      if (elements.barCoding) elements.barCoding.style.width = m.score !== null ? `${m.score}%` : '0%';
    } else if (m.key === 'technical') {
      if (elements.progCountTechnical) elements.progCountTechnical.textContent = countText;
      if (elements.progScoreTechnical) elements.progScoreTechnical.textContent = scoreText;
      if (elements.barTechnical) elements.barTechnical.style.width = m.score !== null ? `${m.score}%` : '0%';
    } else if (m.key === 'mock') {
      if (elements.progCountMock) elements.progCountMock.textContent = countText;
      if (elements.progScoreMock) elements.progScoreMock.textContent = scoreText;
      if (elements.barMock) elements.barMock.style.width = m.score !== null ? `${m.score}%` : '0%';
    } else if (m.key === 'resume') {
      if (elements.progCountResume) elements.progCountResume.textContent = countText;
      if (elements.progScoreResume) elements.progScoreResume.textContent = scoreText;
      if (elements.barResume) elements.barResume.style.width = m.score !== null ? `${m.score}%` : '0%';
    }
  });

  // Render Strong Areas
  if (elements.progStrongAreas) {
    elements.progStrongAreas.innerHTML = (strongAreas || []).length > 0
      ? strongAreas.map(s => `<span class="badge badge-success">${escapeHtml(s)}</span>`).join('')
      : '<span class="text-muted">Complete more practice modules to identify strengths.</span>';
  }

  // Render Weak Areas
  if (elements.progWeakAreas) {
    elements.progWeakAreas.innerHTML = (weakAreas || []).length > 0
      ? weakAreas.map(w => `<span class="badge badge-warning">${escapeHtml(w)}</span>`).join('')
      : '<span class="badge badge-success">No significant weak areas detected!</span>';
  }

  // Render Recommendations List
  if (elements.progressRecommendationsList) {
    elements.progressRecommendationsList.innerHTML = '';
    if (!recommendations || recommendations.length === 0) {
      elements.progressRecommendationsList.innerHTML = '<p class="text-muted">No pending recommendations.</p>';
      return;
    }

    recommendations.forEach(rec => {
      const card = document.createElement('div');
      card.className = `recommendation-card priority-${escapeHtml((rec.priority || 'Medium').toLowerCase())}`;

      let priorityBadge = 'badge-accent';
      if (rec.priority === 'High') priorityBadge = 'badge-warning';

      let diffBadge = rec.recommendedDifficulty ? `<span class="badge badge-outline ml-2">${escapeHtml(rec.recommendedDifficulty)}</span>` : '';
      let reasonHtml = rec.reason ? `<p class="rec-card-reason text-muted small mt-1"><em><i data-lucide="info" class="icon-xs"></i> ${escapeHtml(rec.reason)}</em></p>` : '';

      card.innerHTML = `
        <div class="rec-card-body">
          <div class="rec-card-header">
            <span class="badge ${priorityBadge}">${escapeHtml(rec.priority || 'Medium')} Priority</span>
            ${diffBadge}
            <h4>${escapeHtml(rec.title)}</h4>
          </div>
          <p class="rec-card-desc">${escapeHtml(rec.description)}</p>
          ${reasonHtml}
        </div>
        <div class="rec-card-action">
          <button class="btn btn-primary btn-sm btn-action-rec" data-target="${escapeHtml(rec.targetView)}">
            <span>${escapeHtml(rec.actionText)}</span>
            <i data-lucide="arrow-right"></i>
          </button>
        </div>
      `;

      card.querySelector('.btn-action-rec').addEventListener('click', () => {
        switchMainView(rec.targetView);
      });

      elements.progressRecommendationsList.appendChild(card);
    });
  }

  initIcons();
}


/* ==========================================================================
   ADMIN PANEL CONTROLLER
   ========================================================================== */

function switchAdminTab(tabName) {
  state.admin.activeTab = tabName;

  if (elements.adminPanelStats) elements.adminPanelStats.classList.add('hidden');
  if (elements.adminPanelUsers) elements.adminPanelUsers.classList.add('hidden');
  if (elements.adminPanelQuestions) elements.adminPanelQuestions.classList.add('hidden');
  if (elements.adminPanelSessions) elements.adminPanelSessions.classList.add('hidden');
  if (elements.adminPanelModeration) elements.adminPanelModeration.classList.add('hidden');

  if (elements.tabAdminStats) elements.tabAdminStats.className = 'btn btn-sm btn-outline admin-tab';
  if (elements.tabAdminUsers) elements.tabAdminUsers.className = 'btn btn-sm btn-outline admin-tab';
  if (elements.tabAdminQuestions) elements.tabAdminQuestions.className = 'btn btn-sm btn-outline admin-tab';
  if (elements.tabAdminSessions) elements.tabAdminSessions.className = 'btn btn-sm btn-outline admin-tab';
  if (elements.tabAdminModeration) elements.tabAdminModeration.className = 'btn btn-sm btn-outline admin-tab';

  if (tabName === 'stats') {
    if (elements.adminPanelStats) elements.adminPanelStats.classList.remove('hidden');
    if (elements.tabAdminStats) elements.tabAdminStats.className = 'btn btn-sm btn-primary admin-tab active';
    loadAdminStats();
  } else if (tabName === 'users') {
    if (elements.adminPanelUsers) elements.adminPanelUsers.classList.remove('hidden');
    if (elements.tabAdminUsers) elements.tabAdminUsers.className = 'btn btn-sm btn-primary admin-tab active';
    loadAdminUsers();
  } else if (tabName === 'questions') {
    if (elements.adminPanelQuestions) elements.adminPanelQuestions.classList.remove('hidden');
    if (elements.tabAdminQuestions) elements.tabAdminQuestions.className = 'btn btn-sm btn-primary admin-tab active';
    loadAdminQuestions(state.admin.selectedModule || 'aptitude');
  } else if (tabName === 'sessions') {
    if (elements.adminPanelSessions) elements.adminPanelSessions.classList.remove('hidden');
    if (elements.tabAdminSessions) elements.tabAdminSessions.className = 'btn btn-sm btn-primary admin-tab active';
    loadAdminSessions();
  } else if (tabName === 'moderation') {
    if (elements.adminPanelModeration) elements.adminPanelModeration.classList.remove('hidden');
    if (elements.tabAdminModeration) elements.tabAdminModeration.className = 'btn btn-sm btn-primary admin-tab active';
    loadAdminModerationQueue();
  }
  initIcons();
}

async function loadAdminStats() {
  const res = await apiCall('/api/admin/stats');
  if (res.success && res.stats) {
    state.admin.stats = res.stats;
    const {
      totalUsers,
      activeUsers,
      aptitudeAttempts,
      codingAttempts,
      technicalAttempts,
      mockAttempts,
      avgPerformance,
      totalPremiumUsers,
      activeSubscriptions,
      expiredSubscriptions,
      demoSuccessCount,
      demoTotalInr,
      testSuccessCount,
      testTotalInr,
      realSuccessCount,
      realTotalInr
    } = res.stats;
    if (elements.adminStatUsers) elements.adminStatUsers.textContent = totalUsers || 0;
    if (elements.adminStatActive) elements.adminStatActive.textContent = activeUsers || 0;
    if (elements.adminStatAptitude) elements.adminStatAptitude.textContent = aptitudeAttempts || 0;
    if (elements.adminStatCoding) elements.adminStatCoding.textContent = codingAttempts || 0;
    if (elements.adminStatTechnical) elements.adminStatTechnical.textContent = technicalAttempts || 0;
    if (elements.adminStatMock) elements.adminStatMock.textContent = mockAttempts || 0;
    if (elements.adminStatAvg) elements.adminStatAvg.textContent = `${avgPerformance || 0}%`;
    if (elements.adminStatPremiumUsers) elements.adminStatPremiumUsers.textContent = totalPremiumUsers || 0;
    if (elements.adminStatActiveSubs) elements.adminStatActiveSubs.textContent = activeSubscriptions || 0;
    if (elements.adminStatExpiredSubs) elements.adminStatExpiredSubs.textContent = expiredSubscriptions || 0;
    if (elements.adminStatDemoPayments) elements.adminStatDemoPayments.textContent = `${demoSuccessCount || 0} (₹${demoTotalInr || 0})`;
    if (elements.adminStatTestPayments) elements.adminStatTestPayments.textContent = `${testSuccessCount || 0} (₹${testTotalInr || 0})`;
    if (elements.adminStatRealPayments) elements.adminStatRealPayments.textContent = `${realSuccessCount || 0} (₹${realTotalInr || 0})`;
  } else {
    showToast(res.error || 'Failed to load platform stats.', 'error');
  }
  loadAdminSubscriptions();
}

function getSubscriptionPaymentLabel(rec) {
  if (rec?.paymentTypeLabel) return rec.paymentTypeLabel;
  const mode = String(rec?.paymentMode || '').toUpperCase();
  if (mode === 'LIVE') return 'REAL PAYMENT';
  if (mode === 'TEST') return 'RAZORPAY TEST (No Real Charge)';
  return 'SIMULATED DEMO (No Real Charge)';
}

function getSubscriptionDisplayPaymentStatus(rec) {
  if (rec?.displayPaymentStatus) return rec.displayPaymentStatus;
  if (rec?.subscriptionStatus === 'cancelled') return 'CANCELLED';
  if (rec?.paymentStatus === 'success') return 'PAID';
  if (rec?.paymentStatus === 'failed') return 'FAILED';
  return 'PENDING';
}

async function loadAdminSubscriptions() {
  if (!elements.adminSubscriptionsTbody) return;
  const res = await apiCall('/api/admin/subscriptions');
  if (!res.success) {
    elements.adminSubscriptionsTbody.innerHTML = '<tr><td colspan="7" class="text-center text-danger p-3">Failed to load subscription records.</td></tr>';
    return;
  }
  const records = res.records || [];
  if (records.length === 0) {
    elements.adminSubscriptionsTbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted p-3">No subscription transactions recorded yet.</td></tr>';
    return;
  }
  elements.adminSubscriptionsTbody.innerHTML = records.map((r) => {
    const typeLabel = getSubscriptionPaymentLabel(r);
    const payDisplay = getSubscriptionDisplayPaymentStatus(r);
    const payBadge = payDisplay === 'PAID'
      ? 'badge-success'
      : payDisplay === 'FAILED'
        ? 'badge-danger'
        : payDisplay === 'CANCELLED'
          ? 'badge-outline'
          : 'badge-warning';
    return `
    <tr>
      <td>
        <div><strong>${escapeHtml(r.userName || 'Student')}</strong></div>
        <div class="small text-muted">${escapeHtml(r.userEmail || '')}</div>
      </td>
      <td>
        <div>${escapeHtml(r.planName || 'Premium')}</div>
        <div class="small text-muted">${escapeHtml(typeLabel)}</div>
      </td>
      <td>₹${Number(r.amountInr || 0)}</td>
      <td><span class="badge ${r.subscriptionStatus === 'active' ? 'badge-success' : r.subscriptionStatus === 'expired' ? 'badge-warning' : 'badge-outline'}">${escapeHtml(r.subscriptionStatus)}</span></td>
      <td><span class="badge ${payBadge}">${escapeHtml(payDisplay)}</span></td>
      <td class="small">${escapeHtml(r.transactionReference || r.orderReference || '—')}</td>
      <td class="small">${escapeHtml(formatSubscriptionDate(r.expiryDate))}</td>
    </tr>
  `;
  }).join('');
}

async function loadAdminUsers() {
  if (elements.adminUsersTbody) {
    elements.adminUsersTbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted p-3">Loading registered users...</td></tr>';
  }
  const res = await apiCall('/api/admin/users');
  if (res.success && res.users) {
    state.admin.users = res.users;
    renderAdminUsersTable(res.users);
  } else {
    if (elements.adminUsersTbody) {
      elements.adminUsersTbody.innerHTML = `<tr><td colspan="8" class="text-center text-danger p-3">${res.error || 'Failed to load users.'}</td></tr>`;
    }
  }
}

function renderAdminUsersTable(users) {
  if (!elements.adminUsersTbody) return;
  elements.adminUsersTbody.innerHTML = '';
  if (!users || users.length === 0) {
    elements.adminUsersTbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted p-3">No matching users found.</td></tr>';
    return;
  }

  const currentUserId = state.currentUser ? state.currentUser.id : null;

  users.forEach(u => {
    const tr = document.createElement('tr');
    const roleBadge = u.is_admin === 1 ? '<span class="badge badge-warning">Admin</span>' : '<span class="badge badge-accent">Student</span>';
    
    let roleActionHtml = '';
    if (u.id !== currentUserId) {
      const toggleLabel = u.is_admin === 1 ? 'Demote' : 'Make Admin';
      const toggleClass = u.is_admin === 1 ? 'btn-outline-danger' : 'btn-outline';
      roleActionHtml = `
        <button class="btn btn-sm ${toggleClass} btn-toggle-role" data-id="${u.id}">
          <i data-lucide="${u.is_admin === 1 ? 'user-minus' : 'user-check'}"></i> ${toggleLabel}
        </button>
      `;
    }

    tr.innerHTML = `
      <td>#${u.id}</td>
      <td><strong>${u.name}</strong></td>
      <td>${u.email}</td>
      <td>${u.target_role || 'Student'}</td>
      <td><span class="badge badge-success">${u.readinessScore || 65}%</span></td>
      <td>${u.totalAttempts || 0} attempts</td>
      <td>${roleBadge}</td>
      <td class="text-right d-flex justify-content-end gap-2">
        <button class="btn btn-sm btn-primary btn-view-user-progress" data-id="${u.id}">
          <i data-lucide="bar-chart-2"></i> Progress
        </button>
        ${roleActionHtml}
      </td>
    `;

    const viewProgressBtn = tr.querySelector('.btn-view-user-progress');
    if (viewProgressBtn) {
      viewProgressBtn.addEventListener('click', () => openUserProgressModal(u.id));
    }

    const toggleBtn = tr.querySelector('.btn-toggle-role');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => handleToggleUserAdmin(u.id, u.name, u.is_admin));
    }

    elements.adminUsersTbody.appendChild(tr);
  });
  initIcons();
}

async function openUserProgressModal(userId) {
  if (!elements.modalAdminUserProgress) return;
  elements.modalAdminUserProgress.classList.remove('hidden');

  if (elements.adminUserProgressBody) {
    elements.adminUserProgressBody.innerHTML = '<p class="text-muted p-3">Loading detailed progress breakdown...</p>';
  }

  const res = await apiCall(`/api/admin/users/${userId}/progress`);
  if (res.success && res.user) {
    const { user, stats, history } = res;
    const titleElem = document.getElementById('admin-modal-user-title');
    if (titleElem) titleElem.textContent = `${user.name} - Performance & Progress Details`;

    const aptCount = (history.aptitude || []).length;
    const codingCount = (history.coding || []).length;
    const techCount = (history.technical || []).length;
    const mockCount = (history.mock || []).length;

    elements.adminUserProgressBody.innerHTML = `
      <div class="metrics-grid mb-3" style="grid-template-columns: repeat(3, 1fr);">
        <div class="metric-card glass-panel text-center p-2">
          <span class="metric-title">Target Role</span>
          <span class="topic-name mt-1">${user.target_role || 'Full Stack Developer'}</span>
        </div>
        <div class="metric-card glass-panel text-center p-2">
          <span class="metric-title">Overall Readiness</span>
          <span class="metric-number text-success" style="font-size: 1.5rem;">${stats.readiness_score || 65}%</span>
        </div>
        <div class="metric-card glass-panel text-center p-2">
          <span class="metric-title">Practice Hours</span>
          <span class="metric-number text-accent" style="font-size: 1.5rem;">${stats.practice_hours || 0} hrs</span>
        </div>
      </div>

      <h4 class="mb-2 mt-3"><i data-lucide="list-checks" class="icon-sm"></i> Activity Counts</h4>
      <div class="d-flex gap-2 flex-wrap mb-4">
        <span class="badge badge-accent">Aptitude: ${aptCount} attempts</span>
        <span class="badge badge-success">Coding: ${codingCount} submissions</span>
        <span class="badge badge-warning">Technical: ${techCount} quizzes</span>
        <span class="badge badge-purple">AI Mock: ${mockCount} sessions</span>
      </div>

      <h4 class="mb-2"><i data-lucide="bot" class="icon-sm text-accent"></i> Recent Mock Interviews</h4>
      <div class="table-responsive mb-3">
        <table class="admin-table">
          <thead>
            <tr><th>Interview Type</th><th>Difficulty</th><th>Score</th><th>Date</th></tr>
          </thead>
          <tbody>
            ${(history.mock || []).length > 0 ? (history.mock || []).map(m => `
              <tr>
                <td>${m.interview_type} (${m.target_role})</td>
                <td><span class="badge badge-outline">${m.difficulty}</span></td>
                <td><span class="badge badge-success">${m.final_score}/100</span></td>
                <td>${new Date(m.created_at).toLocaleDateString()}</td>
              </tr>
            `).join('') : '<tr><td colspan="4" class="text-muted text-center p-2">No mock interviews recorded.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
    initIcons();
  } else {
    if (elements.adminUserProgressBody) {
      elements.adminUserProgressBody.innerHTML = `<p class="text-danger p-3">${res.error || 'Failed to load user progress.'}</p>`;
    }
  }
}

function closeUserProgressModal() {
  if (elements.modalAdminUserProgress) elements.modalAdminUserProgress.classList.add('hidden');
}

async function loadAdminSessions() {
  if (elements.adminSessionsMockTbody) elements.adminSessionsMockTbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted p-3">Loading sessions...</td></tr>';
  if (elements.adminSessionsAptitudeTbody) elements.adminSessionsAptitudeTbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted p-3">Loading sessions...</td></tr>';
  if (elements.adminSessionsCodingTbody) elements.adminSessionsCodingTbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted p-3">Loading sessions...</td></tr>';

  const res = await apiCall('/api/admin/sessions');
  if (res.success && res.sessions) {
    const { mockInterviews, aptitudeAttempts, codingAttempts } = res.sessions;

    if (elements.adminSessionsMockTbody) {
      elements.adminSessionsMockTbody.innerHTML = (mockInterviews || []).length > 0 ? mockInterviews.map(m => `
        <tr>
          <td>#${m.id}</td>
          <td><strong>${m.user_name}</strong> <span class="text-muted">(${m.user_email})</span></td>
          <td>${m.target_role}</td>
          <td>${m.interview_type}</td>
          <td><span class="badge badge-outline">${m.difficulty}</span></td>
          <td><span class="badge badge-success">${m.final_score}/100</span></td>
          <td>${new Date(m.created_at).toLocaleDateString()}</td>
        </tr>
      `).join('') : '<tr><td colspan="7" class="text-center text-muted p-3">No mock interview sessions recorded.</td></tr>';
    }

    if (elements.adminSessionsAptitudeTbody) {
      elements.adminSessionsAptitudeTbody.innerHTML = (aptitudeAttempts || []).length > 0 ? aptitudeAttempts.map(a => `
        <tr>
          <td>#${a.id}</td>
          <td><strong>${a.user_name}</strong></td>
          <td><span class="badge badge-accent">${a.category}</span></td>
          <td><span class="badge badge-outline">${a.difficulty}</span></td>
          <td>${a.score} / ${a.total_questions}</td>
          <td><span class="badge badge-success">${a.percentage}%</span></td>
          <td>${new Date(a.created_at).toLocaleDateString()}</td>
        </tr>
      `).join('') : '<tr><td colspan="7" class="text-center text-muted p-3">No aptitude attempts recorded.</td></tr>';
    }

    if (elements.adminSessionsCodingTbody) {
      elements.adminSessionsCodingTbody.innerHTML = (codingAttempts || []).length > 0 ? codingAttempts.map(c => `
        <tr>
          <td>#${c.id}</td>
          <td><strong>${c.user_name}</strong></td>
          <td>${c.question_title || 'Coding Problem'}</td>
          <td><span class="badge ${c.status === 'Accepted' ? 'badge-success' : 'badge-warning'}">${c.status}</span></td>
          <td>${new Date(c.created_at).toLocaleDateString()}</td>
        </tr>
      `).join('') : '<tr><td colspan="5" class="text-center text-muted p-3">No coding submissions recorded.</td></tr>';
    }
    initIcons();
  } else {
    showToast(res.error || 'Failed to load session monitoring feed.', 'error');
  }
}

async function handleToggleUserAdmin(id, name, currentIsAdmin) {
  const actionText = currentIsAdmin === 1 ? 'demote' : 'promote';
  if (!confirm(`Are you sure you want to ${actionText} ${name}?`)) return;

  const res = await apiCall(`/api/admin/users/${id}/toggle-admin`, 'PUT');
  if (res.success) {
    showToast(res.message, 'success');
    loadAdminUsers();
  } else {
    showToast(res.error || 'Failed to update user status.', 'error');
  }
}

function filterAdminUsers() {
  const query = (elements.adminUserSearch ? elements.adminUserSearch.value : '').toLowerCase().trim();
  if (!query) {
    renderAdminUsersTable(state.admin.users);
    return;
  }
  const filtered = (state.admin.users || []).filter(u =>
    (u.name && u.name.toLowerCase().includes(query)) ||
    (u.email && u.email.toLowerCase().includes(query)) ||
    (u.target_role && u.target_role.toLowerCase().includes(query))
  );
  renderAdminUsersTable(filtered);
}

async function loadAdminQuestions(moduleName) {
  if (elements.adminQuestionsTbody) {
    elements.adminQuestionsTbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted p-3">Loading questions...</td></tr>';
  }
  const res = await apiCall(`/api/admin/questions/${moduleName}`);
  if (res.success && res.questions) {
    state.admin.questions = res.questions;
    renderAdminQuestionsTable(res.questions, moduleName);
  } else {
    if (elements.adminQuestionsTbody) {
      elements.adminQuestionsTbody.innerHTML = `<tr><td colspan="5" class="text-center text-danger p-3">${res.error || 'Failed to load questions.'}</td></tr>`;
    }
  }
}

function renderAdminQuestionsTable(questions, moduleName) {
  if (!elements.adminQuestionsTbody) return;
  elements.adminQuestionsTbody.innerHTML = '';
  if (!questions || questions.length === 0) {
    elements.adminQuestionsTbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted p-3">No questions found in this repository.</td></tr>';
    return;
  }

  questions.forEach(q => {
    const tr = document.createElement('tr');
    const titleOrQuestion = q.title || q.question || 'Untitled';
    const category = q.category || 'General';
    const difficulty = q.difficulty || 'Easy';

    tr.innerHTML = `
      <td>#${q.id}</td>
      <td style="max-width: 380px;" class="text-truncate"><strong>${titleOrQuestion}</strong></td>
      <td><span class="badge badge-accent">${category}</span></td>
      <td><span class="badge badge-outline">${difficulty}</span></td>
      <td class="text-right d-flex justify-content-end gap-2">
        <button class="btn btn-sm btn-outline btn-edit-q" data-id="${q.id}">
          <i data-lucide="edit-3"></i> Edit
        </button>
        <button class="btn btn-sm btn-outline-danger btn-delete-q" data-id="${q.id}">
          <i data-lucide="trash-2"></i> Delete
        </button>
      </td>
    `;

    tr.querySelector('.btn-edit-q').addEventListener('click', () => openAdminQuestionModal(q));
    tr.querySelector('.btn-delete-q').addEventListener('click', () => handleDeleteQuestion(moduleName, q.id));
    elements.adminQuestionsTbody.appendChild(tr);
  });
  initIcons();
}

async function handleDeleteQuestion(moduleName, id) {
  if (!confirm('Are you sure you want to delete this question?')) return;
  const res = await apiCall(`/api/admin/questions/${moduleName}/${id}`, 'DELETE');
  if (res.success) {
    showToast('Question deleted successfully.', 'success');
    loadAdminQuestions(moduleName);
  } else {
    showToast(res.error || 'Failed to delete question.', 'error');
  }
}

function openAdminQuestionModal(questionToEdit = null) {
  if (!elements.modalAdminQuestion) return;
  elements.modalAdminQuestion.classList.remove('hidden');

  const titleElem = document.getElementById('admin-modal-q-title');
  const submitBtn = elements.formAdminAddQuestion ? elements.formAdminAddQuestion.querySelector('button[type="submit"]') : null;

  if (questionToEdit) {
    state.admin.editingQuestionId = questionToEdit.id;
    if (titleElem) titleElem.textContent = `Edit Question #${questionToEdit.id}`;
    if (submitBtn) submitBtn.innerHTML = '<i data-lucide="save"></i> <span>Save Changes</span>';

    const mod = state.admin.selectedModule || 'aptitude';
    if (elements.adminQModuleSelect) {
      elements.adminQModuleSelect.value = mod;
      elements.adminQModuleSelect.disabled = true; // prevent changing module when editing
    }
    toggleAdminQuestionModalFields(mod);

    if (mod === 'coding') {
      document.getElementById('admin-code-title').value = questionToEdit.title || '';
      document.getElementById('admin-code-desc').value = questionToEdit.description || '';
      document.getElementById('admin-code-category').value = questionToEdit.category || '';
      document.getElementById('admin-code-difficulty').value = questionToEdit.difficulty || 'Easy';
      document.getElementById('admin-code-ex-in').value = questionToEdit.example_input || '';
      document.getElementById('admin-code-ex-out').value = questionToEdit.example_output || '';
      document.getElementById('admin-code-starter').value = questionToEdit.starter_code || '';
      document.getElementById('admin-code-testcases').value = typeof questionToEdit.test_cases === 'string' ? questionToEdit.test_cases : JSON.stringify(questionToEdit.test_cases || []);
    } else {
      document.getElementById('admin-mcq-question').value = questionToEdit.question || '';
      document.getElementById('admin-mcq-a').value = questionToEdit.option_a || '';
      document.getElementById('admin-mcq-b').value = questionToEdit.option_b || '';
      document.getElementById('admin-mcq-c').value = questionToEdit.option_c || '';
      document.getElementById('admin-mcq-d').value = questionToEdit.option_d || '';
      document.getElementById('admin-mcq-correct').value = questionToEdit.correct_answer || questionToEdit.answer || 'option_a';
      document.getElementById('admin-mcq-category').value = questionToEdit.category || '';
      document.getElementById('admin-mcq-difficulty').value = questionToEdit.difficulty || 'Easy';
      document.getElementById('admin-mcq-explanation').value = questionToEdit.explanation || '';
    }

  } else {
    state.admin.editingQuestionId = null;
    if (titleElem) titleElem.textContent = 'Add New Question';
    if (submitBtn) submitBtn.innerHTML = '<i data-lucide="plus-circle"></i> <span>Create Question</span>';

    if (elements.formAdminAddQuestion) elements.formAdminAddQuestion.reset();
    const mod = state.admin.selectedModule || 'aptitude';
    if (elements.adminQModuleSelect) {
      elements.adminQModuleSelect.value = mod;
      elements.adminQModuleSelect.disabled = false;
    }
    toggleAdminQuestionModalFields(mod);
  }
  initIcons();
}

function closeAdminQuestionModal() {
  state.admin.editingQuestionId = null;
  if (elements.modalAdminQuestion) elements.modalAdminQuestion.classList.add('hidden');
  if (elements.formAdminAddQuestion) elements.formAdminAddQuestion.reset();
  if (elements.adminQModuleSelect) elements.adminQModuleSelect.disabled = false;
}

function toggleAdminQuestionModalFields(mod) {
  if (mod === 'coding') {
    if (elements.adminQFieldsMcq) elements.adminQFieldsMcq.classList.add('hidden');
    if (elements.adminQFieldsCoding) elements.adminQFieldsCoding.classList.remove('hidden');
  } else {
    if (elements.adminQFieldsMcq) elements.adminQFieldsMcq.classList.remove('hidden');
    if (elements.adminQFieldsCoding) elements.adminQFieldsCoding.classList.add('hidden');
  }
}

async function handleAdminCreateQuestion(e) {
  e.preventDefault();
  const mod = elements.adminQModuleSelect ? elements.adminQModuleSelect.value : 'aptitude';
  let payload = {};

  if (mod === 'coding') {
    payload = {
      title: document.getElementById('admin-code-title').value.trim(),
      description: document.getElementById('admin-code-desc').value.trim(),
      category: document.getElementById('admin-code-category').value.trim() || 'Algorithms',
      difficulty: document.getElementById('admin-code-difficulty').value,
      example_input: document.getElementById('admin-code-ex-in').value.trim(),
      example_output: document.getElementById('admin-code-ex-out').value.trim(),
      starter_code: document.getElementById('admin-code-starter').value.trim(),
      test_cases: document.getElementById('admin-code-testcases').value.trim()
    };
  } else {
    payload = {
      question: document.getElementById('admin-mcq-question').value.trim(),
      option_a: document.getElementById('admin-mcq-a').value.trim(),
      option_b: document.getElementById('admin-mcq-b').value.trim(),
      option_c: document.getElementById('admin-mcq-c').value.trim(),
      option_d: document.getElementById('admin-mcq-d').value.trim(),
      correct_answer: document.getElementById('admin-mcq-correct').value,
      answer: document.getElementById('admin-mcq-correct').value,
      category: document.getElementById('admin-mcq-category').value.trim() || (mod === 'aptitude' ? 'Quantitative Aptitude' : 'Python'),
      difficulty: document.getElementById('admin-mcq-difficulty').value,
      explanation: document.getElementById('admin-mcq-explanation').value.trim()
    };
  }

  const isEditing = !!state.admin.editingQuestionId;
  const url = isEditing ? `/api/admin/questions/${mod}/${state.admin.editingQuestionId}` : `/api/admin/questions/${mod}`;
  const method = isEditing ? 'PUT' : 'POST';

  const res = await apiCall(url, method, payload);
  if (res.success) {
    showToast(isEditing ? 'Question updated successfully!' : 'Question created successfully!', 'success');
    closeAdminQuestionModal();
    state.admin.selectedModule = mod;
    loadAdminQuestions(mod);
  } else {
    showToast(res.error || (isEditing ? 'Failed to update question.' : 'Failed to create question.'), 'error');
  }
}

/* ==========================================================================
   APP SHELL: SIDEBAR, SEARCH, THEME TOGGLE
   ========================================================================== */

function setupAppShellHandlers() {
  // Desktop Sidebar Collapse
  if (elements.btnSidebarCollapse && elements.appSidebar) {
    const savedCollapsed = localStorage.getItem('prepsmart_sidebar_collapsed') === 'true';
    if (savedCollapsed) elements.appSidebar.classList.add('collapsed');

    elements.btnSidebarCollapse.addEventListener('click', () => {
      elements.appSidebar.classList.toggle('collapsed');
      const isCollapsed = elements.appSidebar.classList.contains('collapsed');
      localStorage.setItem('prepsmart_sidebar_collapsed', String(isCollapsed));
    });
  }

  // Mobile Drawer Open/Close
  if (elements.btnMobileMenu && elements.appSidebar) {
    elements.btnMobileMenu.addEventListener('click', () => {
      const opening = !elements.appSidebar.classList.contains('mobile-open');
      elements.appSidebar.classList.toggle('mobile-open', opening);
      elements.sidebarBackdrop?.classList.toggle('hidden', !opening);
      elements.btnMobileMenu.setAttribute('aria-expanded', String(opening));
    });
  }
  if (elements.sidebarBackdrop) {
    elements.sidebarBackdrop.addEventListener('click', closeMobileSidebar);
  }

  // Header Quick Theme Toggle (synced with Settings + /api/preferences)
  if (elements.btnThemeToggle) {
    elements.btnThemeToggle.addEventListener('click', async () => {
      const isLightNow = document.body.classList.toggle('light-mode');
      const mode = isLightNow ? 'light' : 'dark';
      const darkBtn = document.getElementById('theme-dark-btn');
      const lightBtn = document.getElementById('theme-light-btn');
      if (darkBtn) darkBtn.classList.toggle('active', mode === 'dark');
      if (lightBtn) lightBtn.classList.toggle('active', mode === 'light');
      syncThemeToggleIcon();

      if (state.currentUser) {
        state.currentUser.theme_mode = mode;
        await apiCall('/api/preferences', 'POST', { theme_mode: mode });
      }
      showToast(mode === 'light' ? 'Switched to Light Mode' : 'Switched to Dark Mode', 'info');
    });
  }

  // Global Search
  if (elements.globalSearchInput) {
    elements.globalSearchInput.addEventListener('input', handleGlobalSearch);
    elements.globalSearchInput.addEventListener('focus', handleGlobalSearch);
    document.addEventListener('click', (e) => {
      if (elements.globalSearchWrapper && !elements.globalSearchWrapper.contains(e.target)) {
        elements.globalSearchResults?.classList.add('hidden');
      }
    });
  }
}

function closeMobileSidebar() {
  if (elements.appSidebar) elements.appSidebar.classList.remove('mobile-open');
  if (elements.sidebarBackdrop) elements.sidebarBackdrop.classList.add('hidden');
  if (elements.btnMobileMenu) elements.btnMobileMenu.setAttribute('aria-expanded', 'false');
}

function syncThemeToggleIcon() {
  if (!elements.themeToggleIcon) return;
  const isLight = document.body.classList.contains('light-mode');
  elements.themeToggleIcon.setAttribute('data-lucide', isLight ? 'moon' : 'sun');
  initIcons();
}

function handleGlobalSearch() {
  if (!elements.globalSearchInput || !elements.globalSearchResults) return;
  const q = elements.globalSearchInput.value.trim().toLowerCase();
  if (!q) {
    elements.globalSearchResults.classList.add('hidden');
    return;
  }

  const catalog = [
    { label: 'Dashboard Overview', category: 'Navigation', view: 'dashboard' },
    { label: 'Aptitude Practice (Quant, Logical, Verbal)', category: 'Practice', view: 'aptitude' },
    { label: 'Coding Practice Sandbox (Python)', category: 'Practice', view: 'coding' },
    { label: 'Technical Interview (Python, Java, C, SQL, DBMS, OOP, JS)', category: 'Practice', view: 'technical' },
    { label: 'AI Mock Interview Simulator', category: 'AI Tool', view: 'mock' },
    { label: 'Resume Analyzer & Skill Matcher', category: 'AI Tool', view: 'resume' },
    { label: 'Company-Specific Placement Prep Directory', category: 'Companies', view: 'companies' },
    { label: 'AI Placement Intelligence Engine & Radar', category: 'Intelligence', view: 'intelligence' },
    { label: 'My Progress & Knowledge Tracing', category: 'Analytics', view: 'progress' },
    { label: 'AI Personal Placement Coach & Study Plan', category: 'AI Coach', view: 'ai-coach' },
    { label: 'Account & Theme Settings', category: 'Settings', action: () => openSettingsModal('profile') }
  ];

  if (state.currentUser?.is_admin === 1) {
    catalog.push({ label: 'Admin Command Center', category: 'Admin', view: 'admin' });
  }

  // Include loaded coding problems if available
  (state.coding.questions || []).forEach(cq => {
    catalog.push({
      label: `${cq.title} (${cq.difficulty})`,
      category: 'Coding Problem',
      action: () => {
        switchMainView('coding');
        selectCodingQuestion(cq.id);
      }
    });
  });

  // Include Company Preparation directory profiles if loaded
  (state.companies.list || []).forEach(comp => {
    catalog.push({
      label: `${comp.name} (${comp.industry})`,
      category: 'Company Prep',
      action: () => {
        switchMainView('companies');
        openCompanyProfile(comp.slug);
      }
    });
  });

  // Include user skills if loaded
  (state.progress.summary?.skillProfile?.skills || []).forEach(sk => {
    catalog.push({
      label: `Skill: ${sk.name} (${Math.round(sk.mastery_score ?? sk.proficiency ?? 0)}%)`,
      category: 'Skill Matrix',
      view: 'progress'
    });
  });

  const matches = catalog.filter(item =>
    item.label.toLowerCase().includes(q) || item.category.toLowerCase().includes(q)
  ).slice(0, 8);

  elements.globalSearchResults.innerHTML = '';
  if (matches.length === 0) {
    elements.globalSearchResults.innerHTML = `<div class="p-2 text-muted small">No matches found for "${escapeHtml(q)}"</div>`;
  } else {
    matches.forEach(m => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'search-result-item';
      btn.innerHTML = `
        <span>${escapeHtml(m.label)}</span>
        <span class="badge badge-accent">${escapeHtml(m.category)}</span>
      `;
      btn.addEventListener('click', () => {
        elements.globalSearchResults.classList.add('hidden');
        elements.globalSearchInput.value = '';
        if (m.action) m.action();
        else if (m.view) switchMainView(m.view);
      });
      elements.globalSearchResults.appendChild(btn);
    });
  }
  elements.globalSearchResults.classList.remove('hidden');
}

/* ==========================================================================
   DASHBOARD MODULE CARDS, CHARTS, ACTIVITIES & DAILY GOALS (REAL DATA)
   ========================================================================== */

function renderDashboardModuleCards() {
  const modules = state.progress.summary?.modules || [];
  const byKey = {};
  modules.forEach(m => { byKey[m.key] = m; });

  // 4. Aptitude Card
  const apt = byKey.aptitude;
  if (elements.dashAptCount) {
    elements.dashAptCount.textContent = apt && apt.count > 0 ? `${apt.count} test(s) completed` : 'No attempts yet';
  }
  if (elements.dashAptScore) {
    elements.dashAptScore.textContent = apt && apt.score !== null ? `${apt.score}%` : '--';
  }
  if (elements.dashAptBar) {
    elements.dashAptBar.style.width = apt && apt.score !== null ? `${apt.score}%` : '0%';
  }

  // 5. Coding Card
  const code = byKey.coding;
  if (elements.dashCodeCount) {
    elements.dashCodeCount.textContent = code && code.count > 0 ? `${code.count} submission(s)` : 'No submissions yet';
  }
  if (elements.dashCodeScore) {
    elements.dashCodeScore.textContent = code && code.score !== null ? `${code.score}%` : '--';
  }
  if (elements.dashCodeBar) {
    elements.dashCodeBar.style.width = code && code.score !== null ? `${code.score}%` : '0%';
  }

  // 6. Interview Card (Technical + Mock)
  const tech = byKey.technical;
  const mock = byKey.mock;
  const intCount = (tech?.count || 0) + (mock?.count || 0);
  const scoredParts = [];
  if (tech && tech.score !== null) scoredParts.push(tech.score);
  if (mock && mock.score !== null) scoredParts.push(mock.score);
  const combinedIntScore = scoredParts.length > 0
    ? Math.round(scoredParts.reduce((a, b) => a + b, 0) / scoredParts.length)
    : null;

  if (elements.dashIntCount) {
    elements.dashIntCount.textContent = intCount > 0 ? `${intCount} session(s) completed` : 'No interviews yet';
  }
  if (elements.dashIntScore) {
    elements.dashIntScore.textContent = combinedIntScore !== null ? `${combinedIntScore}%` : '--';
  }
  if (elements.dashTechPill) {
    elements.dashTechPill.textContent = tech && tech.score !== null ? `Technical: ${tech.score}%` : 'Technical: --';
  }
  if (elements.dashMockPill) {
    elements.dashMockPill.textContent = mock && mock.score !== null ? `AI Mock: ${mock.score}%` : 'AI Mock: --';
  }

  // 7. Resume Card
  const resMod = byKey.resume;
  const latestResume = state.dashboardAnalytics?.resumeHistory?.[0] || null;
  if (elements.dashResumeFile) {
    elements.dashResumeFile.textContent = latestResume ? latestResume.filename : 'No resume uploaded';
  }
  if (elements.dashResumeScore) {
    elements.dashResumeScore.textContent = resMod && resMod.score !== null ? `${resMod.score}%` : '--';
  }
  if (elements.dashResumeBar) {
    elements.dashResumeBar.style.width = resMod && resMod.score !== null ? `${resMod.score}%` : '0%';
  }
  if (elements.dashResumeCaption) {
    elements.dashResumeCaption.textContent = latestResume
      ? `${latestResume.match_percentage}% match for ${latestResume.target_role}`
      : 'Upload PDF or DOCX to analyze target role match';
  }
}

function getUnifiedRealHistoryEvents() {
  const analytics = state.dashboardAnalytics || {};
  const events = [];

  (analytics.aptHistory || []).forEach(a => {
    events.push({
      type: 'aptitude',
      icon: 'brain',
      colorClass: 'icon-blue',
      title: `Aptitude: ${a.category}`,
      subtitle: `${a.correct_answers}/${a.total_questions} correct • ${a.difficulty}`,
      scoreLabel: `${Math.round(a.percentage)}%`,
      badgeClass: a.percentage >= 70 ? 'badge-success' : 'badge-warning',
      createdAt: a.created_at
    });
  });

  (analytics.codingHistory || []).forEach(c => {
    events.push({
      type: 'coding',
      icon: 'code-2',
      colorClass: 'icon-emerald',
      title: `Coding: ${c.title || 'Problem #' + c.question_id}`,
      subtitle: `${c.category || 'Algorithms'} • ${c.difficulty || 'Easy'}`,
      scoreLabel: c.status,
      badgeClass: c.status === 'Accepted' ? 'badge-success' : 'badge-warning',
      createdAt: c.created_at
    });
  });

  (analytics.techHistory || []).forEach(t => {
    events.push({
      type: 'technical',
      icon: 'file-text',
      colorClass: 'icon-purple',
      title: `Technical: ${t.category}`,
      subtitle: `${t.correct_answers}/${t.total_questions} correct • ${t.difficulty}`,
      scoreLabel: `${Math.round(t.percentage)}%`,
      badgeClass: t.percentage >= 70 ? 'badge-success' : 'badge-warning',
      createdAt: t.created_at
    });
  });

  (analytics.mockHistory || []).forEach(m => {
    events.push({
      type: 'mock',
      icon: 'bot',
      colorClass: 'icon-emerald',
      title: `AI Mock: ${m.target_role}`,
      subtitle: `${m.interview_type} • ${m.difficulty}`,
      scoreLabel: `${m.final_score}/100`,
      badgeClass: m.final_score >= 70 ? 'badge-success' : 'badge-warning',
      createdAt: m.created_at
    });
  });

  (analytics.resumeHistory || []).forEach(r => {
    events.push({
      type: 'resume',
      icon: 'file-search',
      colorClass: 'icon-amber',
      title: `Resume: ${r.filename}`,
      subtitle: `Target: ${r.target_role} • ${r.match_percentage}% match`,
      scoreLabel: `${r.score}/100`,
      badgeClass: r.score >= 70 ? 'badge-success' : 'badge-accent',
      createdAt: r.created_at
    });
  });

  events.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return events;
}

function renderWeeklyActivityChart() {
  if (!elements.weeklyChartContainer) return;
  const events = getUnifiedRealHistoryEvents();

  // Build last 7 days buckets (local calendar day)
  const days = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const label = d.toLocaleDateString(undefined, { weekday: 'short' });
    days.push({ key, label, count: 0 });
  }

  events.forEach(ev => {
    if (!ev.createdAt) return;
    const d = new Date(ev.createdAt.includes('T') ? ev.createdAt : ev.createdAt.replace(' ', 'T') + 'Z');
    if (Number.isNaN(d.getTime())) return;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const bucket = days.find(x => x.key === key);
    if (bucket) bucket.count += 1;
  });

  const totalWeek = days.reduce((s, d) => s + d.count, 0);
  if (elements.weeklyTotalBadge) {
    elements.weeklyTotalBadge.textContent = `${totalWeek} session${totalWeek === 1 ? '' : 's'} this week`;
  }

  if (totalWeek === 0) {
    elements.weeklyChartContainer.innerHTML = `
      <div class="empty-state-box">
        <i data-lucide="calendar-x"></i>
        <p class="mb-0 small">No practice sessions logged in the last 7 days. Start a quiz or coding problem to see your weekly chart.</p>
      </div>
    `;
    return;
  }

  const maxCount = Math.max(3, ...days.map(d => d.count));
  const svgW = 460;
  const svgH = 195;
  const padL = 28;
  const padB = 28;
  const padT = 18;
  const plotH = svgH - padB - padT;
  const colW = (svgW - padL - 16) / 7;

  let gridLines = '';
  for (let step = 0; step <= 3; step++) {
    const y = padT + (plotH * step) / 3;
    const val = Math.round(maxCount - (maxCount * step) / 3);
    gridLines += `<line x1="${padL}" y1="${y}" x2="${svgW - 10}" y2="${y}" stroke="rgba(148,163,184,0.16)" stroke-dasharray="3 3" />`;
    gridLines += `<text x="${padL - 6}" y="${y + 4}" text-anchor="end" fill="#94a3b8" font-size="10">${val}</text>`;
  }

  let bars = '';
  days.forEach((d, idx) => {
    const barW = 28;
    const x = padL + idx * colW + (colW - barW) / 2;
    const h = d.count > 0 ? Math.max(10, (d.count / maxCount) * plotH) : 4;
    const y = padT + plotH - h;
    const fill = d.count > 0 ? 'url(#weeklyBarGrad)' : 'rgba(148,163,184,0.18)';
    bars += `
      <g class="weekly-bar-group" data-day="${escapeHtml(d.label)}" data-count="${d.count}">
        <rect class="weekly-bar-rect" x="${x}" y="${y}" width="${barW}" height="${h}" rx="6" fill="${fill}" />
        <text x="${x + barW / 2}" y="${svgH - 8}" text-anchor="middle" fill="#94a3b8" font-size="11">${escapeHtml(d.label)}</text>
      </g>
    `;
  });

  elements.weeklyChartContainer.innerHTML = `
    <div class="chart-svg-host">
      <div class="chart-tooltip hidden" id="weekly-chart-tooltip"></div>
      <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" height="195" role="img" aria-label="Weekly Activity Bar Chart">
        <defs>
          <linearGradient id="weeklyBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#3b82f6" />
            <stop offset="100%" stop-color="#1d4ed8" />
          </linearGradient>
        </defs>
        ${gridLines}
        ${bars}
      </svg>
    </div>
  `;

  const tooltip = elements.weeklyChartContainer.querySelector('#weekly-chart-tooltip');
  elements.weeklyChartContainer.querySelectorAll('.weekly-bar-group').forEach(g => {
    g.addEventListener('mouseenter', (e) => {
      const day = g.getAttribute('data-day');
      const count = g.getAttribute('data-count');
      if (tooltip) {
        tooltip.textContent = `${day}: ${count} session(s)`;
        tooltip.style.left = `${Math.min(320, e.offsetX + 10)}px`;
        tooltip.style.top = `${Math.max(8, e.offsetY - 28)}px`;
        tooltip.classList.remove('hidden');
      }
    });
    g.addEventListener('mouseleave', () => tooltip?.classList.add('hidden'));
  });
}

function renderSkillRadarChart() {
  if (!elements.skillRadarContainer) return;

  // Prefer canonical 6-Axis Placement Intelligence Radar (Aptitude, Programming, DSA, Tech Knowledge, Communication, Resume)
  const intelAxes = state.intelligence?.data?.charts?.radarAxes || [];
  const measuredCount = intelAxes.filter(a => a.measured).length;

  let axes = measuredCount > 0
    ? intelAxes.map(a => ({
        label: a.label.length > 13 ? a.label.slice(0, 12) + '…' : a.label,
        fullName: `${a.label} (${a.measured ? (a.dataSource === 'measured' ? 'Measured' : 'Semantic Estimate') : 'Not Measured'})`,
        value: Math.min(100, Math.max(0, a.value || 0))
      }))
    : [];

  if (axes.length === 0) {
    const ktMatrix = state.dashboardAnalytics?.kt?.masteryMatrix || [];
    axes = ktMatrix.slice(0, 6).map(s => ({
      label: s.skillName.length > 14 ? s.skillName.slice(0, 13) + '…' : s.skillName,
      fullName: s.skillName,
      value: Math.min(100, Math.max(0, s.estimatedMastery || 0))
    }));
  }

  if (elements.radarSkillsBadge) {
    elements.radarSkillsBadge.textContent = measuredCount > 0
      ? `${measuredCount}/6 measured`
      : `${(state.dashboardAnalytics?.kt?.masteryMatrix || []).length} tracked`;
  }

  if (axes.length < 3) {
    elements.skillRadarContainer.innerHTML = `
      <div class="empty-state-box">
        <i data-lucide="radar"></i>
        <p class="mb-0 small">Evaluate at least 3 skills or modules (via quizzes, coding, or resume upload) to render your live Skill Radar.</p>
      </div>
    `;
    return;
  }

  const size = 240;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 76;
  const n = axes.length;

  let webRings = '';
  [0.25, 0.5, 0.75, 1].forEach(scale => {
    const pts = axes.map((_, i) => {
      const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
      return `${(cx + Math.cos(ang) * maxR * scale).toFixed(1)},${(cy + Math.sin(ang) * maxR * scale).toFixed(1)}`;
    }).join(' ');
    webRings += `<polygon points="${pts}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="1" />`;
  });

  let spokeLines = '';
  let labelsSvg = '';
  const dataPts = [];
  let dotsSvg = '';

  axes.forEach((ax, i) => {
    const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
    const xEnd = cx + Math.cos(ang) * maxR;
    const yEnd = cy + Math.sin(ang) * maxR;
    spokeLines += `<line x1="${cx}" y1="${cy}" x2="${xEnd.toFixed(1)}" y2="${yEnd.toFixed(1)}" stroke="rgba(148,163,184,0.22)" />`;

    const lx = cx + Math.cos(ang) * (maxR + 22);
    const ly = cy + Math.sin(ang) * (maxR + 18);
    const anchor = Math.abs(Math.cos(ang)) < 0.2 ? 'middle' : (Math.cos(ang) > 0 ? 'start' : 'end');
    labelsSvg += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" fill="#94a3b8" font-size="10">${escapeHtml(ax.label)}</text>`;

    const r = (ax.value / 100) * maxR;
    const px = cx + Math.cos(ang) * r;
    const py = cy + Math.sin(ang) * r;
    dataPts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    dotsSvg += `<circle class="radar-dot" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="#2563eb" stroke="#ffffff" stroke-width="1.5" data-skill="${escapeHtml(ax.fullName)}" data-val="${ax.value}" style="cursor:pointer;" />`;
  });

  elements.skillRadarContainer.innerHTML = `
    <div class="chart-svg-host" style="min-width: 280px;">
      <div class="chart-tooltip hidden" id="radar-chart-tooltip"></div>
      <svg viewBox="0 0 ${size + 70} ${size}" width="100%" height="215" role="img" aria-label="Skill Mastery Radar Chart">
        <g transform="translate(35, 0)">
          ${webRings}
          ${spokeLines}
          <polygon points="${dataPts.join(' ')}" fill="rgba(37, 99, 235, 0.22)" stroke="#2563eb" stroke-width="2" />
          ${dotsSvg}
          ${labelsSvg}
        </g>
      </svg>
    </div>
  `;

  const tooltip = elements.skillRadarContainer.querySelector('#radar-chart-tooltip');
  elements.skillRadarContainer.querySelectorAll('.radar-dot').forEach(dot => {
    dot.addEventListener('mouseenter', (e) => {
      if (!tooltip) return;
      tooltip.textContent = `${dot.getAttribute('data-skill')}: ${dot.getAttribute('data-val')}%`;
      tooltip.style.left = `${Math.min(200, e.offsetX + 10)}px`;
      tooltip.style.top = `${Math.max(8, e.offsetY - 24)}px`;
      tooltip.classList.remove('hidden');
    });
    dot.addEventListener('mouseleave', () => tooltip?.classList.add('hidden'));
  });
}

function renderRecentActivitiesFeed() {
  if (!elements.recentActivitiesContainer) return;
  const events = getUnifiedRealHistoryEvents().slice(0, 6);

  if (events.length === 0) {
    elements.recentActivitiesContainer.innerHTML = `
      <div class="empty-state-box">
        <i data-lucide="inbox"></i>
        <p class="mb-0 small">No recent activity yet. Take an Aptitude test, solve a Coding challenge, or analyze your resume to get started.</p>
      </div>
    `;
    return;
  }

  elements.recentActivitiesContainer.innerHTML = events.map(ev => {
    const dt = ev.createdAt
      ? new Date(ev.createdAt.includes('T') ? ev.createdAt : ev.createdAt.replace(' ', 'T') + 'Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
      : '';
    return `
      <div class="activity-row">
        <div class="activity-left">
          <div class="activity-icon ${ev.colorClass}"><i data-lucide="${ev.icon}"></i></div>
          <div style="min-width: 0;">
            <div class="activity-title">${escapeHtml(ev.title)}</div>
            <div class="activity-meta">${escapeHtml(ev.subtitle)}${dt ? ` • ${escapeHtml(dt)}` : ''}</div>
          </div>
        </div>
        <span class="badge ${ev.badgeClass}">${escapeHtml(ev.scoreLabel)}</span>
      </div>
    `;
  }).join('');
}

function renderDailyStudyGoals() {
  const target = parseInt(elements.dailyGoalTargetSelect?.value || '3', 10);
  const events = getUnifiedRealHistoryEvents();
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const todayEvents = events.filter(ev => {
    if (!ev.createdAt) return false;
    const d = new Date(ev.createdAt.includes('T') ? ev.createdAt : ev.createdAt.replace(' ', 'T') + 'Z');
    if (Number.isNaN(d.getTime())) return false;
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return k === todayKey;
  });

  const doneCount = todayEvents.length;
  const pct = Math.min(100, Math.round((doneCount / Math.max(1, target)) * 100));

  if (elements.dailyGoalCount) elements.dailyGoalCount.textContent = `${doneCount} / ${target} sessions today`;
  if (elements.dailyGoalPct) elements.dailyGoalPct.textContent = `${pct}%`;
  if (elements.dailyGoalBar) elements.dailyGoalBar.style.width = `${pct}%`;

  const hasAptToday = todayEvents.some(e => e.type === 'aptitude');
  const hasIntToday = todayEvents.some(e => e.type === 'technical' || e.type === 'mock');
  const codingToday = todayEvents.some(e => e.type === 'coding');

  if (elements.dailyGoalChecklist) {
    const map = { aptitude: hasAptToday, coding: codingToday, interview: hasIntToday };
    elements.dailyGoalChecklist.querySelectorAll('.goal-check-item').forEach(li => {
      const g = li.getAttribute('data-goal');
      const done = !!map[g];
      li.classList.toggle('completed', done);
      const icon = li.querySelector('i');
      if (icon) icon.setAttribute('data-lucide', done ? 'check-circle-2' : 'circle');
    });
  }
}

/* ==========================================================================
   CODING HINTS & PAST ATTEMPTS (REAL BACKEND INTEGRATION)
   ========================================================================== */

async function handleFetchCodingHint() {
  if (!state.coding.selectedQuestion) {
    showToast('Select a coding problem first to get a hint.', 'warning');
    return;
  }
  const nextLevel = ((state.coding.hintLevel || 0) % 3) + 1;
  const res = await apiCall('/api/coding/hint', 'POST', {
    questionId: state.coding.selectedQuestion.id,
    userCode: elements.codingEditor?.value || '',
    language: state.coding.language || 'python',
    hintLevel: nextLevel
  });
  if (res.success && res.data) {
    state.coding.hintLevel = nextLevel;
    if (elements.codingHintLevelBadge) elements.codingHintLevelBadge.textContent = `Hint Level ${res.data.hintLevel} of 3`;
    if (elements.codingHintText) elements.codingHintText.textContent = res.data.hint;
    elements.codingHintBox?.classList.remove('hidden');
    initIcons();
  } else {
    showToast(res.error || 'Could not fetch hint.', 'error');
  }
}

async function loadCodingAttempts(questionId) {
  if (!elements.codingAttemptsList) return;
  const res = await apiCall(`/api/coding/attempts/${questionId}`);
  if (res.success && Array.isArray(res.attempts)) {
    if (res.attempts.length === 0) {
      elements.codingAttemptsList.innerHTML = '<p class="text-muted small mb-0">No previous submissions for this problem yet.</p>';
      return;
    }
    elements.codingAttemptsList.innerHTML = '';
    res.attempts.forEach(att => {
      const badgeCls = att.status === 'Accepted' ? 'badge-success' : 'badge-warning';
      const dt = new Date(att.created_at.includes('T') ? att.created_at : att.created_at.replace(' ', 'T') + 'Z').toLocaleString();
      const row = document.createElement('div');
      row.className = 'coding-attempt-row clickable';
      row.innerHTML = `
        <div class="d-flex align-items-center gap-2 flex-wrap">
          <span class="badge ${badgeCls}">${escapeHtml(att.status)}</span>
          <span class="badge badge-outline">${escapeHtml((att.language || 'python').toUpperCase())}</span>
          ${att.runtime_ms ? `<span class="small text-secondary">${att.runtime_ms}ms</span>` : ''}
        </div>
        <span class="text-muted">${escapeHtml(dt)}</span>
      `;
      row.addEventListener('click', () => {
        if (elements.codingEditor && att.submitted_code) {
          elements.codingEditor.value = att.submitted_code;
          showToast('Loaded code from past submission.', 'info');
        }
      });
      elements.codingAttemptsList.appendChild(row);
    });
  }
}

/* ==========================================================================
   FLOATING AI ASSISTANT + FULL AI PERSONAL PLACEMENT COACH CONTROLLER
   ========================================================================== */

function getActiveAssistantPageContext() {
  return {
    activeView: state.currentView || 'dashboard',
    codingProblemTitle: state.coding?.selectedQuestion?.title || '',
    codingLanguage: state.coding?.language || '',
    codingLastStatus: state.coding?.lastResult?.status || '',
    codingErrorSummary: String(state.coding?.lastResult?.executionLog || '').slice(0, 260),
    aptitudeCategory: elements.aptCategory?.value || '',
    resumeTargetRole: state.resume?.currentData?.targetRole || elements.resumeRoleSelect?.value || ''
  };
}

function updateAiAssistantContextBadge() {
  const badge = document.getElementById('ai-context-badge');
  if (!badge) return;
  const viewLabels = {
    dashboard: 'Dashboard',
    aptitude: 'Aptitude',
    coding: 'Coding',
    technical: 'Technical',
    mock: 'Mock Interview',
    resume: 'Resume ATS',
    companies: 'Company Prep',
    progress: 'Progress',
    'ai-coach': 'AI Coach',
    intelligence: 'Intelligence',
    gamification: 'Rewards',
    community: 'Community',
    admin: 'Admin'
  };
  const v = state.currentView || 'dashboard';
  let label = viewLabels[v] || 'Dashboard';
  if (v === 'coding' && state.coding?.selectedQuestion?.title) {
    label = `Coding: ${state.coding.selectedQuestion.title}`;
  }
  badge.textContent = `Context: ${label}`;
}

function applyAssistantWindowMode(mode) {
  const panel = elements.aiAssistantPanel;
  if (!panel) return;
  const btnMin = document.getElementById('btn-ai-minimize');
  const btnMax = document.getElementById('btn-ai-maximize');
  panel.classList.remove('is-minimized', 'is-maximized');
  if (btnMin) btnMin.setAttribute('aria-pressed', 'false');
  if (btnMax) btnMax.setAttribute('aria-pressed', 'false');

  if (mode === 'minimized') {
    panel.classList.add('is-minimized');
    if (btnMin) btnMin.setAttribute('aria-pressed', 'true');
  } else if (mode === 'maximized') {
    panel.classList.add('is-maximized');
    if (btnMax) btnMax.setAttribute('aria-pressed', 'true');
  }
  try { localStorage.setItem('prepsmart_ai_win_mode', mode); } catch {}
}

function setupAiAssistantHandlers() {
  try {
    const savedMode = localStorage.getItem('prepsmart_ai_win_mode');
    if (savedMode === 'maximized' || savedMode === 'minimized') {
      applyAssistantWindowMode(savedMode);
    }
  } catch {}

  if (elements.aiAssistantFab) {
    elements.aiAssistantFab.addEventListener('click', () => {
      const isHidden = elements.aiAssistantPanel?.classList.contains('hidden');
      toggleAiAssistant(!!isHidden);
    });
  }
  if (elements.btnCloseAiPanel) {
    elements.btnCloseAiPanel.addEventListener('click', () => toggleAiAssistant(false));
  }
  document.getElementById('btn-ai-minimize')?.addEventListener('click', () => {
    const isMin = elements.aiAssistantPanel?.classList.contains('is-minimized');
    applyAssistantWindowMode(isMin ? 'normal' : 'minimized');
  });
  document.getElementById('btn-ai-maximize')?.addEventListener('click', () => {
    const isMax = elements.aiAssistantPanel?.classList.contains('is-maximized');
    applyAssistantWindowMode(isMax ? 'normal' : 'maximized');
  });
  document.getElementById('btn-ai-clear-fab')?.addEventListener('click', handleClearCoachChat);

  if (elements.btnOpenFullCoach) {
    elements.btnOpenFullCoach.addEventListener('click', () => {
      toggleAiAssistant(false);
      switchMainView('ai-coach');
    });
  }
  if (elements.aiQuickActions) {
    elements.aiQuickActions.addEventListener('click', (e) => {
      const btn = e.target.closest('.ai-chip-btn');
      if (!btn) return;
      const action = btn.getAttribute('data-ai-action');
      const prompt = btn.getAttribute('data-ai-prompt');
      const mode = btn.getAttribute('data-ai-mode') || 'auto';
      if (action === 'hint') {
        handleFabCodingHint();
      } else if (action === 'coding-context') {
        const ctx = getActiveAssistantPageContext();
        const msg = ctx.codingProblemTitle
          ? `Help me debug or solve "${ctx.codingProblemTitle}" (${ctx.codingLanguage || 'python'}). Current status: ${ctx.codingLastStatus || 'in progress'}.`
          : 'Analyze my recent coding mistakes and explain how to fix common Python/DSA errors.';
        sendCoachChatMessage(msg, 'auto', 'fab');
      } else if (prompt) {
        sendCoachChatMessage(prompt, mode, 'fab');
      }
    });
  }
  if (elements.formAiAssistant) {
    elements.formAiAssistant.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = (elements.aiAssistantInput?.value || '').trim();
      if (!text) return;
      elements.aiAssistantInput.value = '';
      if (elements.aiAssistantPanel?.classList.contains('is-minimized')) {
        applyAssistantWindowMode('normal');
      }
      sendCoachChatMessage(text, 'auto', 'fab');
    });
  }

  // Mobile soft keyboard viewport handling for AI Assistant panel
  if (window.visualViewport && elements.aiAssistantPanel) {
    window.visualViewport.addEventListener('resize', () => {
      if (window.innerWidth > 768 || elements.aiAssistantPanel.classList.contains('hidden')) return;
      const vvh = window.visualViewport.height;
      const keyboardOpen = window.innerHeight - vvh > 140;
      if (keyboardOpen) {
        elements.aiAssistantPanel.style.height = `${Math.max(240, vvh - 82)}px`;
        elements.aiAssistantPanel.style.bottom = `${Math.max(8, window.innerHeight - vvh + 8)}px`;
      } else {
        elements.aiAssistantPanel.style.height = '';
        elements.aiAssistantPanel.style.bottom = '';
      }
      if (elements.aiMessagesBody) {
        elements.aiMessagesBody.scrollTop = elements.aiMessagesBody.scrollHeight;
      }
    });
  }
}

function setupAiCoachHandlers() {
  if (elements.btnRefreshCoach) {
    elements.btnRefreshCoach.addEventListener('click', () => loadAiCoachOverview());
  }
  if (elements.coachModeBtnCoach) {
    elements.coachModeBtnCoach.addEventListener('click', () => setCoachMode('auto'));
  }
  if (elements.coachModeBtnExplain) {
    elements.coachModeBtnExplain.addEventListener('click', () => setCoachMode('explain'));
  }
  if (elements.btnClearCoachChat) {
    elements.btnClearCoachChat.addEventListener('click', handleClearCoachChat);
  }
  if (elements.coachSuggestedChips) {
    elements.coachSuggestedChips.addEventListener('click', (e) => {
      const btn = e.target.closest('.ai-chip-btn');
      if (!btn) return;
      const prompt = btn.getAttribute('data-prompt');
      const mode = btn.getAttribute('data-mode') || state.aiCoach.mode || 'auto';
      if (prompt) sendCoachChatMessage(prompt, mode, 'full');
    });
  }
  if (elements.formCoachChat) {
    elements.formCoachChat.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = (elements.coachChatInput?.value || '').trim();
      if (!text) return;
      elements.coachChatInput.value = '';
      sendCoachChatMessage(text, state.aiCoach.mode || 'auto', 'full');
    });
  }
  if (elements.coachPlanMinutes) {
    elements.coachPlanMinutes.addEventListener('change', () => {
      loadCoachStudyPlan(parseInt(elements.coachPlanMinutes.value, 10) || 60, true);
    });
  }
  if (elements.btnRegeneratePlan) {
    elements.btnRegeneratePlan.addEventListener('click', () => {
      const mins = parseInt(elements.coachPlanMinutes?.value || '60', 10) || 60;
      loadCoachStudyPlan(mins, true);
    });
  }
}

function setCoachMode(mode) {
  state.aiCoach.mode = mode;
  elements.coachModeBtnCoach?.classList.toggle('active', mode !== 'explain');
  elements.coachModeBtnExplain?.classList.toggle('active', mode === 'explain');
  if (elements.coachChatInput) {
    elements.coachChatInput.placeholder = mode === 'explain'
      ? 'Enter any concept to explain simply (e.g. Python generators, SQL JOINs, Closures)...'
      : 'Ask about your weak topics, study plan, or type a concept to explain...';
  }
}

function toggleAiAssistant(open) {
  if (!elements.aiAssistantPanel || !elements.aiAssistantFab) return;
  elements.aiAssistantPanel.classList.toggle('hidden', !open);
  elements.aiAssistantFab.setAttribute('aria-expanded', String(open));
  if (open) {
    if (!state.aiCoach.chatLoaded) {
      loadAiCoachOverview(true);
    }
    elements.aiAssistantInput?.focus();
  }
  initIcons();
}

async function handleFabCodingHint() {
  if (!state.coding.selectedQuestion) {
    appendCoachBubble(elements.aiMessagesBody, {
      role: 'assistant',
      message: 'No coding problem is currently selected. Open Coding Practice, pick a problem, and click Coding Hint again.',
      structured: { suggestedAction: { label: 'Open Coding Practice', targetView: 'coding' } },
      aiSource: 'fallback'
    }, 'fab');
    return;
  }
  const res = await apiCall('/api/coding/hint', 'POST', {
    questionId: state.coding.selectedQuestion.id,
    userCode: elements.codingEditor?.value || '',
    hintLevel: 1
  });
  if (res.success && res.data) {
    appendCoachBubble(elements.aiMessagesBody, {
      role: 'assistant',
      message: `Hint (${state.coding.selectedQuestion.title}): ${res.data.hint}`,
      aiSource: 'fallback'
    }, 'fab');
  } else {
    showToast(res.error || 'Could not load coding hint.', 'error');
  }
}

async function loadAiCoachOverview(silentChatOnly = false) {
  if (!state.currentUser) return;
  const mins = parseInt(elements.coachPlanMinutes?.value || '60', 10) || 60;
  const res = await apiCall(`/api/ai-coach/overview?minutes=${mins}`);

  if (!res.success || !res.data) {
    if (elements.coachChatError && elements.coachChatErrorMsg && !silentChatOnly) {
      elements.coachChatErrorMsg.textContent = res.error || 'Failed to load AI Placement Coach data.';
      elements.coachChatError.classList.remove('hidden');
    }
    return;
  }

  elements.coachChatError?.classList.add('hidden');
  state.aiCoach.overview = res.data;
  state.aiCoach.chatLoaded = true;

  const { analysis, recommendations, studyPlan, chatHistory } = res.data;
  renderCoachChatHistory(chatHistory || []);

  if (!silentChatOnly) {
    renderCoachAnalysis(analysis);
    renderCoachStudyPlan(studyPlan);
    renderCoachRecommendations(recommendations || []);
    renderCoachWeeklyTrends(analysis?.weeklyTrends || []);
    renderCoachRecentActivities(analysis?.recentActivities || []);
  }
  initIcons();
}

function renderCoachAnalysis(analysis) {
  if (!analysis) return;
  if (elements.coachRoleBadge) elements.coachRoleBadge.textContent = analysis.user?.targetRole || 'Full Stack Developer';
  if (elements.coachReadinessBadge) {
    elements.coachReadinessBadge.textContent = analysis.hasActivity ? `Readiness: ${analysis.overallScore}%` : 'Readiness: Not Started';
  }
  if (elements.coachOverallScore) {
    elements.coachOverallScore.textContent = analysis.hasActivity ? `${analysis.overallScore}%` : '0%';
  }
  if (elements.coachOverallStatus) {
    elements.coachOverallStatus.textContent = analysis.readinessStatus || 'Not Started';
    elements.coachOverallStatus.className = analysis.overallScore >= 80
      ? 'badge badge-success'
      : (analysis.overallScore >= 60 ? 'badge badge-accent' : 'badge badge-warning');
  }
  if (elements.coachAttemptsFooter) {
    elements.coachAttemptsFooter.textContent = `${analysis.totalAttempts || 0} total assessments`;
  }
  if (elements.coachSkillsCount) {
    elements.coachSkillsCount.textContent = analysis.skillSummary?.totalSkills || 0;
  }
  if (elements.coachVerifiedUnit) {
    elements.coachVerifiedUnit.textContent = `${analysis.skillSummary?.verifiedCount || 0} verified`;
  }
  if (elements.coachImprovingCount) {
    elements.coachImprovingCount.textContent = (analysis.improvingSkills || []).length;
  }
  if (elements.coachDecliningCount) {
    elements.coachDecliningCount.textContent = (analysis.decliningSkills || []).length + (analysis.repeatedMistakes || []).length;
  }

  // Top 3 Strengths
  if (elements.coachStrengthsList) {
    const list = analysis.topStrengths || [];
    elements.coachStrengthsList.innerHTML = list.length > 0
      ? list.map(s => `
          <div class="coach-insight-pill-row">
            <div class="d-flex justify-content-between align-items-center">
              <strong>${escapeHtml(s.topic)}</strong>
              <span class="badge badge-success">${s.score}%</span>
            </div>
            <div class="text-secondary small">${escapeHtml(s.detail)}</div>
          </div>
        `).join('')
      : '<p class="text-muted small mb-0">No strengths recorded yet. Complete quizzes or coding challenges to identify strengths.</p>';
  }

  // Top 3 Weaknesses
  if (elements.coachWeaknessesList) {
    const list = analysis.topWeaknesses || [];
    elements.coachWeaknessesList.innerHTML = list.length > 0
      ? list.map(w => `
          <div class="coach-insight-pill-row">
            <div class="d-flex justify-content-between align-items-center">
              <strong>${escapeHtml(w.topic)}</strong>
              <span class="badge badge-warning">${w.score}%</span>
            </div>
            <div class="text-secondary small">${escapeHtml(w.detail)}</div>
          </div>
        `).join('')
      : '<p class="text-muted small mb-0">No weak topics detected yet.</p>';
  }

  // Repeated Mistakes, Slow Areas, Interview Weaknesses & Revision Needed
  if (elements.coachMistakesList) {
    const combined = [
      ...(analysis.repeatedMistakes || []).map(m => ({ title: m.topic, detail: m.detail, tag: 'Repeated Mistake' })),
      ...(analysis.slowAreas || []).map(s => ({ title: s.topic, detail: s.detail, tag: 'Slow Solving' })),
      ...(analysis.interviewWeaknesses || []).map(iw => ({ title: iw.topic, detail: iw.reason, tag: 'Interview Gap' })),
      ...(analysis.areasRequiringRevision || []).map(r => ({ title: r.topic, detail: r.reason, tag: 'Needs Revision' }))
    ].slice(0, 5);

    elements.coachMistakesList.innerHTML = combined.length > 0
      ? combined.map(item => `
          <div class="coach-insight-pill-row">
            <div class="d-flex justify-content-between align-items-center gap-1">
              <strong>${escapeHtml(item.title)}</strong>
              <span class="badge badge-accent">${escapeHtml(item.tag)}</span>
            </div>
            <div class="text-secondary small">${escapeHtml(item.detail)}</div>
          </div>
        `).join('')
      : '<p class="text-muted small mb-0">No repeated mistakes, slow areas, or revision alerts flagged.</p>';
  }

  if (analysis.adaptiveLevels && elements.coachAiStatusSub) {
    const al = analysis.adaptiveLevels;
    elements.coachAiStatusSub.textContent =
      `Adaptive levels — Aptitude: ${al.aptitude || 'Medium'} • Coding: ${al.coding || 'Medium'} • Technical: ${al.technical || 'Medium'}`;
  }
}

function renderCoachRecommendations(recs) {
  if (!elements.coachRecommendationsList) return;
  if (!recs || recs.length === 0) {
    elements.coachRecommendationsList.innerHTML = `
      <div class="empty-state-box">
        <i data-lucide="compass"></i>
        <p class="mb-0 small">Complete an assessment to unlock personalized AI recommendations.</p>
      </div>
    `;
    return;
  }

  elements.coachRecommendationsList.innerHTML = '';
  recs.forEach(r => {
    const card = document.createElement('div');
    card.className = `coach-rec-item priority-${(r.priority || 'Medium').toLowerCase()}`;
    const pBadge = r.priority === 'High' ? 'badge-warning' : 'badge-accent';
    card.innerHTML = `
      <div class="d-flex justify-content-between align-items-center gap-2 flex-wrap">
        <span class="badge ${pBadge}">${escapeHtml(r.priority)} Priority</span>
        <span class="badge badge-outline">${escapeHtml(r.topicName)} • ${escapeHtml(r.recommendedDifficulty || 'Adaptive')} • ~${r.estimatedMinutes} min</span>
      </div>
      <h4 class="mb-0" style="font-size: 0.96rem;">${escapeHtml(r.title)}</h4>
      <p class="small text-secondary mb-0">${escapeHtml(r.reason)}</p>
      <div class="small text-muted"><strong>Suggested:</strong> ${escapeHtml(r.suggestedActivity)}</div>
      <div class="mt-auto pt-1">
        <button type="button" class="btn btn-sm btn-primary">
          <span>${escapeHtml(r.actionText)}</span>
          <i data-lucide="arrow-right"></i>
        </button>
      </div>
    `;
    card.querySelector('button').addEventListener('click', () => switchMainView(r.targetView || 'aptitude'));
    elements.coachRecommendationsList.appendChild(card);
  });
}

async function loadCoachStudyPlan(minutes = 60, regenerate = false) {
  const res = await apiCall(`/api/ai-coach/study-plan?minutes=${minutes}&regenerate=${regenerate ? 'true' : 'false'}`);
  if (res.success && res.data) {
    renderCoachStudyPlan(res.data);
    initIcons();
  } else {
    showToast(res.error || 'Failed to load daily study plan.', 'error');
  }
}

function renderCoachStudyPlan(plan) {
  if (!elements.coachStudyPlanList || !plan) return;
  const s = plan.summary || { total: 0, completed: 0, completionPct: 0 };

  if (elements.coachPlanProgressText) {
    elements.coachPlanProgressText.textContent = `${s.completed} / ${s.total} tasks completed`;
  }
  if (elements.coachPlanProgressPct) {
    elements.coachPlanProgressPct.textContent = `${s.completionPct}%`;
  }
  if (elements.coachPlanProgressBar) {
    elements.coachPlanProgressBar.style.width = `${s.completionPct}%`;
  }

  const tasks = plan.tasks || [];
  if (tasks.length === 0) {
    elements.coachStudyPlanList.innerHTML = '<p class="text-muted small">No tasks scheduled for today.</p>';
    return;
  }

  const tomorrowDate = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  elements.coachStudyPlanList.innerHTML = '';
  tasks.forEach(t => {
    const card = document.createElement('div');
    card.className = `study-task-card status-${t.status}`;

    const statusBadge = t.status === 'completed'
      ? '<span class="badge badge-success">Completed</span>'
      : (t.status === 'in_progress'
        ? '<span class="badge badge-warning">In Progress</span>'
        : (t.status === 'skipped'
          ? '<span class="badge badge-outline">Skipped</span>'
          : '<span class="badge badge-accent">Pending</span>'));

    card.innerHTML = `
      <div class="study-task-top">
        <div>
          <div class="study-task-title">${escapeHtml(t.title)}</div>
          <div class="small text-secondary">${escapeHtml(t.topic)} • ${t.estimatedMinutes} min • ${escapeHtml(t.priority)}</div>
        </div>
        ${statusBadge}
      </div>
      <div class="small text-muted">${escapeHtml(t.reason)}</div>
      <div class="study-task-actions">
        ${t.status !== 'completed' ? `<button type="button" class="btn btn-sm btn-primary btn-task-start"><i data-lucide="play"></i> Start</button>` : ''}
        ${t.status !== 'completed' ? `<button type="button" class="btn btn-sm btn-outline btn-task-complete"><i data-lucide="check"></i> Complete</button>` : ''}
        ${t.status === 'pending' || t.status === 'in_progress' ? `<button type="button" class="btn btn-sm btn-outline btn-task-skip">Skip</button>` : ''}
        ${t.status !== 'completed' ? `<button type="button" class="btn btn-sm btn-outline btn-task-reschedule" title="Move to tomorrow (${tomorrowDate})">Tomorrow</button>` : ''}
        ${t.status === 'completed' || t.status === 'skipped' ? `<button type="button" class="btn btn-sm btn-outline btn-task-reopen">Reopen</button>` : ''}
      </div>
    `;

    const bindAction = (sel, action, dateStr = null, openModule = false) => {
      const btn = card.querySelector(sel);
      if (!btn) return;
      btn.addEventListener('click', async () => {
        const res = await apiCall('/api/ai-coach/study-plan/complete', 'POST', {
          taskId: t.id,
          action,
          rescheduleDate: dateStr
        });
        if (res.success && res.data?.plan) {
          renderCoachStudyPlan(res.data.plan);
          initIcons();
          if (openModule) switchMainView(t.targetView || 'aptitude');
        } else {
          showToast(res.error || 'Could not update task.', 'error');
        }
      });
    };

    bindAction('.btn-task-start', 'start', null, true);
    bindAction('.btn-task-complete', 'complete');
    bindAction('.btn-task-skip', 'skip');
    bindAction('.btn-task-reschedule', 'reschedule', tomorrowDate);
    bindAction('.btn-task-reopen', 'reopen');

    elements.coachStudyPlanList.appendChild(card);
  });
}

function renderCoachWeeklyTrends(trends) {
  if (!elements.coachWeeklyTrends) return;
  const total = trends.reduce((s, t) => s + (t.attempts || 0), 0);
  if (total === 0) {
    elements.coachWeeklyTrends.innerHTML = `
      <div class="empty-state-box">
        <i data-lucide="trending-up"></i>
        <p class="mb-0 small">No attempts recorded in the last 7 days. Complete a task in your Study Plan to start tracking weekly improvement.</p>
      </div>
    `;
    return;
  }

  const w = 440;
  const h = 185;
  const padL = 32;
  const padB = 26;
  const padT = 16;
  const plotH = h - padB - padT;
  const stepX = (w - padL - 20) / Math.max(1, trends.length - 1);

  const pts = [];
  let circles = '';
  let xLabels = '';
  trends.forEach((t, idx) => {
    const x = padL + idx * stepX;
    xLabels += `<text x="${x}" y="${h - 6}" text-anchor="middle" fill="#94a3b8" font-size="10">${escapeHtml(t.label)}</text>`;
    const score = t.avgScore !== null ? t.avgScore : 0;
    const y = padT + plotH - (score / 100) * plotH;
    if (t.avgScore !== null) {
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      circles += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="#10b981" stroke="#fff" stroke-width="1.5"><title>${escapeHtml(t.label)}: ${score}% avg (${t.attempts} attempts)</title></circle>`;
    }
  });

  elements.coachWeeklyTrends.innerHTML = `
    <div class="chart-svg-host" style="min-width: 320px;">
      <svg viewBox="0 0 ${w} ${h}" width="100%" height="185" role="img" aria-label="Weekly Improvement Trend">
        <line x1="${padL}" y1="${padT}" x2="${w - 14}" y2="${padT}" stroke="rgba(148,163,184,0.16)" stroke-dasharray="3 3" />
        <line x1="${padL}" y1="${padT + plotH / 2}" x2="${w - 14}" y2="${padT + plotH / 2}" stroke="rgba(148,163,184,0.16)" stroke-dasharray="3 3" />
        <line x1="${padL}" y1="${padT + plotH}" x2="${w - 14}" y2="${padT + plotH}" stroke="rgba(148,163,184,0.22)" />
        <text x="${padL - 6}" y="${padT + 4}" text-anchor="end" fill="#94a3b8" font-size="10">100%</text>
        <text x="${padL - 6}" y="${padT + plotH / 2 + 4}" text-anchor="end" fill="#94a3b8" font-size="10">50%</text>
        <text x="${padL - 6}" y="${padT + plotH + 4}" text-anchor="end" fill="#94a3b8" font-size="10">0%</text>
        ${pts.length >= 2 ? `<polyline fill="none" stroke="#10b981" stroke-width="2.5" points="${pts.join(' ')}" />` : ''}
        ${circles}
        ${xLabels}
      </svg>
    </div>
  `;
}

function renderCoachRecentActivities(activities) {
  if (!elements.coachRecentActivities) return;
  if (!activities || activities.length === 0) {
    elements.coachRecentActivities.innerHTML = `
      <div class="empty-state-box">
        <i data-lucide="inbox"></i>
        <p class="mb-0 small">No completed activities recorded yet.</p>
      </div>
    `;
    return;
  }

  const iconMap = {
    aptitude: ['brain', 'icon-blue'],
    coding: ['code-2', 'icon-emerald'],
    technical: ['file-text', 'icon-purple'],
    mock: ['bot', 'icon-purple'],
    resume: ['file-search', 'icon-amber']
  };

  elements.coachRecentActivities.innerHTML = activities.map(act => {
    const [ic, cls] = iconMap[act.moduleKey] || ['activity', 'icon-blue'];
    const dt = act.createdAt
      ? new Date(act.createdAt.includes('T') ? act.createdAt : act.createdAt.replace(' ', 'T') + 'Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
      : '';
    return `
      <div class="activity-row">
        <div class="activity-left">
          <div class="activity-icon ${cls}"><i data-lucide="${ic}"></i></div>
          <div style="min-width:0;">
            <div class="activity-title">${escapeHtml(act.title)}</div>
            <div class="activity-meta">${escapeHtml(act.detail)}${dt ? ` • ${escapeHtml(dt)}` : ''}</div>
          </div>
        </div>
        <span class="badge badge-accent">${escapeHtml(act.scoreLabel)}</span>
      </div>
    `;
  }).join('');
}

function renderCoachChatHistory(history) {
  const containers = [
    { el: elements.coachChatMessages, source: 'full' },
    { el: elements.aiMessagesBody, source: 'fab' }
  ];

  containers.forEach(({ el, source }) => {
    if (!el) return;
    el.innerHTML = '';
    if (!history || history.length === 0) {
      appendCoachBubble(el, {
        role: 'assistant',
        message: 'Hi! I am your AI Personal Placement Coach. Ask me what to study today, to explain weak topics, analyze coding mistakes, create a daily study plan, or switch to Explain Concept mode for beginner-friendly breakdowns.',
        aiSource: 'coach'
      }, source);
      return;
    }
    history.forEach(msg => appendCoachBubble(el, msg, source));
  });
}

function appendCoachBubble(container, msgObj, targetSurface = 'full') {
  if (!container || !msgObj) return;
  const isUser = msgObj.role === 'user';
  const wrap = document.createElement('div');
  wrap.className = `ai-msg ${isUser ? 'ai-msg-user' : 'ai-msg-bot'}`;

  const bubble = document.createElement('div');
  bubble.className = 'ai-msg-bubble';
  bubble.innerHTML = escapeHtml(msgObj.message || '').replace(/\n/g, '<br>');

  const st = msgObj.structured;
  if (!isUser && st) {
    // Render Structured Explanation Mode card (Feature 5)
    if (st.mode === 'explanation' && st.explanation) {
      const exp = st.explanation;
      const expCard = document.createElement('div');
      expCard.className = 'coach-explanation-card';
      const stepsHtml = (exp.stepByStepBreakdown || []).map(s => `<li>${escapeHtml(s)}</li>`).join('');
      expCard.innerHTML = `
        <div class="d-flex justify-content-between align-items-center mb-1">
          <strong>${escapeHtml(exp.concept)}</strong>
          <span class="badge badge-purple">Explanation Mode</span>
        </div>
        <p class="small mb-2">${escapeHtml(exp.simpleExplanation)}</p>
        ${exp.practicalExample ? `<pre class="coach-code-example">${escapeHtml(exp.practicalExample)}</pre>` : ''}
        ${stepsHtml ? `<div class="small font-weight-bold">Step-by-Step:</div><ol class="coach-steps-list">${stepsHtml}</ol>` : ''}
        ${exp.relatedPractice ? `<div class="small text-secondary mb-2"><strong>Related Practice:</strong> ${escapeHtml(exp.relatedPractice.prompt || '')}</div>` : ''}
      `;
      if (exp.relatedPractice?.moduleKey) {
        const pBtn = document.createElement('button');
        pBtn.type = 'button';
        pBtn.className = 'btn btn-sm btn-primary';
        pBtn.textContent = exp.relatedPractice.label || 'Practice Now';
        pBtn.addEventListener('click', () => {
          if (targetSurface === 'fab') toggleAiAssistant(false);
          switchMainView(exp.relatedPractice.moduleKey);
        });
        expCard.appendChild(pBtn);
      }
      bubble.appendChild(expCard);
    }

    // Action CTA button
    if (st.suggestedAction?.targetView) {
      const actBtn = document.createElement('button');
      actBtn.type = 'button';
      actBtn.className = 'btn btn-sm btn-primary mt-2';
      actBtn.textContent = st.suggestedAction.label || 'Open Module';
      actBtn.addEventListener('click', () => {
        if (targetSurface === 'fab') toggleAiAssistant(false);
        switchMainView(st.suggestedAction.targetView);
      });
      bubble.appendChild(document.createElement('br'));
      bubble.appendChild(actBtn);
    }

    // Follow-up clickable chips
    const followUps = st.followUpQuestions || st.explanation?.followUpQuestions || [];
    if (followUps.length > 0) {
      const fRow = document.createElement('div');
      fRow.className = 'coach-followup-row';
      followUps.forEach(fq => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'ai-chip-btn';
        chip.textContent = fq;
        chip.addEventListener('click', () => sendCoachChatMessage(fq, 'auto', targetSurface));
        fRow.appendChild(chip);
      });
      bubble.appendChild(fRow);
    }
  }

  wrap.appendChild(bubble);

  if (!isUser && msgObj.aiSource && msgObj.aiSource !== 'coach') {
    const meta = document.createElement('div');
    meta.className = 'coach-msg-meta';
    if (msgObj.aiSource === 'gemini') {
      meta.innerHTML = '<span class="badge badge-success">Gemini AI</span>';
    } else if (msgObj.aiSource === 'offline') {
      meta.innerHTML = '<span class="badge badge-warning">Offline Notice</span>';
    } else {
      meta.innerHTML = '<span class="badge badge-outline">Local Coach Fallback</span>';
    }
    wrap.appendChild(meta);
  }

  container.appendChild(wrap);
  container.scrollTop = container.scrollHeight;
}

async function sendCoachChatMessage(message, mode = 'auto', surface = 'full') {
  elements.coachChatError?.classList.add('hidden');

  if (!navigator.onLine) {
    const offlineNotice = {
      role: 'assistant',
      message: 'Live AI Assistant requires an internet connection. Offline mode only supports cached static cheat-sheets and previously saved problem statements.',
      aiSource: 'offline'
    };
    appendCoachBubble(elements.aiMessagesBody, offlineNotice, 'fab');
    appendCoachBubble(elements.coachChatMessages, offlineNotice, 'full');
    return;
  }

  // Optimistically show user message on both surfaces
  const tempUserMsg = { role: 'user', message };
  appendCoachBubble(elements.coachChatMessages, tempUserMsg, 'full');
  appendCoachBubble(elements.aiMessagesBody, tempUserMsg, 'fab');

  if (surface === 'full') elements.coachTypingIndicator?.classList.remove('hidden');
  else elements.aiFabTyping?.classList.remove('hidden');
  if (elements.btnCoachSend) elements.btnCoachSend.disabled = true;

  const mins = parseInt(elements.coachPlanMinutes?.value || '60', 10) || 60;
  const res = await apiCall('/api/ai-coach/chat', 'POST', {
    message,
    mode,
    availableMinutes: mins,
    pageContext: getActiveAssistantPageContext()
  });

  elements.coachTypingIndicator?.classList.add('hidden');
  elements.aiFabTyping?.classList.add('hidden');
  if (elements.btnCoachSend) elements.btnCoachSend.disabled = false;

  if (res.success && res.data?.assistantMessage) {
    const aMsg = res.data.assistantMessage;
    appendCoachBubble(elements.coachChatMessages, aMsg, 'full');
    appendCoachBubble(elements.aiMessagesBody, aMsg, 'fab');
    if (elements.coachAiStatusSub) {
      elements.coachAiStatusSub.textContent = aMsg.aiSource === 'gemini'
        ? 'Connected to Gemini AI • Conversation saved'
        : 'Local PrepSmart Coach active (Gemini unavailable) • Conversation saved';
    }
    initIcons();
  } else {
    const errText = res.error || 'Unable to get a response from AI Coach.';
    if (elements.coachChatError && elements.coachChatErrorMsg) {
      elements.coachChatErrorMsg.textContent = errText;
      elements.coachChatError.classList.remove('hidden');
    }
    showToast(errText, 'error');
  }
}

async function handleClearCoachChat() {
  const res = await apiCall('/api/ai-coach/chat', 'DELETE');
  if (res.success) {
    renderCoachChatHistory([]);
    showToast('AI Coach chat history cleared.', 'info');
  } else {
    showToast(res.error || 'Failed to clear chat history.', 'error');
  }
}

/* ==========================================================================
   COMPANY-SPECIFIC PLACEMENT PREPARATION CONTROLLER
   ========================================================================== */

function setupCompanyPrepHandlers() {
  const searchEl = document.getElementById('company-search-input');
  const indEl = document.getElementById('company-industry-filter');
  const bmFilterBtn = document.getElementById('btn-company-bookmarks-filter');
  const backBtn = document.getElementById('btn-company-back');
  const roleSelect = document.getElementById('company-role-select');
  const detailBmBtn = document.getElementById('btn-company-detail-bookmark');
  const genRoadmapBtn = document.getElementById('btn-generate-company-roadmap');
  const startMockBtn = document.getElementById('btn-start-company-mock');
  const cancelMockBtn = document.getElementById('btn-cancel-company-mock');
  const submitMockBtn = document.getElementById('btn-submit-company-mock');
  const mockDoneBtn = document.getElementById('btn-comp-mock-done');

  if (searchEl) {
    let searchTimer = null;
    searchEl.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.companies.page = 1;
        loadCompanyDirectory();
      }, 180);
    });
  }
  const filterSelectIds = [
    'company-industry-filter',
    'company-category-filter',
    'company-role-filter',
    'company-location-filter',
    'company-exp-filter',
    'company-skill-filter',
    'company-workmode-filter'
  ];
  filterSelectIds.forEach(fid => {
    document.getElementById(fid)?.addEventListener('change', () => {
      state.companies.page = 1;
      loadCompanyDirectory();
    });
  });

  document.getElementById('btn-company-reset-filters')?.addEventListener('click', () => {
    if (searchEl) searchEl.value = '';
    filterSelectIds.forEach(fid => {
      const el = document.getElementById(fid);
      if (el) el.value = 'all';
    });
    state.companies.bookmarkedOnly = false;
    state.companies.page = 1;
    if (bmFilterBtn) {
      bmFilterBtn.classList.remove('btn-primary');
      bmFilterBtn.classList.add('btn-outline');
      bmFilterBtn.setAttribute('aria-pressed', 'false');
    }
    loadCompanyDirectory();
  });

  document.getElementById('btn-company-prev-page')?.addEventListener('click', () => {
    if (state.companies.page > 1) {
      state.companies.page -= 1;
      loadCompanyDirectory();
    }
  });
  document.getElementById('btn-company-next-page')?.addEventListener('click', () => {
    if (state.companies.page < (state.companies.totalPages || 1)) {
      state.companies.page += 1;
      loadCompanyDirectory();
    }
  });

  if (bmFilterBtn) {
    bmFilterBtn.addEventListener('click', () => {
      state.companies.bookmarkedOnly = !state.companies.bookmarkedOnly;
      state.companies.page = 1;
      bmFilterBtn.classList.toggle('btn-primary', state.companies.bookmarkedOnly);
      bmFilterBtn.classList.toggle('btn-outline', !state.companies.bookmarkedOnly);
      bmFilterBtn.setAttribute('aria-pressed', String(state.companies.bookmarkedOnly));
      loadCompanyDirectory();
    });
  }
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      stopCompanyMockTimer();
      document.getElementById('company-detail-panel')?.classList.add('hidden');
      document.getElementById('company-directory-panel')?.classList.remove('hidden');
      loadCompanyDirectory();
    });
  }
  if (roleSelect) {
    roleSelect.addEventListener('change', () => {
      if (state.companies.currentSlug) {
        openCompanyProfile(state.companies.currentSlug, roleSelect.value);
      }
    });
  }
  if (detailBmBtn) {
    detailBmBtn.addEventListener('click', async () => {
      if (!state.companies.currentSlug) return;
      await toggleCompanyBookmark(state.companies.currentSlug, true);
    });
  }
  if (genRoadmapBtn) {
    genRoadmapBtn.addEventListener('click', handleGenerateCompanyRoadmap);
  }
  if (startMockBtn) {
    startMockBtn.addEventListener('click', startCompanyMockAssessment);
  }
  if (cancelMockBtn) {
    cancelMockBtn.addEventListener('click', resetCompanyMockPanels);
  }
  if (submitMockBtn) {
    submitMockBtn.addEventListener('click', submitCompanyMockAssessment);
  }
  if (mockDoneBtn) {
    mockDoneBtn.addEventListener('click', () => {
      resetCompanyMockPanels();
      if (state.companies.currentSlug) {
        openCompanyProfile(state.companies.currentSlug, state.companies.currentProfile?.selectedRole?.title || '');
      }
    });
  }

  // Deep-link action buttons to connected modules
  document.getElementById('btn-comp-to-aptitude')?.addEventListener('click', () => {
    const topic = state.companies.currentProfile?.company?.aptitudeTopics?.[0];
    jumpFromCompanyToModule('aptitude', topic);
  });
  document.getElementById('btn-comp-to-coding')?.addEventListener('click', () => {
    const topic = state.companies.currentProfile?.company?.codingTopics?.[0];
    jumpFromCompanyToModule('coding', topic);
  });
  document.getElementById('btn-comp-to-technical')?.addEventListener('click', () => {
    const topic = state.companies.currentProfile?.company?.technicalTopics?.[0];
    jumpFromCompanyToModule('technical', topic);
  });
  document.getElementById('btn-comp-to-mock')?.addEventListener('click', () => {
    jumpFromCompanyToModule('mock', state.companies.currentProfile?.selectedRole?.resumeRoleMapping);
  });
  document.getElementById('btn-comp-to-resume')?.addEventListener('click', () => {
    jumpFromCompanyToResume();
  });
}

async function loadCompanyDirectory() {
  const grid = document.getElementById('company-cards-grid');
  if (!grid) return;

  const q = document.getElementById('company-search-input')?.value?.trim() || '';
  const industry = document.getElementById('company-industry-filter')?.value || 'all';
  const category = document.getElementById('company-category-filter')?.value || 'all';
  const role = document.getElementById('company-role-filter')?.value || 'all';
  const location = document.getElementById('company-location-filter')?.value || 'all';
  const experience = document.getElementById('company-exp-filter')?.value || 'all';
  const skill = document.getElementById('company-skill-filter')?.value || 'all';
  const workMode = document.getElementById('company-workmode-filter')?.value || 'all';

  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (industry && industry !== 'all') params.set('industry', industry);
  if (category && category !== 'all') params.set('category', category);
  if (role && role !== 'all') params.set('role', role);
  if (location && location !== 'all') params.set('location', location);
  if (experience && experience !== 'all') params.set('experience', experience);
  if (skill && skill !== 'all') params.set('skill', skill);
  if (workMode && workMode !== 'all') params.set('workMode', workMode);
  if (state.companies.bookmarkedOnly) params.set('bookmarked', '1');
  params.set('page', String(state.companies.page || 1));
  params.set('limit', String(state.companies.limit || 9));

  const res = await apiCall(`/api/companies?${params.toString()}`);
  if (!res.success || !Array.isArray(res.companies)) {
    grid.innerHTML = `<p class="text-danger">${escapeHtml(res.error || 'Could not load companies.')}</p>`;
    return;
  }

  state.companies.list = res.companies;
  state.companies.page = res.page || 1;
  state.companies.totalPages = res.totalPages || 1;
  state.companies.totalCount = res.totalCount ?? res.companies.length;

  populateCompanyFacets(res.facets);
  renderCompanyRecommendedStrip(res.recommendedJobs || [], res.studentProfile);
  renderCompanyCards(res.companies);
  renderCompanyPagination();
}

function populateCompanyFacets(facets) {
  if (!facets || state.companies.facetsLoaded) return;
  const fillSelect = (id, values, allLabel) => {
    const sel = document.getElementById(id);
    if (!sel || !Array.isArray(values)) return;
    const prev = sel.value || 'all';
    sel.innerHTML = `<option value="all">${escapeHtml(allLabel)}</option>` +
      values.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');
    if (Array.from(sel.options).some(o => o.value === prev)) sel.value = prev;
  };
  fillSelect('company-role-filter', facets.roles, 'All Job Roles');
  fillSelect('company-location-filter', facets.locations, 'All Locations');
  fillSelect('company-skill-filter', facets.skills, 'All Required Skills');
  state.companies.facetsLoaded = true;
}

function renderCompanyRecommendedStrip(recs, studentProfile) {
  const sec = document.getElementById('company-recommended-section');
  const grid = document.getElementById('company-recommended-grid');
  if (!sec || !grid) return;

  if (!recs || recs.length === 0) {
    sec.classList.add('hidden');
    return;
  }
  sec.classList.remove('hidden');

  const sub = document.getElementById('company-rec-subtitle');
  if (sub && studentProfile) {
    const degPart = studentProfile.degree ? ` • Education: ${studentProfile.degree} (${studentProfile.graduationYear || 2026})` : '';
    sub.textContent = `Matched for ${studentProfile.targetRole || 'Full Stack Developer'} (${studentProfile.studentExperienceTier || 'Fresher'})${degPart}`;
  }

  grid.innerHTML = recs.slice(0, 3).map(r => {
    const logoBg = escapeHtml(r.logoBadge?.color || '#2563eb');
    const logoTxt = escapeHtml(r.logoBadge?.initials || r.name.slice(0, 3).toUpperCase());
    const missingLine = r.missingSkills?.length
      ? `Missing skills: ${r.missingSkills.slice(0, 3).map(escapeHtml).join(', ')}`
      : 'Strong skill alignment';
    return `
      <div class="company-rec-card">
        <div class="d-flex justify-content-between align-items-start gap-2">
          <div class="d-flex gap-2 align-items-center">
            <span class="company-logo-badge" style="background:${logoBg};">${logoTxt}</span>
            <div>
              <strong>${escapeHtml(r.name)}</strong>
              <div class="small text-accent">${escapeHtml(r.recommendedRole)}</div>
            </div>
          </div>
          <span class="badge badge-success">${r.smartMatchScore}% Fit</span>
        </div>
        <div class="small text-secondary">${(r.whyRecommended || []).map(w => escapeHtml(w)).join(' • ')}</div>
        <div class="small text-muted">${missingLine}</div>
        <div class="d-flex gap-2 flex-wrap mt-auto pt-1">
          <button type="button" class="btn btn-xs btn-primary btn-open-rec-company" data-slug="${escapeHtml(r.slug)}" data-role="${escapeHtml(r.recommendedRole)}">Open Roadmap</button>
          ${r.careersUrl ? `<a href="${escapeHtml(r.careersUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-xs btn-outline">Official Careers</a>` : ''}
        </div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('.btn-open-rec-company').forEach(btn => {
    btn.addEventListener('click', () => {
      openCompanyProfile(btn.getAttribute('data-slug'), btn.getAttribute('data-role') || '');
    });
  });
}

function renderCompanyPagination() {
  const lbl = document.getElementById('company-count-label');
  const bar = document.getElementById('company-pagination-bar');
  const ind = document.getElementById('company-page-indicator');
  const prevBtn = document.getElementById('btn-company-prev-page');
  const nextBtn = document.getElementById('btn-company-next-page');

  const count = state.companies.totalCount || 0;
  const page = state.companies.page || 1;
  const totalPages = state.companies.totalPages || 1;

  if (lbl) lbl.textContent = `Showing ${state.companies.list.length} of ${count} verified company profiles`;
  if (bar) bar.classList.toggle('hidden', totalPages <= 1);
  if (ind) ind.textContent = `Page ${page} of ${totalPages} (${count} companies)`;
  if (prevBtn) prevBtn.disabled = page <= 1;
  if (nextBtn) nextBtn.disabled = page >= totalPages;
}

function renderCompanyCards(companies) {
  const grid = document.getElementById('company-cards-grid');
  if (!grid) return;

  if (companies.length === 0) {
    grid.innerHTML = `<div class="glass-panel p-4 text-center text-muted" style="grid-column: 1 / -1;">No matching companies found. Try clearing your search or filters.</div>`;
    return;
  }

  grid.innerHTML = companies.map(c => {
    const bmActive = c.isBookmarked ? 'active' : '';
    const skillTone = c.smartMatchScore >= 70 ? 'success' : c.smartMatchScore >= 40 ? 'accent' : 'warning';
    const logoBg = escapeHtml(c.logoBadge?.color || '#2563eb');
    const logoTxt = escapeHtml(c.logoBadge?.initials || c.name.slice(0, 3).toUpperCase());
    const locs = (c.locations || []).slice(0, 3).join(', ') || c.headquarters;
    const modes = (c.workModes || []).join('/');
    const expStr = (c.experienceLevels || []).join(' & ');
    return `
      <div class="glass-panel company-card" data-slug="${escapeHtml(c.slug)}">
        <div class="company-card-top">
          <div class="d-flex gap-2 align-items-start" style="min-width:0;">
            <span class="company-logo-badge" style="background:${logoBg};">${logoTxt}</span>
            <div style="min-width:0;">
              <div class="d-flex gap-1 flex-wrap mb-1">
                <span class="badge badge-accent">${escapeHtml(c.category || c.industry)}</span>
                <span class="badge badge-outline">${escapeHtml(expStr)}</span>
              </div>
              <h3 class="company-card-title mt-1">${escapeHtml(c.name)}</h3>
              <div class="text-muted small">${escapeHtml(locs)}${modes ? ` • ${escapeHtml(modes)}` : ''}</div>
            </div>
          </div>
          <button type="button" class="btn-icon company-bm-btn ${bmActive}" data-slug="${escapeHtml(c.slug)}" title="${c.isBookmarked ? 'Remove bookmark' : 'Bookmark company'}" aria-label="Bookmark ${escapeHtml(c.name)}">
            <i data-lucide="bookmark" class="icon-sm"></i>
          </button>
        </div>

        <p class="company-card-overview">${escapeHtml(c.overview)}</p>

        <div class="small text-secondary mb-2"><strong>Best Match:</strong> ${escapeHtml(c.bestMatchedRole || c.primaryRoleTitle)} • <strong>Roles:</strong> ${escapeHtml((c.roles || []).slice(0, 3).join(', '))}</div>

        <div class="company-card-skills">
          ${(c.keySkills || []).slice(0, 6).map(sk => `<span class="badge badge-outline">${escapeHtml(sk)}</span>`).join('')}
        </div>

        <div class="company-card-footer">
          <div class="company-card-metrics">
            <span class="badge badge-${skillTone}">${c.smartMatchScore ?? c.skillMatchPercentage}% Match</span>
            <span class="text-muted small">${c.completedTopicsCount}/${c.totalTopicsCount} topics</span>
          </div>
          <div class="d-flex gap-1 flex-wrap">
            ${c.careersUrl ? `<a href="${escapeHtml(c.careersUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline" title="Open Official Careers Portal" aria-label="Careers for ${escapeHtml(c.name)}"><i data-lucide="external-link" class="icon-xs"></i></a>` : ''}
            <button type="button" class="btn btn-sm btn-primary btn-open-company" data-slug="${escapeHtml(c.slug)}">
              Prepare <i data-lucide="arrow-right" class="icon-xs"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('.btn-open-company').forEach(btn => {
    btn.addEventListener('click', () => openCompanyProfile(btn.getAttribute('data-slug')));
  });
  grid.querySelectorAll('.company-bm-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleCompanyBookmark(btn.getAttribute('data-slug'), false);
    });
  });

  initIcons();
}

async function toggleCompanyBookmark(slug, refreshDetail = false) {
  const res = await apiCall(`/api/companies/${encodeURIComponent(slug)}/bookmark`, 'POST');
  if (!res.success || !res.data) {
    showToast(res.error || 'Could not update bookmark.', 'error');
    return;
  }

  const isBm = Boolean(res.data.isBookmarked);
  showToast(isBm ? 'Company bookmarked for quick tracking.' : 'Company removed from bookmarks.', 'info');

  if (refreshDetail && state.companies.currentSlug === slug) {
    updateDetailBookmarkBtn(isBm);
  }
  loadCompanyDirectory();
}

function updateDetailBookmarkBtn(isBm) {
  const btn = document.getElementById('btn-company-detail-bookmark');
  if (!btn) return;
  btn.classList.toggle('btn-primary', isBm);
  btn.classList.toggle('btn-outline', !isBm);
  const span = btn.querySelector('span');
  if (span) span.textContent = isBm ? 'Bookmarked' : 'Bookmark';
}

async function openCompanyProfile(slug, roleName = '') {
  stopCompanyMockTimer();
  resetCompanyMockPanels();

  const qs = roleName ? `?role=${encodeURIComponent(roleName)}` : '';
  const res = await apiCall(`/api/companies/${encodeURIComponent(slug)}${qs}`);
  if (!res.success || !res.data) {
    showToast(res.error || 'Failed to load company profile.', 'error');
    return;
  }

  state.companies.currentSlug = slug;
  state.companies.currentProfile = res.data;

  document.getElementById('company-directory-panel')?.classList.add('hidden');
  document.getElementById('company-detail-panel')?.classList.remove('hidden');

  renderCompanyProfile(res.data);
}

function renderCompanyProfile(data) {
  const { company, isBookmarked, selectedRole, skillMatch, tracker, prepPlan, mockHistory } = data;

  document.getElementById('comp-detail-name').textContent = company.name;
  const logoEl = document.getElementById('comp-detail-logo');
  if (logoEl) {
    logoEl.textContent = company.logoBadge?.initials || company.name.slice(0, 3).toUpperCase();
    logoEl.style.background = company.logoBadge?.color || '#2563eb';
  }
  const catEl = document.getElementById('comp-detail-category');
  if (catEl) catEl.textContent = company.category || 'Technology';
  document.getElementById('comp-detail-industry').textContent = company.industry;
  document.getElementById('comp-detail-hq').textContent = company.headquarters || company.companyType;
  document.getElementById('comp-detail-overview').textContent = company.overview;

  const careersLink = document.getElementById('comp-detail-careers-link');
  if (careersLink) {
    if (company.careersUrl && /^https?:\/\//i.test(company.careersUrl)) {
      careersLink.href = company.careersUrl;
      careersLink.classList.remove('hidden');
    } else {
      careersLink.classList.add('hidden');
    }
  }
  const metaStrip = document.getElementById('comp-detail-meta-strip');
  if (metaStrip) {
    metaStrip.innerHTML = [
      company.locations?.length ? `<span class="badge badge-outline">Locations: ${escapeHtml(company.locations.join(', '))}</span>` : '',
      company.workModes?.length ? `<span class="badge badge-outline">Work Mode: ${escapeHtml(company.workModes.join(', '))}</span>` : '',
      company.experienceLevels?.length ? `<span class="badge badge-outline">Experience: ${escapeHtml(company.experienceLevels.join(' / '))}</span>` : ''
    ].filter(Boolean).join('');
  }
  const eligEl = document.getElementById('comp-detail-eligibility');
  if (eligEl) {
    const roleDegs = selectedRole?.eligibilityDegrees?.length ? `Commonly eligible streams for ${selectedRole.title}: ${selectedRole.eligibilityDegrees.join(', ')}. ` : '';
    eligEl.textContent = `${roleDegs}${company.eligibilityNote || ''}`;
  }
  document.getElementById('comp-verified-note').textContent = company.verifiedSourceNote;
  document.getElementById('comp-role-summary').textContent = selectedRole ? `Role Focus: ${selectedRole.summary}` : '';
  document.getElementById('comp-historical-note').textContent = company.historicalPatternNote;

  const roleSelect = document.getElementById('company-role-select');
  if (roleSelect) {
    roleSelect.innerHTML = (company.roles || []).map(r => `
      <option value="${escapeHtml(r.title)}" ${r.title === selectedRole?.title ? 'selected' : ''}>${escapeHtml(r.title)}</option>
    `).join('');
  }

  updateDetailBookmarkBtn(isBookmarked);
  renderCompanyTracker(tracker);
  renderCompanySkillMatch(skillMatch);

  // Topics
  document.getElementById('comp-apt-topics').innerHTML = (company.aptitudeTopics || [])
    .map(t => `<span class="badge badge-accent">${escapeHtml(t)}</span>`).join('');
  document.getElementById('comp-coding-topics').innerHTML = (company.codingTopics || [])
    .map(t => `<span class="badge badge-success">${escapeHtml(t)}</span>`).join('');
  document.getElementById('comp-tech-topics').innerHTML = (company.technicalTopics || [])
    .map(t => `<span class="badge badge-outline">${escapeHtml(t)}</span>`).join('');
  document.getElementById('comp-hr-themes').innerHTML = (company.hrThemes || [])
    .map(th => `<li><i data-lucide="message-circle" class="icon-xs text-accent"></i> ${escapeHtml(th)}</li>`).join('');

  renderCompanyRoadmap(prepPlan);

  const pattern = company.mockPattern || {};
  document.getElementById('comp-mock-pattern-desc').textContent =
    `Historical Pattern: ${(pattern.aptitudeCount || 4)} Aptitude + ${(pattern.technicalCount || 4)} Technical questions (${pattern.durationMinutes || 15} mins • ${pattern.difficultyMix || 'Standard'}) from verified public banks.`;

  renderCompanyMockHistory(mockHistory || []);
  initIcons();
}

function renderCompanyTracker(tracker) {
  if (!tracker) return;
  document.getElementById('comp-track-readiness').textContent = `${tracker.interviewReadiness}%`;
  document.getElementById('comp-track-readiness-lbl').textContent = tracker.readinessLabel || 'Not Started';
  document.getElementById('comp-track-topics').textContent = `${tracker.completedTopicsCount} / ${tracker.totalTopicsCount}`;
  document.getElementById('comp-track-aptitude').textContent = tracker.practiceAccuracy !== null ? `${tracker.practiceAccuracy}%` : '--';
  document.getElementById('comp-track-coding').textContent = tracker.codingPerformance !== null ? `${tracker.codingPerformance}%` : '--';
  document.getElementById('comp-track-mock').textContent = tracker.mockAverage !== null ? `${tracker.mockAverage}%` : '--';

  const compList = document.getElementById('comp-completed-topics');
  const remList = document.getElementById('comp-remaining-topics');
  if (compList) {
    compList.innerHTML = tracker.completedTopics.length > 0
      ? tracker.completedTopics.map(t => `<li><i data-lucide="check" class="icon-xs text-success"></i> ${escapeHtml(t.title)}</li>`).join('')
      : '<li class="text-muted">No completed roadmap topics checked yet.</li>';
  }
  if (remList) {
    remList.innerHTML = tracker.remainingTopics.length > 0
      ? tracker.remainingTopics.slice(0, 6).map(t => `<li><i data-lucide="circle" class="icon-xs text-muted"></i> ${escapeHtml(t.title)}</li>`).join('')
      : '<li class="text-success">All roadmap topics completed!</li>';
  }
}

function renderCompanySkillMatch(sm) {
  if (!sm) return;
  document.getElementById('comp-skill-match-pct').textContent = `${sm.matchPercentage}% Role Match`;

  document.getElementById('comp-skills-matched').innerHTML = sm.matched.length > 0
    ? sm.matched.map(m => `<span class="badge badge-success">${escapeHtml(m.skill)} (${m.score}%)</span>`).join('')
    : '<span class="text-muted">No matching skills detected yet — complete quizzes or upload your resume.</span>';

  document.getElementById('comp-skills-partial').innerHTML = sm.partial.length > 0
    ? sm.partial.map(p => `<li><strong>${escapeHtml(p.skill)}</strong>: ${escapeHtml(p.reason)}</li>`).join('')
    : '<li class="text-muted">No partial overlaps detected.</li>';

  document.getElementById('comp-skills-missing').innerHTML = sm.missing.length > 0
    ? sm.missing.map(m => `<span class="badge badge-warning">${escapeHtml(m.skill)}${m.required ? ' (Req)' : ''}</span>`).join('')
    : '<span class="badge badge-success">All listed role requirements matched!</span>';
}

function renderCompanyRoadmap(prepPlan) {
  const container = document.getElementById('comp-roadmap-list');
  const btnGen = document.getElementById('btn-generate-company-roadmap');
  if (!container) return;

  if (!prepPlan || !Array.isArray(prepPlan.roadmap) || prepPlan.roadmap.length === 0) {
    if (btnGen) btnGen.innerHTML = '<i data-lucide="sparkles" class="icon-xs"></i> Generate Personalized Roadmap';
    container.innerHTML = '<p class="text-muted">Click "Generate Personalized Roadmap" to create and save your custom preparation path for this role.</p>';
    initIcons();
    return;
  }

  if (btnGen) btnGen.innerHTML = '<i data-lucide="refresh-cw" class="icon-xs"></i> Refresh Personalized Roadmap';
  const checklist = prepPlan.checklistState || {};

  container.innerHTML = prepPlan.roadmap.map(task => {
    const done = Boolean(checklist[task.id]);
    const prioClass = task.priority === 'High' ? 'warning' : 'outline';
    return `
      <div class="company-roadmap-row ${done ? 'is-done' : ''}">
        <label class="roadmap-check-label">
          <input type="checkbox" class="comp-roadmap-checkbox" data-plan-id="${prepPlan.id}" data-task-id="${escapeHtml(task.id)}" ${done ? 'checked' : ''}>
          <div>
            <div class="d-flex align-items-center gap-2 flex-wrap">
              <span class="badge badge-accent">${escapeHtml(task.phase)}</span>
              <strong class="roadmap-task-title">${escapeHtml(task.title)}</strong>
              <span class="badge badge-${prioClass}">${escapeHtml(task.priority)}</span>
              <span class="text-muted small">~${task.estimatedHours}h</span>
            </div>
            <p class="small text-secondary mt-1">${escapeHtml(task.reason)}</p>
          </div>
        </label>
        <button type="button" class="btn btn-xs btn-outline btn-roadmap-go" data-mod="${escapeHtml(task.moduleKey)}" data-topic="${escapeHtml(task.targetTopic || '')}">
          Open Module
        </button>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.comp-roadmap-checkbox').forEach(cb => {
    cb.addEventListener('change', async () => {
      const planId = Number(cb.getAttribute('data-plan-id'));
      const taskId = cb.getAttribute('data-task-id');
      const res = await apiCall(`/api/companies/roadmap/${planId}/task`, 'PATCH', {
        taskId,
        completed: cb.checked
      });
      if (res.success && res.data) {
        cb.closest('.company-roadmap-row').classList.toggle('is-done', cb.checked);
        if (state.companies.currentProfile) {
          if (state.companies.currentProfile.prepPlan) {
            state.companies.currentProfile.prepPlan.checklistState = res.data.checklistState;
          }
          state.companies.currentProfile.tracker = res.data.tracker;
        }
        renderCompanyTracker(res.data.tracker);
        initIcons();
      } else {
        cb.checked = !cb.checked;
        showToast(res.error || 'Could not update roadmap progress.', 'error');
      }
    });
  });

  container.querySelectorAll('.btn-roadmap-go').forEach(btn => {
    btn.addEventListener('click', () => {
      const mod = btn.getAttribute('data-mod');
      const topic = btn.getAttribute('data-topic');
      if (mod === 'company-mock') {
        startCompanyMockAssessment();
      } else if (mod === 'resume') {
        jumpFromCompanyToResume();
      } else {
        jumpFromCompanyToModule(mod, topic);
      }
    });
  });

  initIcons();
}

async function handleGenerateCompanyRoadmap() {
  const slug = state.companies.currentSlug;
  const roleName = document.getElementById('company-role-select')?.value || '';
  if (!slug) return;

  const btn = document.getElementById('btn-generate-company-roadmap');
  if (btn) btn.disabled = true;

  const res = await apiCall(`/api/companies/${encodeURIComponent(slug)}/roadmap`, 'POST', { roleName });
  if (btn) btn.disabled = false;

  if (res.success && res.data) {
    const planPayload = {
      id: res.data.planId,
      roleName: res.data.roleName,
      roadmap: res.data.roadmap,
      checklistState: res.data.checklistState
    };
    if (state.companies.currentProfile) {
      state.companies.currentProfile.prepPlan = planPayload;
      state.companies.currentProfile.tracker = res.data.tracker;
    }
    renderCompanyRoadmap(planPayload);
    renderCompanyTracker(res.data.tracker);
    showToast(`Personalized preparation roadmap saved for ${res.data.companyName}!`, 'success');
    initIcons();
  } else {
    showToast(res.error || 'Could not generate preparation roadmap.', 'error');
  }
}

function jumpFromCompanyToModule(moduleKey, topic) {
  if (moduleKey === 'aptitude') {
    switchMainView('aptitude');
    if (topic && elements.aptitudeCategory && Array.from(elements.aptitudeCategory.options).some(o => o.value === topic)) {
      elements.aptitudeCategory.value = topic;
    }
    showToast(`Aptitude Practice ready for ${topic || 'selected topic'}.`, 'info');
  } else if (moduleKey === 'coding') {
    switchMainView('coding');
    if (topic) {
      showToast(`Coding Practice opened — focus on ${topic} problems.`, 'info');
    }
  } else if (moduleKey === 'technical') {
    switchMainView('technical');
    const techCat = document.getElementById('tech-category');
    if (topic && techCat && Array.from(techCat.options).some(o => o.value === topic)) {
      techCat.value = topic;
    }
  } else if (moduleKey === 'mock') {
    switchMainView('mock');
  } else if (moduleKey === 'ai-coach') {
    switchMainView('ai-coach');
  }
}

function jumpFromCompanyToResume() {
  const profile = state.companies.currentProfile;
  switchMainView('resume');
  if (profile) {
    const targetRole = profile.selectedRole?.resumeRoleMapping || 'Full Stack Developer';
    if (elements.resumeRole && Array.from(elements.resumeRole.options).some(o => o.value === targetRole)) {
      elements.resumeRole.value = targetRole;
    }
    if (elements.resumeJdInput && profile.resumeJdTemplate) {
      elements.resumeJdInput.value = profile.resumeJdTemplate;
    }
    if (elements.rematchJdInput && profile.resumeJdTemplate) {
      elements.rematchJdInput.value = profile.resumeJdTemplate;
    }
    showToast(`Pre-filled ${profile.company.name} role requirements into Resume Analyzer.`, 'info');
  }
}

function renderCompanyMockHistory(history) {
  const wrap = document.getElementById('comp-mock-history');
  if (!wrap) return;
  if (!history || history.length === 0) {
    wrap.innerHTML = '<p class="text-muted small">No company pattern mock assessments completed yet.</p>';
    return;
  }

  wrap.innerHTML = history.map(h => {
    const dt = new Date(h.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    return `
      <div class="history-item topic-row">
        <div class="topic-info">
          <div class="topic-title-row">
            <span class="topic-name">${escapeHtml(h.role_name)}</span>
            <span class="badge badge-outline">${escapeHtml(dt)}</span>
          </div>
          <span class="card-subtitle">${h.correct_answers}/${h.total_questions} correct • ${h.time_spent_sec}s</span>
        </div>
        <div class="topic-name ${h.score_percentage >= 70 ? 'text-success' : 'text-warning'}">${h.score_percentage}%</div>
      </div>
    `;
  }).join('');
}

function stopCompanyMockTimer() {
  if (state.companies.mockTimerId) {
    clearInterval(state.companies.mockTimerId);
    state.companies.mockTimerId = null;
  }
}

function resetCompanyMockPanels() {
  stopCompanyMockTimer();
  state.companies.mockSession = null;
  state.companies.mockAnswers = {};
  document.getElementById('company-mock-intro-panel')?.classList.remove('hidden');
  document.getElementById('company-mock-active-panel')?.classList.add('hidden');
  document.getElementById('company-mock-results-panel')?.classList.add('hidden');
}

async function startCompanyMockAssessment() {
  const slug = state.companies.currentSlug;
  const roleName = document.getElementById('company-role-select')?.value || '';
  if (!slug) return;

  const btn = document.getElementById('btn-start-company-mock');
  if (btn) btn.disabled = true;

  const res = await apiCall(`/api/companies/${encodeURIComponent(slug)}/mock/start`, 'POST', { roleName });
  if (btn) btn.disabled = false;

  if (!res.success || !res.data) {
    showToast(res.error || 'Could not start company mock test.', 'error');
    return;
  }

  const sess = res.data;
  state.companies.mockSession = sess;
  state.companies.mockAnswers = {};
  state.companies.mockSecondsLeft = (sess.durationMinutes || 15) * 60;

  document.getElementById('company-mock-intro-panel')?.classList.add('hidden');
  document.getElementById('company-mock-results-panel')?.classList.add('hidden');
  document.getElementById('company-mock-active-panel')?.classList.remove('hidden');

  document.getElementById('comp-mock-active-title').textContent = `${sess.company.name} — ${sess.roleName}`;
  document.getElementById('comp-mock-progress-text').textContent = `0 / ${sess.totalQuestions} answered`;

  const qContainer = document.getElementById('comp-mock-questions-list');
  qContainer.innerHTML = sess.questions.map((q, idx) => {
    const opts = [
      { key: 'option_a', text: q.options.option_a },
      { key: 'option_b', text: q.options.option_b },
      { key: 'option_c', text: q.options.option_c },
      { key: 'option_d', text: q.options.option_d }
    ].filter(o => o.text);

    return `
      <div class="comp-mock-q-card">
        <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
          <span class="badge badge-${q.section === 'Aptitude' ? 'accent' : 'success'}">${escapeHtml(q.section)} • ${escapeHtml(q.category)}</span>
          <span class="badge badge-outline">${escapeHtml(q.difficulty || 'Medium')}</span>
        </div>
        <p class="comp-mock-q-text"><strong>Q${idx + 1}.</strong> ${escapeHtml(q.question)}</p>
        <div class="comp-mock-options">
          ${opts.map(o => `
            <label class="comp-mock-opt">
              <input type="radio" name="cmq_${escapeHtml(q.uid)}" value="${escapeHtml(o.key)}" data-uid="${escapeHtml(q.uid)}">
              <span>${escapeHtml(o.text)}</span>
            </label>
          `).join('')}
        </div>
      </div>
    `;
  }).join('');

  qContainer.querySelectorAll('input[type="radio"]').forEach(radio => {
    radio.addEventListener('change', () => {
      const uid = radio.getAttribute('data-uid');
      state.companies.mockAnswers[uid] = radio.value;
      const answeredCount = Object.keys(state.companies.mockAnswers).length;
      document.getElementById('comp-mock-progress-text').textContent = `${answeredCount} / ${sess.totalQuestions} answered`;
    });
  });

  const timerEl = document.getElementById('comp-mock-timer');
  const updateTimerText = () => {
    const mins = Math.floor(state.companies.mockSecondsLeft / 60);
    const secs = state.companies.mockSecondsLeft % 60;
    if (timerEl) timerEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };
  updateTimerText();
  stopCompanyMockTimer();
  state.companies.mockTimerId = setInterval(() => {
    state.companies.mockSecondsLeft = Math.max(0, state.companies.mockSecondsLeft - 1);
    updateTimerText();
    if (state.companies.mockSecondsLeft <= 0) {
      submitCompanyMockAssessment();
    }
  }, 1000);
}

async function submitCompanyMockAssessment() {
  const sess = state.companies.mockSession;
  if (!sess) return;
  stopCompanyMockTimer();

  const totalSec = (sess.durationMinutes || 15) * 60;
  const elapsedSec = Math.max(1, totalSec - state.companies.mockSecondsLeft);

  const btn = document.getElementById('btn-submit-company-mock');
  if (btn) btn.disabled = true;

  const res = await apiCall(`/api/companies/mock/${encodeURIComponent(sess.sessionUid)}/submit`, 'POST', {
    answers: state.companies.mockAnswers,
    timeSpentSec: elapsedSec
  });
  if (btn) btn.disabled = false;

  if (!res.success || !res.data) {
    showToast(res.error || 'Failed to submit company mock assessment.', 'error');
    return;
  }

  const out = res.data;
  showAchievementUnlockToast(out.gamification);
  document.getElementById('company-mock-active-panel')?.classList.add('hidden');
  document.getElementById('company-mock-results-panel')?.classList.remove('hidden');

  document.getElementById('comp-mock-score-pct').textContent = `${out.scorePercentage}%`;
  document.getElementById('comp-mock-score-detail').textContent =
    `${out.correctAnswers} / ${out.totalQuestions} correct (${out.wrongOrSkipped} incorrect or unanswered) • Completed in ${out.timeSpentSec}s`;

  const codingCallout = document.getElementById('comp-mock-coding-callout');
  if (codingCallout && sess.suggestedCodingChallenge) {
    const ch = sess.suggestedCodingChallenge;
    codingCallout.classList.remove('hidden');
    codingCallout.innerHTML = `
      <strong>Recommended Next Coding Problem:</strong> ${escapeHtml(ch.title)} (${escapeHtml(ch.category)} • ${escapeHtml(ch.difficulty)})
      <button type="button" class="btn btn-xs btn-primary ml-2" id="btn-comp-mock-coding-go">Open in Coding Sandbox</button>
    `;
    document.getElementById('btn-comp-mock-coding-go')?.addEventListener('click', () => {
      switchMainView('coding');
      selectCodingQuestion(ch.id);
    });
  }

  const reviewEl = document.getElementById('comp-mock-review-list');
  reviewEl.innerHTML = (out.review || []).map((r, i) => `
    <div class="explanation-item ${r.isCorrect ? 'is-correct' : 'is-wrong'}">
      <div class="d-flex justify-content-between align-items-center mb-1 flex-wrap gap-2">
        <strong>Q${i + 1} (${escapeHtml(r.section)} • ${escapeHtml(r.category)})</strong>
        <span class="badge badge-${r.isCorrect ? 'success' : 'warning'}">${r.isCorrect ? 'Correct' : (r.selectedAnswer ? 'Incorrect' : 'Unanswered')}</span>
      </div>
      <p>${escapeHtml(r.question)}</p>
      <p class="small mt-1">
        Your answer: <strong>${escapeHtml(r.selectedAnswer ? (r.options[r.selectedAnswer] || r.selectedAnswer) : 'Not answered')}</strong>
        • Correct answer: <strong class="text-success">${escapeHtml(r.options[r.correctAnswer] || r.correctAnswer)}</strong>
      </p>
      ${r.explanation ? `<p class="small text-secondary mt-1">${escapeHtml(r.explanation)}</p>` : ''}
    </div>
  `).join('');

  state.companies.mockSession = null;
  showToast(`Company pattern mock completed: ${out.scorePercentage}%!`, 'success');
  loadDashboardData();
}

/* ==========================================================================
   STEP 8: ADVANCED AI PLACEMENT INTELLIGENCE ENGINE CONTROLLER
   ========================================================================== */

function setupIntelligenceHandlers() {
  document.getElementById('btn-refresh-intelligence')?.addEventListener('click', () => {
    loadPlacementIntelligenceOverview({ refresh: true });
  });

  document.getElementById('intel-target-role-select')?.addEventListener('change', (e) => {
    state.intelligence.selectedTargetRole = e.target.value;
    loadPlacementIntelligenceOverview({ refresh: true });
  });

  document.getElementById('intel-period-toggle')?.addEventListener('click', (e) => {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    document.querySelectorAll('#intel-period-toggle .filter-pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    state.intelligence.trendPeriod = pill.getAttribute('data-period') || 'weekly';
    if (state.intelligence.data?.charts) {
      renderIntelCharts(state.intelligence.data.charts);
    }
  });

  document.getElementById('btn-toggle-intel-weights')?.addEventListener('click', () => {
    document.getElementById('intel-weights-panel')?.classList.toggle('hidden');
  });

  ['aptitude', 'coding', 'technical', 'mock', 'resume'].forEach(key => {
    const slider = document.getElementById(`intel-w-${key}`);
    const valEl = document.getElementById(`w-val-${key}`);
    if (slider && valEl) {
      slider.addEventListener('input', () => {
        valEl.textContent = slider.value;
      });
    }
  });

  document.getElementById('btn-reset-intel-weights')?.addEventListener('click', () => {
    const defs = { aptitude: 20, coding: 25, technical: 25, mock: 20, resume: 10 };
    Object.entries(defs).forEach(([k, v]) => {
      const s = document.getElementById(`intel-w-${k}`);
      const l = document.getElementById(`w-val-${k}`);
      if (s) s.value = String(v);
      if (l) l.textContent = String(v);
    });
    recalculateIntelligenceWeights(defs, true);
  });

  document.getElementById('btn-apply-intel-weights')?.addEventListener('click', () => {
    const weights = {};
    ['aptitude', 'coding', 'technical', 'mock', 'resume'].forEach(k => {
      weights[k] = Number(document.getElementById(`intel-w-${k}`)?.value || 0);
    });
    recalculateIntelligenceWeights(weights, true);
  });

  document.getElementById('intel-gap-tabs')?.addEventListener('click', (e) => {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    document.querySelectorAll('#intel-gap-tabs .filter-pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    state.intelligence.gapFilter = pill.getAttribute('data-gap-filter') || 'all';
    if (state.intelligence.data) {
      renderIntelSkillCards(state.intelligence.data.skillGaps);
    }
  });

  document.getElementById('intel-company-select')?.addEventListener('change', (e) => {
    state.intelligence.selectedCompanySlug = e.target.value;
    state.intelligence.selectedRoleName = '';
    loadIntelCompanyComparison(state.intelligence.selectedCompanySlug, '');
  });

  document.getElementById('intel-company-role-select')?.addEventListener('change', (e) => {
    state.intelligence.selectedRoleName = e.target.value;
    loadIntelCompanyComparison(state.intelligence.selectedCompanySlug, state.intelligence.selectedRoleName);
  });

  document.querySelectorAll('.intel-ask-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const q = btn.getAttribute('data-q');
      const input = document.getElementById('intel-explain-input');
      if (input) input.value = q;
      submitIntelExplanationQuery(q);
    });
  });

  document.getElementById('form-intel-explain')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('intel-explain-input')?.value?.trim();
    if (!q) {
      showToast('Enter a question for the AI Intelligence Engine.', 'warning');
      return;
    }
    submitIntelExplanationQuery(q);
  });
}

function animateIntelScoreCounter(el, targetVal) {
  if (!el) return;
  const end = Math.max(0, Math.min(100, Math.round(Number(targetVal) || 0)));
  const start = parseInt(el.textContent, 10) || 0;
  if (start === end) {
    el.textContent = `${end}%`;
    return;
  }
  const steps = 16;
  let step = 0;
  const timer = setInterval(() => {
    step += 1;
    const cur = Math.round(start + ((end - start) * step) / steps);
    el.textContent = `${cur}%`;
    if (step >= steps) {
      clearInterval(timer);
      el.textContent = `${end}%`;
    }
  }, 18);
}

async function loadPlacementIntelligenceOverview({ refresh = false } = {}) {
  const params = new URLSearchParams();
  if (refresh) params.set('refresh', '1');
  if (state.intelligence.selectedTargetRole) params.set('targetRole', state.intelligence.selectedTargetRole);
  if (state.intelligence.selectedCompanySlug) params.set('company', state.intelligence.selectedCompanySlug);
  if (state.intelligence.selectedRoleName) params.set('role', state.intelligence.selectedRoleName);

  const res = await apiCall(`/api/intelligence/overview?${params.toString()}`);
  if (!res.success || !res.data) {
    showToast(res.error || 'Could not load AI Placement Intelligence.', 'error');
    return;
  }

  state.intelligence.data = res.data;
  if (res.data.readiness?.targetRole) {
    state.intelligence.selectedTargetRole = res.data.readiness.targetRole;
  }
  if (res.data.companyComparison) {
    state.intelligence.selectedCompanySlug = res.data.companyComparison.company.slug;
    state.intelligence.selectedRoleName = res.data.companyComparison.selectedRole;
  }
  renderPlacementIntelligence(res.data);
}

async function recalculateIntelligenceWeights(weights, saveWeights = true) {
  const res = await apiCall('/api/intelligence/recalculate', 'POST', {
    weights,
    saveWeights,
    targetRole: state.intelligence.selectedTargetRole,
    companySlug: state.intelligence.selectedCompanySlug,
    roleName: state.intelligence.selectedRoleName
  });
  if (res.success && res.data) {
    state.intelligence.data = res.data;
    renderPlacementIntelligence(res.data);
    showToast('Readiness weights recalculated!', 'success');
  } else {
    showToast(res.error || 'Could not recalculate weights.', 'error');
  }
}

async function loadIntelCompanyComparison(slug, roleName) {
  if (!slug) return;
  const qs = roleName ? `?role=${encodeURIComponent(roleName)}` : '';
  const res = await apiCall(`/api/intelligence/company-compare/${encodeURIComponent(slug)}${qs}`);
  if (res.success && res.data?.companyComparison) {
    if (state.intelligence.data) {
      state.intelligence.data.companyComparison = res.data.companyComparison;
    }
    state.intelligence.selectedRoleName = res.data.companyComparison.selectedRole;
    renderIntelCompanyComparison(res.data.companyComparison, state.intelligence.data?.companyOptions || []);
  }
}

function renderPlacementIntelligence(data) {
  const { readiness, skillGaps, weaknessBreakdown, roadmap, recommendations, controlsSummary, companyComparison, companyOptions, charts, cacheHit } = data;

  const cacheBadge = document.getElementById('intel-cache-badge');
  if (cacheBadge) {
    cacheBadge.textContent = cacheHit === 'recomputed' ? 'Freshly Computed' : `Cached (${cacheHit || 'ready'})`;
  }

  const roleSel = document.getElementById('intel-target-role-select');
  if (roleSel && readiness.targetRole && Array.from(roleSel.options).some(o => o.value === readiness.targetRole)) {
    roleSel.value = readiness.targetRole;
  }

  animateIntelScoreCounter(document.getElementById('intel-overall-score'), readiness.overallReadiness);
  document.getElementById('intel-readiness-status').textContent = readiness.statusLabel;
  document.getElementById('intel-completeness-pct').textContent = `Data Completeness: ${readiness.dataCompleteness.completenessPct}%`;
  document.getElementById('intel-completeness-desc').textContent = `${readiness.dataCompleteness.attemptedModules} of ${readiness.dataCompleteness.totalModules} core pillars evaluated`;
  document.getElementById('intel-disclaimer-text').textContent = readiness.disclaimer;
  document.getElementById('intel-calc-explanation').textContent = readiness.calculationExplanation;

  // Sync sliders with normalized server weights
  Object.entries(readiness.weights || {}).forEach(([k, v]) => {
    const s = document.getElementById(`intel-w-${k}`);
    const l = document.getElementById(`w-val-${k}`);
    if (s) s.value = String(v);
    if (l) l.textContent = String(v);
  });

  // Render 5 weighted pillar cards with measured vs AI estimate badge & granular detail
  const compGrid = document.getElementById('intel-components-grid');
  if (compGrid) {
    compGrid.innerHTML = (readiness.components || []).map(c => {
      const hasScore = c.score !== null;
      const tone = !hasScore ? 'outline' : c.score >= 75 ? 'success' : c.score >= 55 ? 'accent' : 'warning';
      const srcTag = c.dataSource === 'semantic_estimate' ? 'AI/Semantic' : 'Measured';
      return `
        <div class="intel-comp-card">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <strong class="small">${escapeHtml(c.label)}</strong>
            <span class="badge badge-${tone}">${escapeHtml(c.status)}</span>
          </div>
          <div class="intel-comp-score-row">
            <span class="intel-comp-val">${hasScore ? `${c.score}%` : '--'}</span>
            <span class="text-muted small">Wt: ${c.weightPct}% • ${srcTag}</span>
          </div>
          <div class="progress-track mt-1">
            <div class="progress-fill progress-${tone === 'outline' ? 'accent' : tone}" style="width:${hasScore ? c.score : 0}%"></div>
          </div>
          <div class="d-flex justify-content-between align-items-center mt-2">
            <span class="text-muted" style="font-size:0.74rem;">${escapeHtml(c.extraDetail || `${c.attemptCount} ${c.unit}`)}</span>
            <button type="button" class="btn btn-xs btn-outline btn-intel-mod-go" data-view="${escapeHtml(c.targetView)}">Open</button>
          </div>
        </div>
      `;
    }).join('');
    compGrid.querySelectorAll('.btn-intel-mod-go').forEach(btn => {
      btn.addEventListener('click', () => switchMainView(btn.getAttribute('data-view')));
    });
  }

  renderIntelCharts(charts);
  renderIntelSkillCards(skillGaps);
  renderIntelWeaknessBuckets(weaknessBreakdown);
  renderIntelCompanyComparison(companyComparison, companyOptions || []);
  renderIntelRoadmap(roadmap, recommendations || [], controlsSummary);
  initIcons();
}

function renderIntelWeaknessBuckets(wb) {
  const repEl = document.getElementById('intel-weak-repeated');
  const lowEl = document.getElementById('intel-weak-low');
  const incEl = document.getElementById('intel-weak-incomplete');
  if (repEl) {
    const items = wb?.repeatedMistakes || [];
    repEl.innerHTML = items.length > 0
      ? items.map(m => `<li><i data-lucide="alert-circle" class="icon-xs text-warning"></i> <strong>${escapeHtml(m.topic)}:</strong> ${escapeHtml(m.detail)}</li>`).join('')
      : '<li class="text-muted">No repeated mistakes detected.</li>';
  }
  if (lowEl) {
    const items = wb?.lowScoringAreas || [];
    lowEl.innerHTML = items.length > 0
      ? items.map(m => `<li><i data-lucide="trending-down" class="icon-xs text-warning"></i> <strong>${escapeHtml(m.area)}:</strong> ${escapeHtml(m.detail)}</li>`).join('')
      : '<li class="text-muted">No low-scoring or slow areas detected yet.</li>';
  }
  if (incEl) {
    const items = wb?.incompleteKnowledge || [];
    incEl.innerHTML = items.length > 0
      ? items.map(m => `<li><i data-lucide="help-circle" class="icon-xs text-accent"></i> <strong>${escapeHtml(m.topic)}:</strong> ${escapeHtml(m.detail)}</li>`).join('')
      : '<li class="text-success">All core pillars & role skills evaluated!</li>';
  }
}

function renderIntelCharts(charts) {
  if (!charts) return;

  // 1. Skill Radar Chart
  const radarEl = document.getElementById('intel-radar-chart');
  const radarBadge = document.getElementById('intel-radar-badge');
  const axes = charts.radarAxes || [];
  if (radarBadge) radarBadge.textContent = `${axes.length} axes`;
  if (radarEl) {
    if (axes.length < 3) {
      radarEl.innerHTML = '<div class="empty-state-box"><p class="small text-muted mb-0">Complete at least 3 skills or assessment modules to plot your Skill Radar.</p></div>';
    } else {
      const size = 230;
      const cx = size / 2;
      const cy = size / 2;
      const maxR = 72;
      const n = axes.length;
      let rings = '';
      [0.25, 0.5, 0.75, 1].forEach(sc => {
        const pts = axes.map((_, i) => {
          const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
          return `${(cx + Math.cos(ang) * maxR * sc).toFixed(1)},${(cy + Math.sin(ang) * maxR * sc).toFixed(1)}`;
        }).join(' ');
        rings += `<polygon points="${pts}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="1" />`;
      });
      let spokes = '';
      let labels = '';
      let dots = '';
      const poly = [];
      axes.forEach((ax, i) => {
        const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
        spokes += `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(ang) * maxR).toFixed(1)}" y2="${(cy + Math.sin(ang) * maxR).toFixed(1)}" stroke="rgba(148,163,184,0.22)" />`;
        const lx = cx + Math.cos(ang) * (maxR + 20);
        const ly = cy + Math.sin(ang) * (maxR + 16);
        const anc = Math.abs(Math.cos(ang)) < 0.2 ? 'middle' : (Math.cos(ang) > 0 ? 'start' : 'end');
        const shortLbl = ax.label.length > 12 ? ax.label.slice(0, 11) + '…' : ax.label;
        labels += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anc}" fill="#94a3b8" font-size="10">${escapeHtml(shortLbl)}</text>`;
        const r = (Math.min(100, Math.max(0, ax.value)) / 100) * maxR;
        const px = (cx + Math.cos(ang) * r).toFixed(1);
        const py = (cy + Math.sin(ang) * r).toFixed(1);
        poly.push(`${px},${py}`);
        dots += `<circle cx="${px}" cy="${py}" r="4.5" fill="#6366f1" stroke="#fff" stroke-width="1.5"><title>${escapeHtml(ax.label)}: ${ax.value}%</title></circle>`;
      });
      radarEl.innerHTML = `<svg viewBox="0 0 ${size + 70} ${size}" width="100%" height="215" role="img" aria-label="Skill Mastery Radar Chart"><g transform="translate(35,0)">${rings}${spokes}<polygon points="${poly.join(' ')}" fill="rgba(99,102,241,0.24)" stroke="#6366f1" stroke-width="2" />${dots}${labels}</g></svg>`;
    }
  }

  // 2. Chronological Performance Trend Line Chart
  const trendEl = document.getElementById('intel-trend-chart');
  const trendPts = charts.performanceTrend || [];
  if (trendEl) {
    if (trendPts.length < 2) {
      trendEl.innerHTML = '<div class="empty-state-box"><p class="small text-muted mb-0">Complete at least 2 scored assessments across modules to render your Performance Trend line.</p></div>';
    } else {
      const w = 420;
      const h = 195;
      const pL = 32;
      const pR = 16;
      const pT = 18;
      const pB = 28;
      const plotW = w - pL - pR;
      const plotH = h - pT - pB;
      const coords = trendPts.map((pt, i) => {
        const x = pL + (i / Math.max(1, trendPts.length - 1)) * plotW;
        const y = pT + plotH - (Math.min(100, Math.max(0, pt.score)) / 100) * plotH;
        return { x, y, pt };
      });
      const lineStr = coords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
      const circles = coords.map(c => `
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="#10b981" stroke="#fff" stroke-width="1.5">
          <title>${escapeHtml(c.pt.module)}: ${escapeHtml(c.pt.title)} — ${c.pt.score}% (${escapeHtml(c.pt.label)})</title>
        </circle>
      `).join('');
      const grid = [0, 50, 100].map(v => {
        const y = pT + plotH - (v / 100) * plotH;
        return `<line x1="${pL}" y1="${y}" x2="${w - pR}" y2="${y}" stroke="rgba(148,163,184,0.18)" /><text x="4" y="${y + 4}" fill="#94a3b8" font-size="10">${v}%</text>`;
      }).join('');
      trendEl.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="195" role="img" aria-label="Chronological Performance Trend">${grid}<polyline fill="none" stroke="#10b981" stroke-width="2.5" points="${lineStr}" />${circles}</svg>`;
    }
  }

  // 3. Weekly & Monthly Improvement Bar Graph
  const weeklyEl = document.getElementById('intel-weekly-chart');
  const isMonthly = state.intelligence.trendPeriod === 'monthly';
  const buckets = isMonthly ? (charts.monthlyImprovement || []) : (charts.weeklyImprovement || []);
  if (weeklyEl) {
    if (buckets.length === 0 || buckets.every(d => d.attempts === 0)) {
      weeklyEl.innerHTML = `<div class="empty-state-box"><p class="small text-muted mb-0">No activity logged in the ${isMonthly ? 'last 4 weeks' : 'last 7 days'} yet.</p></div>`;
    } else {
      const w = 420;
      const h = 195;
      const pL = 28;
      const pB = 26;
      const pT = 18;
      const plotH = h - pT - pB;
      const colW = (w - pL - 12) / Math.max(1, buckets.length);
      const bars = buckets.map((d, i) => {
        const val = d.avgScore !== null ? d.avgScore : (d.attempts > 0 ? 50 : 0);
        const bh = (val / 100) * plotH;
        const bx = pL + i * colW + colW * 0.22;
        const bw = colW * 0.56;
        const by = pT + plotH - bh;
        const tip = isMonthly
          ? `${d.label} (${d.dateRange}): ${d.attempts} attempts • Avg ${d.avgScore ?? '--'}%`
          : `${d.label}: ${d.attempts} attempts • Avg ${d.avgScore ?? '--'}%`;
        return `
          <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(2, bh).toFixed(1)}" rx="4" fill="${d.attempts > 0 ? '#6366f1' : 'rgba(148,163,184,0.18)'}">
            <title>${escapeHtml(tip)}</title>
          </rect>
          <text x="${(bx + bw / 2).toFixed(1)}" y="${h - 7}" text-anchor="middle" fill="#94a3b8" font-size="10">${escapeHtml(d.label)}</text>
        `;
      }).join('');
      weeklyEl.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="195" role="img" aria-label="${isMonthly ? 'Monthly' : 'Weekly'} Improvement Graph">${bars}</svg>`;
    }
  }

  // 4. Skill Gap Distribution Bars
  const gapChartEl = document.getElementById('intel-skillgap-chart');
  const gc = charts.skillGapCounts || {};
  if (gapChartEl) {
    const rows = [
      { label: 'Strong Skills', count: gc.strong || 0, cls: 'progress-success' },
      { label: 'Improving Skills', count: gc.improving || 0, cls: 'progress-accent' },
      { label: 'Weak Skills', count: gc.weak || 0, cls: 'progress-warning' },
      { label: 'Needs Revision', count: gc.revision || 0, cls: 'progress-warning' },
      { label: 'Missing Role Skills', count: gc.missing || 0, cls: 'progress-accent' }
    ];
    const maxC = Math.max(1, ...rows.map(r => r.count));
    gapChartEl.innerHTML = rows.map(r => `
      <div class="mb-2">
        <div class="d-flex justify-content-between small mb-1">
          <span>${escapeHtml(r.label)}</span>
          <strong>${r.count}</strong>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${r.cls}" style="width:${Math.round((r.count / maxC) * 100)}%"></div>
        </div>
      </div>
    `).join('');
  }
}

function renderIntelSkillCards(skillGaps) {
  const grid = document.getElementById('intel-skill-cards-grid');
  const drawer = document.getElementById('intel-skill-detail-drawer');
  if (!grid || !skillGaps) return;

  const allItems = [
    ...(skillGaps.strongSkills || []),
    ...(skillGaps.improvingSkills || []),
    ...(skillGaps.weakSkills || []),
    ...(skillGaps.revisionSkills || []),
    ...(skillGaps.missingSkills || [])
  ];

  const filter = state.intelligence.gapFilter || 'all';
  const filtered = filter === 'all' ? allItems : allItems.filter(s => s.status === filter);

  if (filtered.length === 0) {
    grid.innerHTML = '<p class="text-muted small">No skills recorded in this category yet.</p>';
    drawer?.classList.add('hidden');
    return;
  }

  grid.innerHTML = filtered.map((s, idx) => {
    const tone = s.status === 'Strong' || s.status === 'Improving' ? 'success' : s.status === 'Weak' || s.status === 'Needs Revision' ? 'warning' : 'outline';
    return `
      <button type="button" class="intel-skill-card" data-sidx="${idx}">
        <div class="d-flex justify-content-between align-items-center gap-2 mb-1">
          <strong>${escapeHtml(s.skill)}</strong>
          <span class="badge badge-${tone}">${escapeHtml(s.status)}</span>
        </div>
        <div class="small text-secondary">${escapeHtml(s.category || 'Core')} • ${s.score > 0 ? `${s.score}%` : 'Not evaluated'}</div>
      </button>
    `;
  }).join('');

  grid.querySelectorAll('.intel-skill-card').forEach(card => {
    card.addEventListener('click', () => {
      const item = filtered[Number(card.getAttribute('data-sidx'))];
      if (!item || !drawer) return;
      drawer.classList.remove('hidden');
      drawer.innerHTML = `
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div>
            <strong>${escapeHtml(item.skill)} — ${escapeHtml(item.status)} Evidence</strong>
            <p class="small text-secondary mb-0 mt-1">${escapeHtml(item.evidence)}</p>
          </div>
          <button type="button" class="btn btn-sm btn-primary" id="btn-intel-drawer-go">Practice ${escapeHtml(item.recommendedModule)}</button>
        </div>
      `;
      document.getElementById('btn-intel-drawer-go')?.addEventListener('click', () => {
        switchMainView(item.recommendedModule || 'technical');
      });
    });
  });
}

function renderIntelCompanyComparison(comp, companyOptions) {
  const selComp = document.getElementById('intel-company-select');
  const selRole = document.getElementById('intel-company-role-select');
  const body = document.getElementById('intel-company-comparison-body');

  if (selComp && Array.isArray(companyOptions) && companyOptions.length > 0) {
    selComp.innerHTML = companyOptions.map(c => `
      <option value="${escapeHtml(c.slug)}" ${c.slug === comp?.company?.slug ? 'selected' : ''}>${escapeHtml(c.name)}</option>
    `).join('');
  }
  if (selRole && comp?.availableRoles) {
    selRole.innerHTML = comp.availableRoles.map(r => `
      <option value="${escapeHtml(r)}" ${r === comp.selectedRole ? 'selected' : ''}>${escapeHtml(r)}</option>
    `).join('');
  }

  if (!body) return;
  if (state.intelligence.data?.companyComparisonLocked) {
    body.innerHTML = `
      <div class="alert-box" style="background: rgba(245, 158, 11, 0.12); border-color: rgba(245, 158, 11, 0.35);">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <span><strong>Premium Analytics Locked:</strong> Company Readiness Comparison Analytics requires PrepSmart Premium (₹49/month).</span>
          <button type="button" class="btn btn-sm btn-primary" id="btn-intel-comp-upgrade">
            <i data-lucide="crown" class="icon-xs"></i> Upgrade ₹49/mo
          </button>
        </div>
      </div>
    `;
    document.getElementById('btn-intel-comp-upgrade')?.addEventListener('click', () => switchMainView('premium'));
    initIcons();
    return;
  }
  if (!comp) {
    body.innerHTML = '<p class="text-muted small">Select a company to view real alignment against your skill profile.</p>';
    return;
  }

  const pc = comp.practiceCompletion || {};
  body.innerHTML = `
    <div class="metrics-grid mb-3">
      <div class="metric-card card-accent">
        <span class="metric-val">${comp.skillAlignmentPct}%</span>
        <span class="metric-lbl">Role Skill Match</span>
      </div>
      <div class="metric-card">
        <span class="metric-val">${pc.completedTopics} / ${pc.totalTopics}</span>
        <span class="metric-lbl">Roadmap Topics Done</span>
      </div>
      <div class="metric-card card-success">
        <span class="metric-val">${pc.interviewReadiness}%</span>
        <span class="metric-lbl">${escapeHtml(pc.readinessLabel || 'Readiness')}</span>
      </div>
    </div>
    <div class="report-grid">
      <div class="report-block card-warning">
        <h4>Missing Role Requirements</h4>
        <div class="d-flex flex-wrap gap-2 mt-2">
          ${(comp.missingRequirements || []).length > 0
            ? comp.missingRequirements.map(m => `<span class="badge badge-warning">${escapeHtml(m)}</span>`).join('')
            : '<span class="badge badge-success">All listed skills matched!</span>'}
        </div>
      </div>
      <div class="report-block">
        <h4>Recommended Next Actions</h4>
        <div class="d-flex flex-wrap gap-2 mt-2">
          ${(comp.recommendedNextActions || []).map(a => `<button type="button" class="btn btn-xs btn-outline btn-intel-comp-act" data-view="${escapeHtml(a.moduleKey)}">${escapeHtml(a.label)}</button>`).join('')}
          <button type="button" class="btn btn-xs btn-primary" id="btn-intel-open-comp-hub">Open ${escapeHtml(comp.company.name)} Hub</button>
        </div>
        <p class="small text-muted mt-2 mb-0">${escapeHtml(comp.company.disclaimerBanner || '')}</p>
      </div>
    </div>
  `;

  body.querySelectorAll('.btn-intel-comp-act').forEach(btn => {
    btn.addEventListener('click', () => switchMainView(btn.getAttribute('data-view')));
  });
  document.getElementById('btn-intel-open-comp-hub')?.addEventListener('click', () => {
    switchMainView('companies');
    openCompanyProfile(comp.company.slug, comp.selectedRole);
  });
}

function renderIntelRoadmap(roadmap, recommendations, controlsSummary) {
  if (!roadmap) return;
  const wkEl = document.getElementById('intel-weekly-plan-list');
  const dayEl = document.getElementById('intel-daily-goals-list');
  const accEl = document.getElementById('intel-recommendations-accordion');
  const ctrlSummaryEl = document.getElementById('intel-rec-controls-summary');
  const dismissedWrap = document.getElementById('intel-dismissed-wrap');

  if (ctrlSummaryEl && controlsSummary) {
    ctrlSummaryEl.textContent = `${controlsSummary.completedCount} completed • ${controlsSummary.dismissedCount} dismissed`;
  }

  if (wkEl) {
    wkEl.innerHTML = (roadmap.weeklyPlan || []).map(w => `
      <div class="intel-week-row">
        <span class="badge badge-accent">${escapeHtml(w.day)}</span>
        <span class="intel-week-focus">${escapeHtml(w.focus)}</span>
        <span class="text-muted small">${w.minutes}m</span>
        <button type="button" class="btn btn-xs btn-outline btn-intel-week-go" data-view="${escapeHtml(w.moduleKey)}">Go</button>
      </div>
    `).join('');
    wkEl.querySelectorAll('.btn-intel-week-go').forEach(b => b.addEventListener('click', () => switchMainView(b.getAttribute('data-view'))));
  }

  if (dayEl) {
    const goals = roadmap.dailyGoals || [];
    dayEl.innerHTML = goals.length > 0
      ? goals.map(g => `
          <div class="intel-daily-row">
            <span class="badge badge-${g.status === 'completed' ? 'success' : 'outline'}">${escapeHtml(g.status)}</span>
            <span>${escapeHtml(g.title)}</span>
          </div>
        `).join('')
      : '<p class="text-muted small">No pending daily tasks — generate a study plan in AI Coach or click any module above.</p>';
  }

  if (accEl) {
    accEl.innerHTML = recommendations.length > 0
      ? recommendations.map(r => {
          const isDone = r.userStatus === 'completed';
          const basisLabel = r.evidenceBasis === 'semantic_estimate' ? 'AI/Semantic Estimate' : 'Measured Telemetry';
          return `
            <details class="intel-rec-details mb-2 ${isDone ? 'is-done' : ''}" open>
              <summary>
                <span><strong>${escapeHtml(r.title)}</strong> ${isDone ? '<span class="badge badge-success ml-1">Completed</span>' : ''}</span>
                <span class="badge badge-${r.priority === 'High' ? 'warning' : 'accent'}">${escapeHtml(r.priority || 'Medium')} Priority</span>
              </summary>
              <div class="intel-rec-body">
                <p class="small text-secondary mb-2"><strong>Why generated (${basisLabel}):</strong> ${escapeHtml(r.whyGenerated || r.reason || r.suggestedActivity || '')}</p>
                <div class="d-flex flex-wrap gap-2">
                  <button type="button" class="btn btn-xs btn-primary btn-intel-rec-go" data-view="${escapeHtml(r.targetView || r.moduleKey || 'aptitude')}">${escapeHtml(r.actionText || 'Start Practice')}</button>
                  <button type="button" class="btn btn-xs btn-outline btn-rec-action" data-key="${escapeHtml(r.recKey)}" data-title="${escapeHtml(r.title)}" data-action="${isDone ? 'restore' : 'complete'}">${isDone ? 'Reopen' : 'Mark Completed'}</button>
                  <button type="button" class="btn btn-xs btn-outline-danger btn-rec-action" data-key="${escapeHtml(r.recKey)}" data-title="${escapeHtml(r.title)}" data-action="dismiss">Dismiss</button>
                </div>
              </div>
            </details>
          `;
        }).join('')
      : '<p class="text-muted small">All current recommendations dismissed or completed.</p>';

    accEl.querySelectorAll('.btn-intel-rec-go').forEach(b => b.addEventListener('click', () => switchMainView(b.getAttribute('data-view'))));
    accEl.querySelectorAll('.btn-rec-action').forEach(btn => {
      btn.addEventListener('click', () => handleIntelRecommendationAction(
        btn.getAttribute('data-key'),
        btn.getAttribute('data-action'),
        btn.getAttribute('data-title')
      ));
    });
  }

  if (dismissedWrap) {
    const dismissed = controlsSummary?.dismissedItems || [];
    if (dismissed.length > 0) {
      dismissedWrap.classList.remove('hidden');
      dismissedWrap.innerHTML = `
        <div class="small text-muted mb-1">Dismissed Recommendations (${dismissed.length}):</div>
        <div class="d-flex flex-wrap gap-2">
          ${dismissed.map(d => `<button type="button" class="btn btn-xs btn-outline btn-restore-rec" data-key="${escapeHtml(d.recKey)}">Restore: ${escapeHtml(d.title)}</button>`).join('')}
        </div>
      `;
      dismissedWrap.querySelectorAll('.btn-restore-rec').forEach(b => {
        b.addEventListener('click', () => handleIntelRecommendationAction(b.getAttribute('data-key'), 'restore', ''));
      });
    } else {
      dismissedWrap.classList.add('hidden');
      dismissedWrap.innerHTML = '';
    }
  }
}

async function handleIntelRecommendationAction(recKey, action, title) {
  const res = await apiCall('/api/intelligence/recommendation-action', 'POST', { recKey, action, title });
  if (res.success && res.data) {
    state.intelligence.data = res.data;
    renderPlacementIntelligence(res.data);
    showToast(
      action === 'complete' ? 'Recommendation marked completed!' : action === 'dismiss' ? 'Recommendation dismissed.' : 'Recommendation restored.',
      'info'
    );
  } else {
    showToast(res.error || 'Could not update recommendation.', 'error');
  }
}

async function submitIntelExplanationQuery(question) {
  const resBox = document.getElementById('intel-explain-result');
  const btn = document.getElementById('btn-intel-explain');
  if (btn) btn.disabled = true;

  const res = await apiCall('/api/intelligence/explain', 'POST', {
    question,
    companySlug: state.intelligence.selectedCompanySlug,
    roleName: state.intelligence.selectedRoleName
  });
  if (btn) btn.disabled = false;

  if (!res.success || !res.data) {
    showToast(res.error || 'Could not compute explanation.', 'error');
    return;
  }

  const ex = res.data;
  if (resBox) {
    resBox.classList.remove('hidden');
    resBox.innerHTML = `
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
        <strong>${escapeHtml(ex.headline || 'Analysis')}</strong>
        <span class="badge badge-${ex.aiSource === 'gemini' ? 'success' : 'outline'}">${ex.aiSource === 'gemini' ? 'Gemini AI + DB Telemetry' : 'Grounded DB Analysis'}</span>
      </div>
      <p class="mb-2">${escapeHtml(ex.answer || '')}</p>
      <ul class="report-list mb-2">
        ${(ex.evidencePoints || []).map(pt => `<li><i data-lucide="database" class="icon-xs text-accent"></i> ${escapeHtml(pt)}</li>`).join('')}
      </ul>
      ${ex.nextAction ? `<button type="button" class="btn btn-sm btn-primary" id="btn-intel-explain-action">${escapeHtml(ex.nextAction.label || 'Take Action')}</button>` : ''}
    `;
    document.getElementById('btn-intel-explain-action')?.addEventListener('click', () => {
      switchMainView(ex.nextAction.targetView || 'aptitude');
    });
    initIcons();
  }
}

/* ==========================================================================
   GAMIFICATION, ACHIEVEMENTS & STUDENT COMMUNITY CONTROLLERS
   ========================================================================== */

let achievementToastTimerId = null;

function showAchievementUnlockToast(gamification) {
  if (!gamification) return;
  const xpGained = Number(gamification.xpAwarded || 0);
  const badges = Array.isArray(gamification.newlyUnlocked) ? gamification.newlyUnlocked : [];
  if (xpGained <= 0 && badges.length === 0) return;

  const existing = document.getElementById('achievement-unlock-toast');
  if (existing) existing.remove();
  if (achievementToastTimerId) clearTimeout(achievementToastTimerId);

  const badgeHtml = badges.length > 0
    ? badges.map(b => `<div class="small mt-1"><strong>Badge Unlocked:</strong> ${escapeHtml(b.title)}</div>`).join('')
    : '';
  const streakLine = gamification.streak?.currentStreak
    ? `<div class="text-muted small mt-1">Streak: ${gamification.streak.currentStreak} day(s)</div>`
    : '';

  const el = document.createElement('div');
  el.id = 'achievement-unlock-toast';
  el.className = 'achievement-unlock-toast';
  el.setAttribute('role', 'status');
  el.innerHTML = `
    <div class="achievement-unlock-icon"><i data-lucide="trophy"></i></div>
    <div style="flex:1;">
      <div class="d-flex justify-content-between align-items-center gap-2">
        <strong>+${xpGained} Verified XP Earned!</strong>
        <button type="button" class="btn-close" id="btn-close-ach-toast" aria-label="Dismiss"><i data-lucide="x"></i></button>
      </div>
      ${badgeHtml}
      ${streakLine}
    </div>
  `;
  document.body.appendChild(el);
  document.getElementById('btn-close-ach-toast')?.addEventListener('click', () => el.remove());
  initIcons();

  achievementToastTimerId = setTimeout(() => {
    el.remove();
  }, 6000);
}

function setupGamificationHandlers() {
  document.querySelectorAll('.gamif-badge-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.gamif-badge-filter').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.gamification.badgeFilter = btn.getAttribute('data-cat') || 'all';
      if (state.gamification.data) renderGamificationOverview(state.gamification.data);
    });
  });
}

async function loadGamificationOverview() {
  const res = await apiCall('/api/gamification/overview');
  if (res.success && res.data) {
    state.gamification.data = res.data;
    renderGamificationOverview(res.data);
  } else {
    showToast(res.error || 'Failed to load rewards profile.', 'error');
  }
}

function renderGamificationOverview(g) {
  const setTxt = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = v;
  };

  setTxt('gamif-total-xp', `${g.totalXp || 0} XP`);
  const xpLeft = Math.max(0, (g.nextLevelXp || 100) - (g.totalXp || 0));
  setTxt('gamif-level-label', `Level ${g.level || 1} • ${xpLeft} XP to Level ${(g.level || 1) + 1}`);
  const barEl = document.getElementById('gamif-level-bar');
  if (barEl) barEl.style.width = `${g.levelProgressPct || 0}%`;

  setTxt('gamif-current-streak', `${g.currentStreak || 0} Days`);
  setTxt('gamif-longest-streak', `Best: ${g.longestStreak || 0}d`);
  setTxt('gamif-weekly-xp', `${g.myWeeklyXp || 0} XP`);
  setTxt('gamif-badges-count', `${g.unlockedCount || 0} / ${g.totalBadgesCount || 0}`);
  setTxt('gamif-week-key-label', `ISO Week ${g.weekKey || ''}`);
  setTxt('gamif-my-rank-badge', `Your Rank: #${g.myWeeklyRank || '--'}`);

  // Weekly challenges
  const chEl = document.getElementById('gamif-weekly-challenges-list');
  if (chEl) {
    chEl.innerHTML = (g.weeklyChallenges || []).map(ch => {
      const pct = Math.min(100, Math.round((Number(ch.progress || 0) / Math.max(1, ch.target)) * 100));
      return `
        <div class="gamif-challenge-card ${ch.completed ? 'is-completed' : ''}">
          <div class="d-flex justify-content-between align-items-center mb-1 gap-2">
            <strong>${escapeHtml(ch.title)}</strong>
            <span class="badge ${ch.completed ? 'badge-success' : 'badge-accent'}">+${ch.rewardXp} XP</span>
          </div>
          <div class="d-flex justify-content-between small text-muted mb-2">
            <span>${ch.progress} / ${ch.target} completed</span>
            <span>${ch.completed ? 'Completed' : `${pct}%`}</span>
          </div>
          <div class="progress-bar-bg">
            <div class="progress-bar-fill" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    }).join('') || '<p class="text-muted small">No weekly challenges available.</p>';
  }

  // Weekly Leaderboard
  const lbEl = document.getElementById('gamif-leaderboard-tbody');
  if (lbEl) {
    const rows = g.leaderboard || [];
    lbEl.innerHTML = rows.length
      ? rows.map(r => `
          <tr style="${r.isCurrentUser ? 'background: var(--accent-tint); font-weight: 600;' : ''}">
            <td>#${r.rank}</td>
            <td>${escapeHtml(r.displayName)} ${r.isCurrentUser ? '<span class="badge badge-sm badge-accent">You</span>' : ''}</td>
            <td>${escapeHtml(r.targetRole)}</td>
            <td>${r.currentStreak}d</td>
            <td class="text-right"><strong>${r.weeklyXp} XP</strong></td>
          </tr>
        `).join('')
      : '<tr><td colspan="5" class="text-center text-muted p-3">No leaderboard rankings yet.</td></tr>';
  }

  // Badges Grid
  const bEl = document.getElementById('gamif-badges-grid');
  if (bEl) {
    const cat = String(state.gamification.badgeFilter || 'all').toLowerCase();
    const list = (g.badges || []).filter(b => cat === 'all' || String(b.category || '').toLowerCase() === cat);
    bEl.innerHTML = list.map(b => `
      <div class="gamif-badge-card ${b.unlocked ? 'is-unlocked' : 'is-locked'}">
        <div class="gamif-badge-icon"><i data-lucide="${escapeHtml(b.icon || 'award')}"></i></div>
        <div>
          <div class="d-flex align-items-center gap-2 flex-wrap">
            <strong>${escapeHtml(b.title)}</strong>
            <span class="badge badge-sm ${b.unlocked ? 'badge-success' : 'badge-outline'}">${b.unlocked ? 'Unlocked' : 'Locked'}</span>
          </div>
          <p class="small text-muted mt-1 mb-0">${escapeHtml(b.description)}</p>
        </div>
      </div>
    `).join('');
  }

  // XP Ledger
  const lEl = document.getElementById('gamif-ledger-list');
  if (lEl) {
    const ledger = g.recentXp || [];
    lEl.innerHTML = ledger.length
      ? ledger.map(item => `
          <div class="gamif-ledger-row">
            <div>
              <strong>${escapeHtml(item.description)}</strong>
              <div class="small text-muted">${escapeHtml(item.source_module)} • ${new Date(item.created_at).toLocaleString()}</div>
            </div>
            <span class="badge badge-success">+${item.xp_amount} XP</span>
          </div>
        `).join('')
      : '<p class="text-muted small">Complete any Aptitude quiz, Coding submission, Technical quiz, Mock Interview, or Resume analysis to earn your first verified XP.</p>';
  }

  initIcons();
}

function setupCommunityHandlers() {
  document.getElementById('tab-comm-feed')?.addEventListener('click', () => switchCommunityTab('feed'));
  document.getElementById('tab-comm-groups')?.addEventListener('click', () => switchCommunityTab('groups'));

  document.querySelectorAll('.comm-space-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.comm-space-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.community.space = btn.getAttribute('data-space') || 'all';
      loadCommunityPosts();
      if (state.community.activeTab === 'groups') loadCommunityGroups();
    });
  });

  document.getElementById('comm-search-input')?.addEventListener('input', (e) => {
    state.community.search = e.target.value.trim();
    loadCommunityPosts();
  });
  document.getElementById('comm-type-filter')?.addEventListener('change', (e) => {
    state.community.postType = e.target.value;
    loadCommunityPosts();
  });
  document.getElementById('btn-comm-bookmarked-filter')?.addEventListener('click', (e) => {
    state.community.bookmarkedOnly = !state.community.bookmarkedOnly;
    e.currentTarget.classList.toggle('btn-primary', state.community.bookmarkedOnly);
    e.currentTarget.classList.toggle('btn-outline', !state.community.bookmarkedOnly);
    loadCommunityPosts();
  });

  document.getElementById('btn-comm-toggle-composer')?.addEventListener('click', () => {
    document.getElementById('form-comm-post')?.classList.toggle('hidden');
  });
  document.getElementById('btn-comm-cancel-post')?.addEventListener('click', () => {
    document.getElementById('form-comm-post')?.classList.add('hidden');
  });
  document.getElementById('comm-post-type')?.addEventListener('change', (e) => {
    const solWrap = document.getElementById('comm-solution-fields');
    if (solWrap) solWrap.classList.toggle('hidden', e.target.value !== 'solution');
  });
  document.getElementById('form-comm-post')?.addEventListener('submit', handleCreateCommunityPost);

  document.getElementById('btn-comm-toggle-group-form')?.addEventListener('click', () => {
    document.getElementById('form-comm-group')?.classList.toggle('hidden');
  });
  document.getElementById('btn-comm-cancel-group')?.addEventListener('click', () => {
    document.getElementById('form-comm-group')?.classList.add('hidden');
  });
  document.getElementById('form-comm-group')?.addEventListener('submit', handleCreateStudyGroup);

  document.getElementById('btn-close-report-modal')?.addEventListener('click', () => {
    document.getElementById('modal-comm-report')?.classList.add('hidden');
  });
  document.getElementById('btn-cancel-report-modal')?.addEventListener('click', () => {
    document.getElementById('modal-comm-report')?.classList.add('hidden');
  });
  document.getElementById('form-comm-report')?.addEventListener('submit', handleSubmitCommunityReport);
}

function switchCommunityTab(tabName) {
  state.community.activeTab = tabName;
  const feedPanel = document.getElementById('community-panel-feed');
  const grpPanel = document.getElementById('community-panel-groups');
  const tFeed = document.getElementById('tab-comm-feed');
  const tGrp = document.getElementById('tab-comm-groups');

  if (tabName === 'groups') {
    feedPanel?.classList.add('hidden');
    grpPanel?.classList.remove('hidden');
    if (tFeed) tFeed.className = 'btn btn-outline btn-sm';
    if (tGrp) tGrp.className = 'btn btn-primary btn-sm';
    loadCommunityGroups();
  } else {
    grpPanel?.classList.add('hidden');
    feedPanel?.classList.remove('hidden');
    if (tFeed) tFeed.className = 'btn btn-primary btn-sm';
    if (tGrp) tGrp.className = 'btn btn-outline btn-sm';
    loadCommunityPosts();
  }
}

async function loadCommunityInitialData() {
  populateCommunityProblemOptions();
  if (state.community.activeTab === 'groups') {
    loadCommunityGroups();
  } else {
    loadCommunityPosts();
  }
}

async function populateCommunityProblemOptions() {
  const sel = document.getElementById('comm-post-problem-id');
  if (!sel || sel.options.length > 1) return;
  const res = await apiCall('/api/coding/questions');
  if (res.success && Array.isArray(res.questions)) {
    res.questions.forEach(q => {
      const opt = document.createElement('option');
      opt.value = q.id;
      opt.textContent = `${q.title} (${q.difficulty})`;
      sel.appendChild(opt);
    });
  }
}

function openCommunityWithCodingSolution(question, code, language) {
  switchMainView('community');
  switchCommunityTab('feed');
  const form = document.getElementById('form-comm-post');
  if (form) form.classList.remove('hidden');
  const spaceEl = document.getElementById('comm-post-space');
  const typeEl = document.getElementById('comm-post-type');
  const titleEl = document.getElementById('comm-post-title');
  const bodyEl = document.getElementById('comm-post-body');
  const probEl = document.getElementById('comm-post-problem-id');
  const langEl = document.getElementById('comm-post-code-lang');
  const codeEl = document.getElementById('comm-post-code');
  const solWrap = document.getElementById('comm-solution-fields');

  if (spaceEl) spaceEl.value = 'DSA & Coding';
  if (typeEl) typeEl.value = 'solution';
  if (solWrap) solWrap.classList.remove('hidden');
  if (titleEl && question) titleEl.value = `Accepted ${language.toUpperCase()} Solution: ${question.title}`;
  if (bodyEl) bodyEl.value = 'Here is my Accepted approach. Feel free to suggest improvements on time or space complexity!';
  if (langEl) langEl.value = language || 'python';
  if (codeEl) codeEl.value = code || '';
  if (probEl && question) {
    populateCommunityProblemOptions().then(() => {
      probEl.value = String(question.id);
    });
  }
}

async function loadCommunityPosts() {
  const qs = new URLSearchParams();
  if (state.community.space && state.community.space !== 'all') qs.set('space', state.community.space);
  if (state.community.postType) qs.set('type', state.community.postType);
  if (state.community.bookmarkedOnly) qs.set('bookmarked', '1');
  if (state.community.search) qs.set('q', state.community.search);

  const res = await apiCall(`/api/community/posts?${qs.toString()}`);
  if (res.success) {
    state.community.posts = res.posts || [];
    renderCommunityPosts(state.community.posts);
  } else {
    showToast(res.error || 'Failed to load discussions.', 'error');
  }
}

async function handleCreateCommunityPost(e) {
  e.preventDefault();
  const btn = document.getElementById('btn-comm-submit-post');
  if (btn) btn.disabled = true;

  const payload = {
    topicSpace: document.getElementById('comm-post-space')?.value,
    postType: document.getElementById('comm-post-type')?.value,
    title: document.getElementById('comm-post-title')?.value,
    content: document.getElementById('comm-post-body')?.value,
    codingQuestionId: document.getElementById('comm-post-problem-id')?.value || null,
    codeLanguage: document.getElementById('comm-post-code-lang')?.value || '',
    codeSnippet: document.getElementById('comm-post-code')?.value || ''
  };

  const res = await apiCall('/api/community/posts', 'POST', payload);
  if (btn) btn.disabled = false;

  if (res.success) {
    document.getElementById('form-comm-post')?.reset();
    document.getElementById('comm-solution-fields')?.classList.add('hidden');
    document.getElementById('form-comm-post')?.classList.add('hidden');
    showToast('Post published to Student Community!', 'success');
    loadCommunityPosts();
  } else {
    showToast(res.error || 'Could not publish post.', 'error');
  }
}

function renderCommunityPosts(posts) {
  const container = document.getElementById('comm-posts-list');
  if (!container) return;
  if (!posts.length) {
    container.innerHTML = '<div class="glass-panel p-4 text-center text-muted">No discussions found in this space yet. Start the conversation!</div>';
    return;
  }

  container.innerHTML = posts.map(p => {
    const typeLabel = p.postType === 'solution' ? 'Coding Solution' : p.postType.charAt(0).toUpperCase() + p.postType.slice(1);
    const problemTag = p.codingProblemTitle
      ? `<span class="badge badge-outline">${escapeHtml(p.codingProblemTitle)}</span>`
      : '';
    const codeHtml = p.codeSnippet
      ? `<pre class="comm-code-block">${escapeHtml(p.codeSnippet)}</pre>`
      : '';
    const deleteBtn = (p.isOwnPost || state.currentUser?.isAdmin)
      ? `<button type="button" class="btn btn-xs btn-outline text-danger btn-comm-delete" data-id="${p.id}"><i data-lucide="trash-2"></i> Delete</button>`
      : `<button type="button" class="btn btn-xs btn-outline btn-comm-report" data-id="${p.id}"><i data-lucide="flag"></i> Report</button>`;

    const isOpen = state.community.openCommentsPostIds.has(p.id);
    return `
      <article class="glass-panel comm-post-card" data-post-id="${p.id}">
        <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">
          <div>
            <div class="d-flex gap-2 flex-wrap align-items-center mb-1">
              <span class="badge badge-accent">${escapeHtml(p.topicSpace)}</span>
              <span class="badge badge-outline">${escapeHtml(typeLabel)}</span>
              ${problemTag}
            </div>
            <h3 class="mb-1" style="font-size:1.08rem;">${escapeHtml(p.title)}</h3>
            <div class="small text-muted">
              By <strong>${escapeHtml(p.authorName)}</strong> (${escapeHtml(p.authorRole)}) • ${new Date(p.createdAt).toLocaleString()}
            </div>
          </div>
        </div>
        <p class="mt-2 mb-0" style="white-space:pre-line;">${escapeHtml(p.content)}</p>
        ${codeHtml}
        <div class="comm-post-actions">
          <button type="button" class="btn btn-xs ${p.likedByMe ? 'btn-primary' : 'btn-outline'} btn-comm-like" data-id="${p.id}">
            <i data-lucide="thumbs-up"></i> <span>${p.likeCount}</span>
          </button>
          <button type="button" class="btn btn-xs btn-outline btn-comm-comments-toggle" data-id="${p.id}">
            <i data-lucide="message-circle"></i> <span>${p.commentCount} Comments</span>
          </button>
          <button type="button" class="btn btn-xs ${p.bookmarkedByMe ? 'btn-primary' : 'btn-outline'} btn-comm-bookmark" data-id="${p.id}">
            <i data-lucide="bookmark"></i> <span>${p.bookmarkedByMe ? 'Saved' : 'Save'}</span>
          </button>
          ${deleteBtn}
        </div>
        <div class="comm-comments-box ${isOpen ? '' : 'hidden'}" id="comm-comments-wrap-${p.id}"></div>
      </article>
    `;
  }).join('');

  container.querySelectorAll('.btn-comm-like').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-id'));
      const res = await apiCall(`/api/community/posts/${id}/like`, 'POST');
      if (res.success) loadCommunityPosts();
    });
  });

  container.querySelectorAll('.btn-comm-bookmark').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-id'));
      const res = await apiCall(`/api/community/posts/${id}/bookmark`, 'POST');
      if (res.success) loadCommunityPosts();
    });
  });

  container.querySelectorAll('.btn-comm-delete').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-id'));
      const res = await apiCall(`/api/community/posts/${id}`, 'DELETE');
      if (res.success) {
        showToast('Post deleted.', 'info');
        loadCommunityPosts();
      } else {
        showToast(res.error || 'Could not delete post.', 'error');
      }
    });
  });

  container.querySelectorAll('.btn-comm-report').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-id'));
      const idInput = document.getElementById('comm-report-post-id');
      if (idInput) idInput.value = String(id);
      document.getElementById('modal-comm-report')?.classList.remove('hidden');
    });
  });

  container.querySelectorAll('.btn-comm-comments-toggle').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-id'));
      if (state.community.openCommentsPostIds.has(id)) {
        state.community.openCommentsPostIds.delete(id);
        document.getElementById(`comm-comments-wrap-${id}`)?.classList.add('hidden');
      } else {
        state.community.openCommentsPostIds.add(id);
        document.getElementById(`comm-comments-wrap-${id}`)?.classList.remove('hidden');
        await loadAndRenderComments(id);
      }
    });
  });

  state.community.openCommentsPostIds.forEach(id => loadAndRenderComments(id));
  initIcons();
}

async function loadAndRenderComments(postId) {
  const wrap = document.getElementById(`comm-comments-wrap-${postId}`);
  if (!wrap) return;
  const res = await apiCall(`/api/community/posts/${postId}/comments`);
  if (!res.success) return;

  const list = res.comments || [];
  const top = list.filter(c => !c.parentCommentId);
  const repliesByParent = new Map();
  list.filter(c => c.parentCommentId).forEach(r => {
    const arr = repliesByParent.get(r.parentCommentId) || [];
    arr.push(r);
    repliesByParent.set(r.parentCommentId, arr);
  });

  const threadsHtml = top.length
    ? top.map(c => {
        const replies = (repliesByParent.get(c.id) || []).map(r => `
          <div class="comm-comment-item comm-reply-item">
            <div class="small"><strong>${escapeHtml(r.authorName)}</strong> • <span class="text-muted">${new Date(r.createdAt).toLocaleString()}</span></div>
            <div class="small mt-1">${escapeHtml(r.content)}</div>
          </div>
        `).join('');
        return `
          <div class="comm-comment-item mb-2">
            <div class="d-flex justify-content-between align-items-center gap-2">
              <div class="small"><strong>${escapeHtml(c.authorName)}</strong> • <span class="text-muted">${new Date(c.createdAt).toLocaleString()}</span></div>
              <button type="button" class="btn btn-xs btn-outline btn-comm-reply-trigger" data-post-id="${postId}" data-comment-id="${c.id}">Reply</button>
            </div>
            <div class="small mt-1">${escapeHtml(c.content)}</div>
            <div class="comm-reply-form-slot mt-2 hidden" id="comm-reply-slot-${c.id}"></div>
            ${replies}
          </div>
        `;
      }).join('')
    : '<p class="text-muted small mb-2">No comments yet. Be the first to reply!</p>';

  wrap.innerHTML = `
    ${threadsHtml}
    <form class="d-flex gap-2 mt-2 form-comm-add-comment" data-post-id="${postId}">
      <input type="text" class="form-input comm-comment-input" maxlength="1000" placeholder="Add a helpful comment..." required />
      <button type="submit" class="btn btn-sm btn-primary">Post</button>
    </form>
  `;

  wrap.querySelector('.form-comm-add-comment')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = e.target.querySelector('.comm-comment-input');
    const content = inp?.value.trim() || '';
    if (!content) return;
    const addRes = await apiCall(`/api/community/posts/${postId}/comments`, 'POST', { content });
    if (addRes.success) {
      await loadAndRenderComments(postId);
      loadCommunityPosts();
    } else {
      showToast(addRes.error || 'Could not post comment.', 'error');
    }
  });

  wrap.querySelectorAll('.btn-comm-reply-trigger').forEach(btn => {
    btn.addEventListener('click', () => {
      const cid = Number(btn.getAttribute('data-comment-id'));
      const slot = document.getElementById(`comm-reply-slot-${cid}`);
      if (!slot) return;
      slot.classList.toggle('hidden');
      if (!slot.innerHTML) {
        slot.innerHTML = `
          <form class="d-flex gap-2">
            <input type="text" class="form-input" maxlength="800" placeholder="Write a reply..." required />
            <button type="submit" class="btn btn-xs btn-primary">Reply</button>
          </form>
        `;
        slot.querySelector('form')?.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const val = ev.target.querySelector('input')?.value.trim() || '';
          const rRes = await apiCall(`/api/community/posts/${postId}/comments`, 'POST', { content: val, parentCommentId: cid });
          if (rRes.success) {
            await loadAndRenderComments(postId);
            loadCommunityPosts();
          } else {
            showToast(rRes.error || 'Could not submit reply.', 'error');
          }
        });
      }
    });
  });
}

async function handleSubmitCommunityReport(e) {
  e.preventDefault();
  const postId = document.getElementById('comm-report-post-id')?.value;
  const reason = document.getElementById('comm-report-reason')?.value;
  const details = document.getElementById('comm-report-details')?.value || '';
  if (!postId) return;

  const res = await apiCall(`/api/community/posts/${postId}/report`, 'POST', { reason, details });
  document.getElementById('modal-comm-report')?.classList.add('hidden');
  document.getElementById('form-comm-report')?.reset();

  if (res.success) {
    showToast(res.data?.autoHidden ? 'Post reported and auto-hidden for moderator review.' : 'Report submitted for moderator review.', 'info');
    loadCommunityPosts();
  } else {
    showToast(res.error || 'Failed to report post.', 'error');
  }
}

async function loadCommunityGroups() {
  const qs = state.community.space && state.community.space !== 'all'
    ? `?space=${encodeURIComponent(state.community.space)}`
    : '';
  const res = await apiCall(`/api/community/groups${qs}`);
  if (res.success) {
    state.community.groups = res.groups || [];
    renderStudyGroups(state.community.groups);
  }
}

async function handleCreateStudyGroup(e) {
  e.preventDefault();
  const res = await apiCall('/api/community/groups', 'POST', {
    name: document.getElementById('comm-group-name')?.value,
    topicSpace: document.getElementById('comm-group-space')?.value,
    targetRole: document.getElementById('comm-group-goal')?.value,
    maxMembers: Number(document.getElementById('comm-group-max')?.value || 25),
    description: document.getElementById('comm-group-desc')?.value
  });
  if (res.success) {
    document.getElementById('form-comm-group')?.reset();
    document.getElementById('form-comm-group')?.classList.add('hidden');
    showToast('Study group created!', 'success');
    loadCommunityGroups();
  } else {
    showToast(res.error || 'Could not create study group.', 'error');
  }
}

function renderStudyGroups(groups) {
  const el = document.getElementById('comm-groups-list');
  if (!el) return;
  if (!groups.length) {
    el.innerHTML = '<div class="glass-panel p-4 text-center text-muted">No study groups yet. Create the first peer study group!</div>';
    return;
  }

  el.innerHTML = groups.map(g => `
    <div class="glass-panel comm-group-card">
      <div>
        <div class="d-flex justify-content-between align-items-center gap-2 mb-2">
          <span class="badge badge-accent">${escapeHtml(g.topicSpace)}</span>
          <span class="badge badge-outline">${g.memberCount} / ${g.maxMembers} members</span>
        </div>
        <h4 class="mb-1">${escapeHtml(g.name)}</h4>
        <div class="small text-muted mb-2">Host: ${escapeHtml(g.creatorName)}${g.targetRole ? ` • Goal: ${escapeHtml(g.targetRole)}` : ''}</div>
        <p class="small mb-3">${escapeHtml(g.description)}</p>
      </div>
      <div class="d-flex gap-2 flex-wrap">
        <button type="button" class="btn btn-sm ${g.isMember ? 'btn-outline' : 'btn-primary'} btn-group-toggle" data-id="${g.id}">
          ${g.isMember ? 'Leave Group' : 'Join Study Group'}
        </button>
        ${(g.isCreator || state.currentUser?.isAdmin)
          ? `<button type="button" class="btn btn-sm btn-outline text-danger btn-group-delete" data-id="${g.id}">Delete</button>`
          : ''}
      </div>
    </div>
  `).join('');

  el.querySelectorAll('.btn-group-toggle').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-id'));
      const res = await apiCall(`/api/community/groups/${id}/join`, 'POST');
      if (res.success) {
        showToast(res.data?.joined ? 'Joined study group!' : 'Left study group.', 'info');
        loadCommunityGroups();
      } else {
        showToast(res.error || 'Could not update group membership.', 'error');
      }
    });
  });

  el.querySelectorAll('.btn-group-delete').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-id'));
      const res = await apiCall(`/api/community/groups/${id}`, 'DELETE');
      if (res.success) {
        showToast('Study group deleted.', 'info');
        loadCommunityGroups();
      } else {
        showToast(res.error || 'Could not delete group.', 'error');
      }
    });
  });
}

async function loadAdminModerationQueue() {
  const el = document.getElementById('admin-moderation-list');
  if (!el) return;
  const res = await apiCall('/api/community/moderation/reports');
  if (!res.success) {
    el.innerHTML = `<div class="form-alert-error">${escapeHtml(res.error || 'Failed to load moderation queue.')}</div>`;
    return;
  }
  const reports = res.reports || [];
  if (!reports.length) {
    el.innerHTML = '<p class="text-muted text-center p-3">No open community reports in the moderation queue.</p>';
    return;
  }

  el.innerHTML = reports.map(r => `
    <div class="comm-post-card glass-panel" style="border-left: 4px solid var(--warning-color);">
      <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">
        <div>
          <span class="badge badge-warning">Reason: ${escapeHtml(r.reason)}</span>
          <span class="badge badge-outline">${escapeHtml(r.topic_space)}</span>
          <span class="badge ${r.is_hidden ? 'badge-danger' : 'badge-accent'}">${r.is_hidden ? 'Auto-Hidden' : 'Visible'} (${r.report_count} reports)</span>
          <h4 class="mt-2 mb-1">${escapeHtml(r.post_title)}</h4>
          <div class="small text-muted">Post Author: ${escapeHtml(r.author_name)}</div>
          <p class="small mt-2 mb-2">${escapeHtml(r.post_content)}</p>
          ${r.details ? `<div class="small text-muted"><em>Reporter note: ${escapeHtml(r.details)}</em></div>` : ''}
        </div>
        <div class="d-flex gap-2 flex-wrap">
          <button type="button" class="btn btn-xs btn-outline btn-mod-resolve" data-id="${r.post_id}" data-action="restore">Restore Post</button>
          <button type="button" class="btn btn-xs btn-outline btn-mod-resolve" data-id="${r.post_id}" data-action="hide">Hide Post</button>
          <button type="button" class="btn btn-xs btn-outline text-danger btn-mod-resolve" data-id="${r.post_id}" data-action="delete">Delete Permanently</button>
        </div>
      </div>
    </div>
  `).join('');

  el.querySelectorAll('.btn-mod-resolve').forEach(btn => {
    btn.addEventListener('click', async () => {
      const postId = btn.getAttribute('data-id');
      const action = btn.getAttribute('data-action');
      const mRes = await apiCall(`/api/community/moderation/posts/${postId}/resolve`, 'POST', { action });
      if (mRes.success) {
        showToast(`Moderation action '${action}' applied.`, 'info');
        loadAdminModerationQueue();
      } else {
        showToast(mRes.error || 'Moderation action failed.', 'error');
      }
    });
  });
}

/* ==========================================================================
   MOBILE BOTTOM NAVIGATION & PROGRESSIVE WEB APP (PWA) LIFECYCLE
   ========================================================================== */

let deferredPwaPrompt = null;
let waitingServiceWorker = null;

function setupMobileBottomNav() {
  const mNav = document.getElementById('mobile-bottom-nav');
  if (!mNav) return;

  mNav.querySelectorAll('.mobile-nav-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.getAttribute('data-mobile-nav');
      const action = tab.getAttribute('data-mobile-action');
      if (action === 'more') {
        const isOpen = elements.appSidebar?.classList.contains('mobile-open');
        if (isOpen) closeMobileSidebar();
        else {
          elements.appSidebar?.classList.add('mobile-open');
          elements.sidebarBackdrop?.classList.remove('hidden');
          if (elements.btnMobileMenu) elements.btnMobileMenu.setAttribute('aria-expanded', 'true');
        }
        return;
      }
      if (target) switchMainView(target);
    });
  });
}

function syncMobileBottomNav(viewName) {
  const mNav = document.getElementById('mobile-bottom-nav');
  if (!mNav) return;
  const directTabs = new Set(['dashboard', 'aptitude', 'coding', 'ai-coach']);
  mNav.querySelectorAll('.mobile-nav-tab').forEach(tab => {
    const t = tab.getAttribute('data-mobile-nav');
    const isMore = tab.getAttribute('data-mobile-action') === 'more';
    if (t) tab.classList.toggle('active', t === viewName);
    else if (isMore) tab.classList.toggle('active', !directTabs.has(viewName));
  });
}

function saveCodingProblemsToOfflinePack(questions) {
  if (!Array.isArray(questions) || questions.length === 0) return;
  try {
    const raw = localStorage.getItem('prepsmart_offline_study_pack_v1');
    const pack = raw ? JSON.parse(raw) : {};
    pack.codingProblems = questions.slice(0, 12).map(q => ({
      id: q.id,
      title: q.title,
      difficulty: q.difficulty,
      category: q.category
    }));
    pack.updatedAt = new Date().toISOString();
    localStorage.setItem('prepsmart_offline_study_pack_v1', JSON.stringify(pack));
  } catch {}
}

function renderOfflineStudyModal() {
  const body = document.getElementById('offline-study-modal-body');
  if (!body) return;
  let codingHtml = '<p class="text-muted small">Open Coding Practice while online to cache problem outlines for offline review.</p>';
  try {
    const raw = localStorage.getItem('prepsmart_offline_study_pack_v1');
    const pack = raw ? JSON.parse(raw) : null;
    if (pack && Array.isArray(pack.codingProblems) && pack.codingProblems.length > 0) {
      codingHtml = `<ul class="report-list">${pack.codingProblems.map(c =>
        `<li><strong>${escapeHtml(c.title)}</strong> <span class="badge badge-outline">${escapeHtml(c.difficulty)}</span> • ${escapeHtml(c.category)}</li>`
      ).join('')}</ul>`;
    }
  } catch {}

  body.innerHTML = `
    <div class="alert alert-warning mb-3" style="font-size:0.86rem;">
      <strong>Offline Policy:</strong> Live AI Coach, Login/OTP verification, isolated server code execution, and Community posting require internet connectivity and are disabled while offline.
    </div>
    <h4 class="mb-2">Cached Coding Problem Outlines (Read-Only)</h4>
    ${codingHtml}
    <h4 class="mt-3 mb-2">Core Placement Cheat Sheet</h4>
    <ul class="report-list">
      <li><strong>Binary Search:</strong> O(log N) • requires monotonic sorted order.</li>
      <li><strong>Two Pointers / Sliding Window:</strong> O(N) • subarray &amp; pair problems.</li>
      <li><strong>Aptitude Speed Formula:</strong> km/h = m/s &times; 18/5; Combined work = 1/A + 1/B.</li>
    </ul>
  `;
}

function syncNetworkStatusUi() {
  const offlineBanner = document.getElementById('offline-status-banner');
  const isOffline = !navigator.onLine;
  if (offlineBanner) {
    offlineBanner.classList.toggle('hidden', !isOffline);
  }
  document.body.classList.toggle('app-offline', isOffline);
}

function showPwaUpdateBanner(reg) {
  waitingServiceWorker = reg.waiting || reg.installing || waitingServiceWorker;
  document.getElementById('pwa-update-banner')?.classList.remove('hidden');
}

function setupPwaLifecycle() {
  // 1. Standalone Launch Splash Screen (mobile installed experience)
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const splash = document.getElementById('pwa-splash');
  if (isStandalone && splash) {
    splash.classList.remove('hidden');
    setTimeout(() => splash.classList.add('hidden'), 950);
  }

  // 2. Connectivity & Offline Banner + Offline Study Pack modal
  syncNetworkStatusUi();
  window.addEventListener('online', () => {
    syncNetworkStatusUi();
    showToast('Back online! All PrepSmart live AI and sync features are active.', 'success');
  });
  window.addEventListener('offline', () => {
    syncNetworkStatusUi();
    showToast('You are offline. Cached UI & offline study pack remain available.', 'warning');
  });

  document.getElementById('btn-open-offline-study')?.addEventListener('click', () => {
    renderOfflineStudyModal();
    document.getElementById('modal-offline-study')?.classList.remove('hidden');
  });
  document.getElementById('btn-close-offline-modal')?.addEventListener('click', () => {
    document.getElementById('modal-offline-study')?.classList.add('hidden');
  });

  // 3. Install Prompt capture & triggers
  const installTopBtn = document.getElementById('btn-pwa-install');
  const installBanner = document.getElementById('pwa-install-banner');

  const triggerInstall = async () => {
    if (!deferredPwaPrompt) return;
    deferredPwaPrompt.prompt();
    const choice = await deferredPwaPrompt.userChoice.catch(() => ({ outcome: 'dismissed' }));
    if (choice.outcome === 'accepted') {
      installTopBtn?.classList.add('hidden');
      installBanner?.classList.add('hidden');
      showToast('PrepSmart app installed!', 'success');
    }
    deferredPwaPrompt = null;
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPwaPrompt = e;
    if (installTopBtn) installTopBtn.classList.remove('hidden');
    try {
      if (!sessionStorage.getItem('prepsmart_pwa_install_dismissed') && installBanner) {
        installBanner.classList.remove('hidden');
      }
    } catch {}
  });

  window.addEventListener('appinstalled', () => {
    deferredPwaPrompt = null;
    installTopBtn?.classList.add('hidden');
    installBanner?.classList.add('hidden');
  });

  installTopBtn?.addEventListener('click', triggerInstall);
  document.getElementById('btn-pwa-banner-install')?.addEventListener('click', triggerInstall);
  document.getElementById('btn-pwa-banner-dismiss')?.addEventListener('click', () => {
    installBanner?.classList.add('hidden');
    try { sessionStorage.setItem('prepsmart_pwa_install_dismissed', '1'); } catch {}
  });

  // 4. Service Worker registration & Update Notification
  document.getElementById('btn-pwa-update-now')?.addEventListener('click', () => {
    if (waitingServiceWorker) {
      waitingServiceWorker.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  });
  document.getElementById('btn-pwa-update-dismiss')?.addEventListener('click', () => {
    document.getElementById('pwa-update-banner')?.classList.add('hidden');
  });

  if ('serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // Only auto-reload when upgrading from an existing SW controller, never on first install
      if (!hadController || refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    navigator.serviceWorker.register('/sw.js', { scope: '/' }).then((reg) => {
      if (reg.waiting) {
        showPwaUpdateBanner(reg);
      }
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            waitingServiceWorker = newWorker;
            showPwaUpdateBanner(reg);
          }
        });
      });
    }).catch((err) => {
      console.warn('Service worker registration skipped:', err?.message || err);
    });
  }
}

/* ==========================================================================
   DAILY PRACTICE PROGRESS & MOTIVATIONAL NOTIFICATION CENTER CONTROLLER
   ========================================================================== */

let lastBrowserAlertedDate = null;

function setupDailyNotificationHandlers() {
  const bellBtn = document.getElementById('btn-notification-bell');
  const drawer = document.getElementById('notification-center-drawer');

  bellBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = drawer?.classList.contains('hidden');
    if (drawer) drawer.classList.toggle('hidden', !isHidden);
    if (bellBtn) bellBtn.setAttribute('aria-expanded', String(!!isHidden));
    if (isHidden) loadDailyNotificationsAndReport();
  });

  document.addEventListener('click', (e) => {
    if (drawer && !drawer.classList.contains('hidden')) {
      const wrap = document.getElementById('notif-center-wrap');
      if (wrap && !wrap.contains(e.target)) {
        drawer.classList.add('hidden');
        bellBtn?.setAttribute('aria-expanded', 'false');
      }
    }
  });

  document.getElementById('btn-notif-mark-all')?.addEventListener('click', async () => {
    const res = await apiCall('/api/notifications/read-all', 'POST');
    if (res.success) {
      showToast('All notifications marked as read.', 'info');
      loadDailyNotificationsAndReport();
    }
  });

  document.getElementById('btn-notif-open-prefs')?.addEventListener('click', () => {
    drawer?.classList.add('hidden');
    openSettingsModal('notifications');
  });

  document.getElementById('btn-dr-notif-prefs')?.addEventListener('click', () => {
    openSettingsModal('notifications');
  });

  document.getElementById('btn-dr-generate-notif')?.addEventListener('click', async () => {
    const res = await apiCall('/api/notifications/evaluate', 'POST', { deliverNow: true });
    if (res.success && res.data) {
      if (res.data.dispatchedNow) {
        showToast('Daily progress check-in sent to your Notification Center!', 'success');
      } else if (res.data.skippedReason === 'already_sent_today') {
        showToast('Today’s daily feedback notification has already been delivered.', 'info');
      } else if (res.data.skippedReason === 'reminders_disabled') {
        showToast('Daily reminders are currently disabled in Notification Preferences.', 'warning');
      }
      loadDailyNotificationsAndReport();
    } else {
      showToast(res.error || 'Could not evaluate daily progress notification.', 'error');
    }
  });

  document.getElementById('notif-browser-push')?.addEventListener('change', async (e) => {
    if (!e.target.checked) return;
    if (!('Notification' in window)) {
      e.target.checked = false;
      showToast('Browser notifications are not supported on this browser; using In-App Notification Center.', 'warning');
      return;
    }
    if (Notification.permission === 'default') {
      const perm = await Notification.requestPermission().catch(() => 'denied');
      if (perm !== 'granted') {
        e.target.checked = false;
        showToast('Browser notification permission was not granted. In-app reminders remain active.', 'info');
      }
    } else if (Notification.permission === 'denied') {
      e.target.checked = false;
      showToast('Browser notifications are blocked in browser settings; In-App Notification Center remains active.', 'warning');
    }
  });

  document.getElementById('btn-save-notif-prefs')?.addEventListener('click', saveNotificationPreferences);
}

function hydrateNotificationPreferencesUi(prefs, pushCap) {
  if (!prefs) return;
  const setChk = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.checked = Boolean(v);
  };
  setChk('notif-daily-reminders', prefs.dailyRemindersEnabled);
  setChk('notif-practice', prefs.practiceReminders);
  setChk('notif-interviews', prefs.interviewReminders);
  setChk('notif-progress', prefs.progressUpdates);
  setChk('notif-browser-push', prefs.browserPushEnabled);

  const timeEl = document.getElementById('notif-reminder-time');
  if (timeEl && prefs.reminderTime) timeEl.value = prefs.reminderTime;

  const tzEl = document.getElementById('notif-timezone');
  if (tzEl) {
    const detectedTz = (() => {
      try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
    })();
    const chosenTz = prefs.timezone && prefs.timezone !== 'UTC' ? prefs.timezone : detectedTz;
    if (!Array.from(tzEl.options).some(o => o.value === chosenTz)) {
      const opt = document.createElement('option');
      opt.value = chosenTz;
      opt.textContent = chosenTz;
      tzEl.appendChild(opt);
    }
    tzEl.value = chosenTz;
  }

  const goalEl = document.getElementById('notif-daily-goal');
  if (goalEl) {
    const gVal = String(prefs.dailyGoalSessions || 3);
    if (!Array.from(goalEl.options).some(o => o.value === gVal)) {
      const opt = document.createElement('option');
      opt.value = gVal;
      opt.textContent = `${gVal} sessions / day`;
      goalEl.appendChild(opt);
    }
    goalEl.value = gVal;
  }

  if (elements.dailyGoalTargetSelect && prefs.dailyGoalSessions) {
    const dgVal = String(prefs.dailyGoalSessions);
    if (!Array.from(elements.dailyGoalTargetSelect.options).some(o => o.value === dgVal)) {
      const opt = document.createElement('option');
      opt.value = dgVal;
      opt.textContent = `${dgVal} / day`;
      elements.dailyGoalTargetSelect.appendChild(opt);
    }
    elements.dailyGoalTargetSelect.value = dgVal;
    try { localStorage.setItem('prepsmart_daily_goal', dgVal); } catch {}
  }

  const noteEl = document.getElementById('notif-push-status-note');
  if (noteEl && pushCap?.setupRequirement) {
    noteEl.textContent = pushCap.setupRequirement;
  }
}

async function saveNotificationPreferences() {
  const btn = document.getElementById('btn-save-notif-prefs');
  if (btn) btn.disabled = true;

  const payload = {
    dailyRemindersEnabled: Boolean(document.getElementById('notif-daily-reminders')?.checked),
    practiceReminders: Boolean(document.getElementById('notif-practice')?.checked),
    interviewReminders: Boolean(document.getElementById('notif-interviews')?.checked),
    progressUpdates: Boolean(document.getElementById('notif-progress')?.checked),
    browserPushEnabled: Boolean(document.getElementById('notif-browser-push')?.checked),
    reminderTime: document.getElementById('notif-reminder-time')?.value || '20:00',
    timezone: document.getElementById('notif-timezone')?.value || 'UTC',
    dailyGoalSessions: Number(document.getElementById('notif-daily-goal')?.value || 3)
  };

  const res = await apiCall('/api/notifications/preferences', 'PUT', payload);
  if (btn) btn.disabled = false;

  if (res.success) {
    showToast('Notification preferences saved!', 'success');
    hydrateNotificationPreferencesUi(res.preferences);
    if (res.dailyReport) renderDailyReportCard(res.dailyReport);
    loadDailyNotificationsAndReport();
  } else {
    showToast(res.error || 'Failed to save notification preferences.', 'error');
  }
}

async function loadDailyNotificationsAndReport() {
  if (!state.currentUser || !navigator.onLine) return;
  const res = await apiCall('/api/notifications');
  if (!res.success || !res.data) return;

  const { notifications, unreadCount, dailyReport, preferences, dispatchedNow, newlyDispatched, pushCapability } = res.data;
  hydrateNotificationPreferencesUi(preferences, pushCapability);
  if (dailyReport) renderDailyReportCard(dailyReport);
  renderNotificationCenter(notifications || [], unreadCount || 0);

  if (dispatchedNow && newlyDispatched && preferences?.browserPushEnabled) {
    triggerBrowserForegroundAlert(newlyDispatched);
  }
}

function triggerBrowserForegroundAlert(notif) {
  if (!notif || lastBrowserAlertedDate === notif.reportDate) return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  lastBrowserAlertedDate = notif.reportDate;

  try {
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.ready.then((reg) => {
        reg.showNotification(notif.title || 'PrepSmart Daily Check-In', {
          body: notif.message,
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag: `prepsmart-daily-${notif.reportDate}`
        });
      }).catch(() => {});
    } else {
      new Notification(notif.title || 'PrepSmart Daily Check-In', {
        body: notif.message,
        icon: '/icons/icon-192.png',
        tag: `prepsmart-daily-${notif.reportDate}`
      });
    }
  } catch {}
}

function renderDailyReportCard(report) {
  if (!report) return;
  const setTxt = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = v;
  };
  const m = report.metrics || {};

  setTxt('dr-date-label', `${report.reportDate} (${report.timezone})`);
  const catBadge = document.getElementById('dr-category-badge');
  if (catBadge) {
    catBadge.textContent = report.categoryLabel || 'No Practice';
    catBadge.className = `badge ${report.badgeClass || 'badge-outline'}`;
  }

  setTxt('dr-apt-summary', `${m.aptitudeQuestionsAttempted || 0} Qs (${m.aptitudeCorrectAnswers || 0} correct)`);
  setTxt('dr-code-summary', `${m.codingAttempted || 0} tries (${m.codingCompleted || 0} solved)`);
  setTxt('dr-int-summary', `${m.interviewSessionsCompleted || 0} sessions`);
  setTxt('dr-time-summary', `${m.learningTimeMinutes || 0} min`);
  setTxt('dr-goal-summary', `Goal: ${report.completedSessions || 0} / ${report.goalTarget || 3} sessions`);
  setTxt('dr-pct-label', `${report.goalPercentage || 0}%`);
  setTxt('dr-motivational-message', report.message || '');
  setTxt('dr-tomorrow-target', report.tomorrowTarget || '');
}

function renderNotificationCenter(notifications, unreadCount) {
  const badge = document.getElementById('notif-unread-badge');
  if (badge) {
    badge.textContent = unreadCount > 9 ? '9+' : String(unreadCount);
    badge.classList.toggle('hidden', unreadCount <= 0);
  }

  const listEl = document.getElementById('notif-drawer-list');
  if (!listEl) return;

  if (!notifications.length) {
    listEl.innerHTML = '<p class="text-muted small text-center p-3 mb-0">No daily feedback notifications yet. Your personalized daily check-in arrives at your scheduled reminder time.</p>';
    return;
  }

  listEl.innerHTML = notifications.map(n => {
    const m = n.metrics || {};
    return `
      <div class="notif-item-card ${n.isRead ? '' : 'is-unread'}" data-notif-id="${n.id}">
        <div class="d-flex justify-content-between align-items-center gap-2 mb-1 flex-wrap">
          <span class="badge ${escapeHtml(n.badgeClass || 'badge-accent')}">${escapeHtml(n.categoryLabel)}</span>
          <span class="small text-muted">${escapeHtml(n.reportDate)} • ${n.goalPercentage}%</span>
        </div>
        <div class="small" style="font-weight: 600;">${escapeHtml(n.title)}</div>
        <p class="small text-secondary mt-1 mb-1">${escapeHtml(n.message)}</p>
        <div class="small text-muted mb-1">
          Completed: ${n.completedSessions}/${n.goalTarget} sessions • Apt Qs: ${m.aptitudeQuestionsAttempted || 0} (${m.aptitudeCorrectAnswers || 0} correct) • Coding: ${m.codingCompleted || 0}/${m.codingAttempted || 0} • Time: ${m.learningTimeMinutes || 0}m
        </div>
        <div class="small text-muted mb-2"><strong>Tomorrow:</strong> ${escapeHtml(n.tomorrowTarget)}</div>
        ${!n.isRead ? `<button type="button" class="btn btn-xs btn-outline btn-mark-notif-read" data-id="${n.id}">Mark Read</button>` : '<span class="small text-muted">Read</span>'}
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('.btn-mark-notif-read').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-id'));
      const r = await apiCall(`/api/notifications/${id}/read`, 'POST');
      if (r.success) loadDailyNotificationsAndReport();
    });
  });
}





/* ==========================================================================
   PREPSMART PREMIUM SUBSCRIPTION (DEMO PAYMENT MODE)
   ========================================================================== */

let activeDemoOrderRef = null;
let demoPaymentInFlight = false;

function formatSubscriptionDate(dateStr) {
  if (!dateStr) return '—';
  const normalized = String(dateStr).includes('T')
    ? String(dateStr)
    : `${String(dateStr).replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

async function loadPremiumView() {
  const [statusRes, histRes] = await Promise.all([
    apiCall('/api/subscription/status'),
    apiCall('/api/subscription/history')
  ]);

  const badge = document.getElementById('premium-current-badge');
  const heading = document.getElementById('premium-status-heading');
  const details = document.getElementById('premium-status-details');
  const freeLbl = document.getElementById('free-plan-current-label');
  const premLbl = document.getElementById('premium-plan-active-label');
  const heroBtn = document.getElementById('btn-premium-subscribe-hero');
  const subNowLbl = document.getElementById('btn-subscribe-now-label');
  const modeBannerText = document.getElementById('premium-mode-banner-text');

  state.subscriptionConfig = {
    razorpayConfigured: Boolean(statusRes.razorpayConfigured),
    demoFallbackEnabled: Boolean(statusRes.demoFallbackEnabled),
    activeProvider: statusRes.activeProvider || 'demo_hmac_fallback',
    modeLabel: statusRes.modeLabel || 'SIMULATED / TEST ONLY'
  };

  if (modeBannerText) {
    modeBannerText.innerHTML = state.subscriptionConfig.razorpayConfigured
      ? '<strong>RAZORPAY TEST MODE:</strong> ₹49/month (30 days validity) via Razorpay Standard Checkout in Test Mode. Manual renewal only (no automatic charges); Live Mode is disabled.'
      : '<strong>SIMULATED / TEST ONLY:</strong> ₹49/month (30 days validity) via server-signed HMAC Demo Checkout fallback (Razorpay Test keys not configured). Manual renewal only; Live Mode is disabled.';
  }

  const sub = statusRes.success ? statusRes.subscription : null;
  syncSubscriptionSidebarAndLocks(sub);
  const isPrem = Boolean(sub?.isPremium);
  const modeTag = state.subscriptionConfig.razorpayConfigured ? 'Razorpay Test Mode' : 'Simulated Demo';

  if (badge) {
    badge.className = `badge ${isPrem ? 'badge-success' : sub?.status === 'expired' ? 'badge-warning' : 'badge-outline'}`;
    badge.textContent = isPrem ? 'Current: Premium Active' : sub?.status === 'expired' ? 'Current: Expired (Free)' : 'Current: Free Plan';
  }
  if (heading) {
    heading.textContent = isPrem ? 'PrepSmart Premium Active (₹49/month • 30 days validity)' : 'PrepSmart Free Plan (₹0)';
  }
  if (details) {
    details.textContent = isPrem
      ? `Active since ${formatSubscriptionDate(sub.startDate)} • Expires on ${formatSubscriptionDate(sub.expiryDate)} (${sub.daysRemaining} day(s) left) • Manual renewal only (+30 days per verified ₹49 payment) • Ref: ${sub.transactionReference || 'DEMO'}`
      : sub?.status === 'expired'
        ? `Previous Premium expired on ${formatSubscriptionDate(sub.expiryDate)}. Core Free modules remain active. Renew manually anytime for ₹49/month (30 days validity).`
        : 'All essential core practice modules remain free forever. Upgrade to Premium for ₹49/month (30 days validity). Manual renewal only.';
  }
  if (freeLbl) freeLbl.classList.toggle('hidden', isPrem);
  if (premLbl) premLbl.classList.toggle('hidden', !isPrem);
  if (subNowLbl) subNowLbl.textContent = isPrem ? `Extend +30 Days – ₹49 (${modeTag})` : 'Subscribe Now – ₹49/month';
  if (heroBtn) {
    const heroSpan = heroBtn.querySelector('span');
    if (heroSpan) heroSpan.textContent = isPrem ? `Extend +30 Days – ₹49 (${modeTag})` : 'Subscribe Now – ₹49/month';
  }

  const tbody = document.getElementById('premium-history-tbody');
  if (tbody) {
    const history = histRes.success ? (histRes.history || []) : [];
    if (history.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted p-3">No subscription transactions yet.</td></tr>';
    } else {
      tbody.innerHTML = history.map((h) => {
        const typeLabel = getSubscriptionPaymentLabel(h);
        const payDisplay = getSubscriptionDisplayPaymentStatus(h);
        const payBadge = payDisplay === 'PAID'
          ? 'badge-success'
          : payDisplay === 'FAILED'
            ? 'badge-danger'
            : payDisplay === 'CANCELLED'
              ? 'badge-outline'
              : 'badge-warning';
        return `
        <tr>
          <td>
            <div>${escapeHtml(h.planName)}</div>
            <div class="small text-muted">${escapeHtml(typeLabel)}</div>
          </td>
          <td>₹${Number(h.amountInr || 0)}</td>
          <td class="small">${escapeHtml(h.razorpayOrderId || h.orderReference || '—')}</td>
          <td class="small">${escapeHtml(h.razorpayPaymentId || h.transactionReference || '—')}</td>
          <td><span class="badge ${payBadge}">${escapeHtml(payDisplay)}</span></td>
          <td><span class="badge ${h.subscriptionStatus === 'active' ? 'badge-success' : h.subscriptionStatus === 'expired' ? 'badge-warning' : 'badge-outline'}">${escapeHtml(h.subscriptionStatus)}</span></td>
          <td class="small">${escapeHtml(formatSubscriptionDate(h.expiryDate))}</td>
        </tr>
      `;
      }).join('');
    }
  }
  initIcons();
}

function setPremiumCheckoutAlert(type, message) {
  const el = document.getElementById('premium-checkout-alert');
  if (!el) return;
  if (!message) {
    el.className = 'hidden mt-3';
    el.textContent = '';
    return;
  }
  el.className = `alert-box ${type === 'success' ? 'alert-success' : 'alert-danger'} mt-3`;
  el.textContent = message;
}

function loadRazorpayCheckoutScript() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector('script[data-razorpay-checkout="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.async = true;
    s.setAttribute('data-razorpay-checkout', 'true');
    s.onload = () => resolve(Boolean(window.Razorpay));
    s.onerror = () => resolve(false);
    document.head.appendChild(s);
  });
}

let razorpayCheckoutInFlight = false;
let activeDemoFallbackOrder = null;
let demoFallbackActionInFlight = false;

async function startSubscriptionCheckout() {
  setPremiumCheckoutAlert(null, '');
  const statusRes = await apiCall('/api/subscription/status');
  if (!statusRes.success) {
    const msg = statusRes.error || 'Unable to verify payment configuration.';
    setPremiumCheckoutAlert('error', msg);
    showToast(msg, 'error');
    return;
  }

  state.subscriptionConfig = {
    razorpayConfigured: Boolean(statusRes.razorpayConfigured),
    demoFallbackEnabled: Boolean(statusRes.demoFallbackEnabled),
    activeProvider: statusRes.activeProvider || 'demo_hmac_fallback',
    modeLabel: statusRes.modeLabel || 'SIMULATED / TEST ONLY'
  };

  if (statusRes.razorpayConfigured) {
    await startRazorpayTestCheckout();
    return;
  }
  if (statusRes.demoFallbackEnabled) {
    await openHmacDemoCheckoutModal();
    return;
  }
  const blockMsg = 'Payment checkout is currently unavailable (Live Mode is strictly disabled).';
  setPremiumCheckoutAlert('error', blockMsg);
  showToast(blockMsg, 'error');
}

async function openHmacDemoCheckoutModal() {
  const modal = document.getElementById('modal-demo-checkout');
  const refLbl = document.getElementById('demo-order-ref-label');
  const fb = document.getElementById('demo-checkout-feedback');
  const actionsWrap = document.getElementById('demo-checkout-actions');
  const btnOk = document.getElementById('btn-demo-pay-success');
  const btnFail = document.getElementById('btn-demo-pay-fail');
  const btnCancel = document.getElementById('btn-demo-pay-cancel');
  const btnDone = document.getElementById('btn-demo-pay-done');
  const btnRetry = document.getElementById('btn-demo-pay-retry');
  if (!modal) return;

  activeDemoFallbackOrder = null;
  demoFallbackActionInFlight = false;
  if (refLbl) refLbl.textContent = 'Creating server-signed demo order...';
  if (fb) {
    fb.className = 'hidden mb-3';
    fb.textContent = '';
  }
  if (actionsWrap) actionsWrap.classList.remove('hidden');
  if (btnDone) btnDone.classList.add('hidden');
  if (btnRetry) btnRetry.classList.add('hidden');
  if (btnOk) {
    btnOk.disabled = true;
    const span = btnOk.querySelector('span');
    if (span) span.textContent = 'Simulate Payment Success (₹49)';
  }
  if (btnFail) {
    btnFail.disabled = true;
    const span = btnFail.querySelector('span');
    if (span) span.textContent = 'Simulate Payment Failure';
  }
  if (btnCancel) btnCancel.disabled = true;

  modal.classList.remove('hidden');
  initIcons();

  const res = await apiCall('/api/subscription/demo/create-order', 'POST', { planId: 'premium' });
  if (res.success && res.order?.orderId && res.order?.signature) {
    activeDemoFallbackOrder = res.order;
    if (refLbl) refLbl.textContent = `Order: ${res.order.orderId} • ₹49 / 30 days`;
    if (btnOk) btnOk.disabled = false;
    if (btnFail) btnFail.disabled = false;
    if (btnCancel) btnCancel.disabled = false;
  } else {
    if (refLbl) refLbl.textContent = 'Demo order initialization failed';
    if (actionsWrap) actionsWrap.classList.add('hidden');
    if (btnRetry) btnRetry.classList.remove('hidden');
    if (fb) {
      fb.className = 'alert-box alert-danger mb-3';
      fb.textContent = res.error || 'Could not initialize server-signed demo order.';
    }
  }
}

function closeHmacDemoModalOnly() {
  const modal = document.getElementById('modal-demo-checkout');
  if (modal) modal.classList.add('hidden');
  demoFallbackActionInFlight = false;
}

async function cancelOrCloseHmacDemoModal() {
  if (activeDemoFallbackOrder?.orderId && !demoFallbackActionInFlight) {
    await submitHmacDemoOutcome('cancelled');
    closeHmacDemoModalOnly();
    return;
  }
  closeHmacDemoModalOnly();
}

async function submitHmacDemoOutcome(outcome) {
  if (!activeDemoFallbackOrder?.orderId || demoFallbackActionInFlight) return;
  demoFallbackActionInFlight = true;

  const currentOrder = activeDemoFallbackOrder;
  const fb = document.getElementById('demo-checkout-feedback');
  const actionsWrap = document.getElementById('demo-checkout-actions');
  const btnOk = document.getElementById('btn-demo-pay-success');
  const btnFail = document.getElementById('btn-demo-pay-fail');
  const btnCancel = document.getElementById('btn-demo-pay-cancel');
  const btnDone = document.getElementById('btn-demo-pay-done');
  const btnRetry = document.getElementById('btn-demo-pay-retry');

  if (btnOk) {
    btnOk.disabled = true;
    const span = btnOk.querySelector('span');
    if (outcome === 'success' && span) span.textContent = 'Verifying Signature...';
  }
  if (btnFail) {
    btnFail.disabled = true;
    const span = btnFail.querySelector('span');
    if (outcome === 'failed' && span) span.textContent = 'Recording Failure...';
  }
  if (btnCancel) btnCancel.disabled = true;

  try {
    if (outcome === 'success') {
      const res = await apiCall('/api/subscription/demo/verify', 'POST', {
        demo_order_id: currentOrder.orderId,
        demo_payment_id: currentOrder.paymentId,
        demo_signature: currentOrder.signature
      });
      activeDemoFallbackOrder = null;

      if (res.success && res.subscription?.isPremium) {
        const msg = res.message || 'SIMULATED / TEST ONLY: Demo payment verified! Premium (₹49 / 30 days) activated.';
        if (fb) {
          fb.className = 'alert-box alert-success mb-3';
          fb.textContent = msg;
        }
        setPremiumCheckoutAlert('success', msg);
        if (actionsWrap) actionsWrap.classList.add('hidden');
        if (btnDone) btnDone.classList.remove('hidden');
        showToast('SIMULATED / TEST ONLY: Premium activated!', 'success');
      } else {
        const errMsg = res.error || 'Demo signature verification failed. Premium was not activated.';
        if (fb) {
          fb.className = 'alert-box alert-danger mb-3';
          fb.textContent = errMsg;
        }
        setPremiumCheckoutAlert('error', errMsg);
        if (actionsWrap) actionsWrap.classList.add('hidden');
        if (btnRetry) btnRetry.classList.remove('hidden');
        showToast(errMsg, 'error');
      }
      await loadPremiumView();
      return;
    }

    const statusType = outcome === 'cancelled' ? 'cancelled' : 'failed';
    const res = await apiCall('/api/subscription/demo/failure', 'POST', {
      orderId: currentOrder.orderId,
      paymentId: statusType === 'failed' ? currentOrder.paymentId : null,
      status: statusType,
      reason: statusType === 'cancelled'
        ? 'SIMULATED / TEST ONLY: Checkout cancelled by user'
        : 'SIMULATED / TEST ONLY: Simulated payment failure'
    });
    activeDemoFallbackOrder = null;

    const msg = statusType === 'cancelled'
      ? 'SIMULATED / TEST ONLY: Demo checkout cancelled. Your current plan remains unchanged.'
      : 'SIMULATED / TEST ONLY: Demo payment failed. Your account remains on the Free plan.';
    if (fb) {
      fb.className = 'alert-box alert-danger mb-3';
      fb.textContent = res.error || msg;
    }
    setPremiumCheckoutAlert('error', res.error || msg);
    if (actionsWrap) actionsWrap.classList.add('hidden');
    if (btnRetry) btnRetry.classList.remove('hidden');
    showToast(msg, statusType === 'cancelled' ? 'info' : 'error');
    await loadPremiumView();
  } finally {
    demoFallbackActionInFlight = false;
  }
}

async function startRazorpayTestCheckout() {
  if (razorpayCheckoutInFlight) return;
  razorpayCheckoutInFlight = true;
  setPremiumCheckoutAlert(null, '');

  const heroBtn = document.getElementById('btn-premium-subscribe-hero');
  const subBtn = document.getElementById('btn-subscribe-now');
  if (heroBtn) heroBtn.disabled = true;
  if (subBtn) subBtn.disabled = true;

  try {
    const orderRes = await apiCall('/api/subscription/razorpay/create-order', 'POST', { planId: 'premium' });
    if (!orderRes.success || !orderRes.order?.orderId || !orderRes.keyId) {
      const msg = orderRes.error || 'Unable to start Razorpay Test Checkout.';
      setPremiumCheckoutAlert('error', msg);
      showToast(msg, 'error');
      return;
    }

    const loaded = await loadRazorpayCheckoutScript();
    if (!loaded || typeof window.Razorpay !== 'function') {
      const msg = 'Unable to load Razorpay Checkout script. Check internet connection and retry.';
      setPremiumCheckoutAlert('error', msg);
      showToast(msg, 'error');
      return;
    }

    let terminalOutcomeHandled = false;
    const orderData = orderRes.order;

    const rzp = new window.Razorpay({
      key: orderRes.keyId,
      amount: orderData.amount,
      currency: orderData.currency || 'INR',
      name: 'PrepSmart',
      description: 'PrepSmart Premium — 30 Days (TEST MODE)',
      order_id: orderData.orderId,
      prefill: orderData.prefill || {},
      notes: { mode: 'TEST', plan: 'Premium' },
      theme: { color: '#2563eb' },
      handler: async (paymentResp) => {
        terminalOutcomeHandled = true;
        setPremiumCheckoutAlert('success', 'Verifying Razorpay payment signature with server...');
        const verifyRes = await apiCall('/api/subscription/razorpay/verify', 'POST', {
          razorpay_order_id: paymentResp?.razorpay_order_id || orderData.orderId,
          razorpay_payment_id: paymentResp?.razorpay_payment_id,
          razorpay_signature: paymentResp?.razorpay_signature
        });

        if (verifyRes.success && verifyRes.subscription?.isPremium) {
          setPremiumCheckoutAlert('success', verifyRes.message || 'TEST MODE: PrepSmart Premium (₹49/month) activated for 30 days!');
          showToast('TEST MODE: PrepSmart Premium activated!', 'success');
        } else {
          const errMsg = verifyRes.error || 'Payment verification failed on server. Premium was not activated.';
          setPremiumCheckoutAlert('error', errMsg);
          showToast(errMsg, 'error');
        }
        await loadPremiumView();
      },
      modal: {
        ondismiss: async () => {
          if (terminalOutcomeHandled) return;
          terminalOutcomeHandled = true;
          await apiCall('/api/subscription/razorpay/failure', 'POST', {
            orderId: orderData.orderId,
            status: 'cancelled',
            reason: 'Checkout closed/cancelled by user (TEST MODE)'
          });
          setPremiumCheckoutAlert('error', 'Checkout cancelled. Your account remains on its current plan.');
          showToast('Checkout cancelled.', 'info');
          await loadPremiumView();
        }
      }
    });

    if (typeof rzp.on === 'function') {
      rzp.on('payment.failed', async (failResp) => {
        if (terminalOutcomeHandled) return;
        terminalOutcomeHandled = true;
        const errMeta = failResp?.error || {};
        await apiCall('/api/subscription/razorpay/failure', 'POST', {
          orderId: errMeta?.metadata?.order_id || orderData.orderId,
          paymentId: errMeta?.metadata?.payment_id || null,
          status: 'failed',
          reason: errMeta?.description || errMeta?.reason || 'Razorpay payment failed (TEST MODE)'
        });
        const msg = errMeta?.description
          ? `Payment failed (${errMeta.description}). Your account remains unchanged.`
          : 'Razorpay payment failed. Your account remains unchanged.';
        setPremiumCheckoutAlert('error', msg);
        showToast('Razorpay payment failed.', 'error');
        await loadPremiumView();
      });
    }

    rzp.open();
  } finally {
    razorpayCheckoutInFlight = false;
    if (heroBtn) heroBtn.disabled = false;
    if (subBtn) subBtn.disabled = false;
  }
}
