const { dbAsync } = require('../db');

const TOPIC_SPACES = [
  'DSA & Coding',
  'Aptitude & Reasoning',
  'System Design & CS Core',
  'Interview Experiences',
  'Resume & Career Tips'
];

const POST_TYPES = ['discussion', 'solution', 'question', 'experience'];

const BLOCKED_SPAM_PATTERNS = [
  /\b(buy\s+followers|free\s+crypto|whatsapp\s+me\s+for\s+hack|telegram\s+leak|guaranteed\s+backdoor)\b/i,
  /(.)\1{14,}/ // 15+ repeated identical characters spam
];

/**
 * Strips potentially dangerous HTML/script control sequences before storing text.
 * Frontend also enforces escapeHtml() on every render.
 */
function sanitizePlainText(input, maxLen = 4000) {
  return String(input || '')
    .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .trim()
    .slice(0, maxLen);
}

function checkSpamAndModeration(text) {
  const str = String(text || '');
  const urls = str.match(/https?:\/\/[^\s]+/gi) || [];
  if (urls.length >= 3) {
    return 'Spam protection: Posts cannot contain 3 or more external links.';
  }
  for (const rx of BLOCKED_SPAM_PATTERNS) {
    if (rx.test(str)) {
      return 'Content blocked by automated moderation filter (spam or repeated character flood).';
    }
  }
  return null;
}

function makeInitials(name) {
  const parts = String(name || 'S').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0] || 'S').slice(0, 2).toUpperCase();
}

async function listCommunityPosts(userId, { space = '', search = '', bookmarkedOnly = false, postType = '' } = {}) {
  const conditions = ['p.is_hidden = 0'];
  const params = [];

  if (space && space !== 'All' && space !== 'All Spaces') {
    conditions.push('p.topic_space = ?');
    params.push(space);
  }
  if (postType && POST_TYPES.includes(postType)) {
    conditions.push('p.post_type = ?');
    params.push(postType);
  }
  if (search && search.trim()) {
    conditions.push('(lower(p.title) LIKE ? OR lower(p.content) LIKE ?)');
    const q = `%${search.trim().toLowerCase()}%`;
    params.push(q, q);
  }
  if (bookmarkedOnly) {
    conditions.push('EXISTS (SELECT 1 FROM community_post_bookmarks pb WHERE pb.post_id = p.id AND pb.user_id = ?)');
    params.push(userId);
  }

  const rows = await dbAsync.all(
    `SELECT p.id, p.user_id, p.topic_space, p.post_type, p.title, p.content,
            p.code_snippet, p.code_language, p.coding_question_id, p.report_count, p.created_at,
            u.name AS author_name, u.avatar_color AS author_avatar_color, u.target_role AS author_role,
            cq.title AS coding_question_title,
            (SELECT COUNT(*) FROM community_post_likes pl WHERE pl.post_id = p.id) AS like_count,
            (SELECT COUNT(*) FROM community_comments c WHERE c.post_id = p.id AND c.is_hidden = 0) AS comment_count,
            EXISTS(SELECT 1 FROM community_post_likes pl2 WHERE pl2.post_id = p.id AND pl2.user_id = ?) AS liked_by_me,
            EXISTS(SELECT 1 FROM community_post_bookmarks pb2 WHERE pb2.post_id = p.id AND pb2.user_id = ?) AS bookmarked_by_me
     FROM community_posts p
     JOIN users u ON u.id = p.user_id
     LEFT JOIN coding_questions cq ON cq.id = p.coding_question_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY p.created_at DESC, p.id DESC
     LIMIT 40`,
    [userId, userId, ...params]
  );

  // Never expose author email or sensitive credentials
  return rows.map(r => ({
    id: r.id,
    topicSpace: r.topic_space,
    postType: r.post_type,
    title: r.title,
    content: r.content,
    codeSnippet: r.code_snippet || '',
    codeLanguage: r.code_language || '',
    codingQuestionId: r.coding_question_id || null,
    codingQuestionTitle: r.coding_question_title || '',
    likeCount: Number(r.like_count || 0),
    commentCount: Number(r.comment_count || 0),
    likedByMe: Boolean(r.liked_by_me),
    bookmarkedByMe: Boolean(r.bookmarked_by_me),
    isOwnPost: Number(r.user_id) === Number(userId),
    authorName: r.author_name || 'Student',
    authorInitials: makeInitials(r.author_name),
    authorAvatarColor: r.author_avatar_color || 'blue',
    authorRole: r.author_role || 'Placement Candidate',
    createdAt: r.created_at
  }));
}

async function createCommunityPost(userId, { topicSpace, postType = 'discussion', title, content, codeSnippet = '', codeLanguage = '', codingQuestionId = null }) {
  const space = TOPIC_SPACES.includes(topicSpace) ? topicSpace : 'DSA & Coding';
  const type = POST_TYPES.includes(postType) ? postType : 'discussion';
  const cleanTitle = sanitizePlainText(title, 160);
  const cleanContent = sanitizePlainText(content, 4000);
  const cleanCode = String(codeSnippet || '').slice(0, 6000);
  const cleanLang = ['python', 'java', 'cpp', 'javascript', 'sql', ''].includes(String(codeLanguage || '').toLowerCase())
    ? String(codeLanguage || '').toLowerCase()
    : '';

  if (cleanTitle.length < 4 || cleanContent.length < 8) {
    return { error: 'Post title (4+ chars) and content (8+ chars) are required.' };
  }

  const spamErr = checkSpamAndModeration(`${cleanTitle} ${cleanContent}`);
  if (spamErr) {
    return { error: spamErr };
  }

  // Duplicate spam prevention within last 15 minutes
  const dup = await dbAsync.get(
    `SELECT id FROM community_posts
     WHERE user_id = ? AND lower(title) = lower(?) AND created_at >= datetime('now', '-15 minutes')`,
    [userId, cleanTitle]
  );
  if (dup) {
    return { error: 'Duplicate post blocked: Please wait before posting the same title again.' };
  }

  const cqId = codingQuestionId && Number.isInteger(Number(codingQuestionId)) ? Number(codingQuestionId) : null;
  const ins = await dbAsync.run(
    `INSERT INTO community_posts (user_id, topic_space, post_type, title, content, code_snippet, code_language, coding_question_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, space, type, cleanTitle, cleanContent, cleanCode, cleanLang, cqId]
  );

  const list = await listCommunityPosts(userId, {});
  return { post: list.find(p => p.id === ins.id) || { id: ins.id } };
}

async function getPostComments(userId, postId) {
  const post = await dbAsync.get('SELECT id, is_hidden FROM community_posts WHERE id = ?', [postId]);
  if (!post || post.is_hidden === 1) return null;

  const rows = await dbAsync.all(
    `SELECT c.id, c.post_id, c.user_id, c.parent_comment_id, c.content, c.created_at,
            u.name AS author_name, u.avatar_color AS author_avatar_color, u.target_role AS author_role
     FROM community_comments c
     JOIN users u ON u.id = c.user_id
     WHERE c.post_id = ? AND c.is_hidden = 0
     ORDER BY c.created_at ASC, c.id ASC`,
    [postId]
  );

  return rows.map(c => ({
    id: c.id,
    postId: c.post_id,
    parentCommentId: c.parent_comment_id || null,
    content: c.content,
    isOwnComment: Number(c.user_id) === Number(userId),
    authorName: c.author_name || 'Student',
    authorInitials: makeInitials(c.author_name),
    authorAvatarColor: c.author_avatar_color || 'blue',
    authorRole: c.author_role || 'Candidate',
    createdAt: c.created_at
  }));
}

async function addPostComment(userId, postId, { content, parentCommentId = null }) {
  const post = await dbAsync.get('SELECT id, is_hidden FROM community_posts WHERE id = ?', [postId]);
  if (!post || post.is_hidden === 1) return { notFound: true };

  const clean = sanitizePlainText(content, 1200);
  if (clean.length < 2) return { error: 'Comment must be at least 2 characters.' };

  const spamErr = checkSpamAndModeration(clean);
  if (spamErr) return { error: spamErr };

  const parentId = parentCommentId && Number.isInteger(Number(parentCommentId)) ? Number(parentCommentId) : null;
  const ins = await dbAsync.run(
    'INSERT INTO community_comments (post_id, user_id, parent_comment_id, content) VALUES (?, ?, ?, ?)',
    [postId, userId, parentId, clean]
  );

  const comments = await getPostComments(userId, postId);
  return { comment: (comments || []).find(c => c.id === ins.id), comments };
}

async function togglePostLike(userId, postId) {
  const post = await dbAsync.get('SELECT id, is_hidden FROM community_posts WHERE id = ?', [postId]);
  if (!post || post.is_hidden === 1) return null;

  const existing = await dbAsync.get('SELECT id FROM community_post_likes WHERE post_id = ? AND user_id = ?', [postId, userId]);
  if (existing) {
    await dbAsync.run('DELETE FROM community_post_likes WHERE id = ?', [existing.id]);
  } else {
    await dbAsync.run('INSERT INTO community_post_likes (post_id, user_id) VALUES (?, ?)', [postId, userId]);
  }
  const cnt = await dbAsync.get('SELECT COUNT(*) AS c FROM community_post_likes WHERE post_id = ?', [postId]);
  return { postId: Number(postId), liked: !existing, likeCount: Number(cnt?.c || 0) };
}

async function togglePostBookmark(userId, postId) {
  const post = await dbAsync.get('SELECT id, is_hidden FROM community_posts WHERE id = ?', [postId]);
  if (!post || post.is_hidden === 1) return null;

  const existing = await dbAsync.get('SELECT id FROM community_post_bookmarks WHERE post_id = ? AND user_id = ?', [postId, userId]);
  if (existing) {
    await dbAsync.run('DELETE FROM community_post_bookmarks WHERE id = ?', [existing.id]);
  } else {
    await dbAsync.run('INSERT INTO community_post_bookmarks (post_id, user_id) VALUES (?, ?)', [postId, userId]);
  }
  return { postId: Number(postId), bookmarked: !existing };
}

async function deleteCommunityPost(userId, isAdmin, postId) {
  const post = await dbAsync.get('SELECT id, user_id FROM community_posts WHERE id = ?', [postId]);
  if (!post) return { notFound: true };
  if (Number(post.user_id) !== Number(userId) && !isAdmin) {
    return { forbidden: true };
  }
  await dbAsync.run('DELETE FROM community_posts WHERE id = ?', [postId]);
  return { deleted: true };
}

async function reportCommunityPost(userId, postId, { reason, details = '' }) {
  const post = await dbAsync.get('SELECT id, user_id FROM community_posts WHERE id = ?', [postId]);
  if (!post) return { notFound: true };
  if (Number(post.user_id) === Number(userId)) {
    return { error: 'You cannot report your own post; delete it directly instead.' };
  }

  const cleanReason = sanitizePlainText(reason, 120);
  const cleanDetails = sanitizePlainText(details, 500);
  if (cleanReason.length < 3) return { error: 'Please specify a clear report reason.' };

  const ins = await dbAsync.run(
    `INSERT OR IGNORE INTO community_reports (post_id, reporter_user_id, reason, details)
     VALUES (?, ?, ?, ?)`,
    [postId, userId, cleanReason, cleanDetails]
  );

  if (!ins || ins.changes === 0) {
    return { error: 'You have already reported this post.' };
  }

  await dbAsync.run('UPDATE community_posts SET report_count = report_count + 1 WHERE id = ?', [postId]);
  const updated = await dbAsync.get('SELECT report_count FROM community_posts WHERE id = ?', [postId]);

  // Auto-hide threshold (>= 3 distinct authenticated reporters) pending admin review
  let autoHidden = false;
  if (Number(updated?.report_count || 0) >= 3) {
    await dbAsync.run('UPDATE community_posts SET is_hidden = 1 WHERE id = ?', [postId]);
    autoHidden = true;
  }

  return { reported: true, reportCount: Number(updated?.report_count || 1), autoHidden };
}

async function listModerationQueue() {
  return dbAsync.all(
    `SELECT r.id AS report_id, r.post_id, r.reason, r.details, r.status, r.created_at,
            p.title AS post_title, p.content AS post_content, p.topic_space, p.is_hidden, p.report_count,
            u.name AS author_name
     FROM community_reports r
     JOIN community_posts p ON p.id = r.post_id
     JOIN users u ON u.id = p.user_id
     WHERE r.status = 'open'
     ORDER BY r.created_at DESC`
  );
}

async function resolveModerationAction(adminUserId, postId, action) {
  const post = await dbAsync.get('SELECT id FROM community_posts WHERE id = ?', [postId]);
  if (!post) return null;

  if (action === 'hide') {
    await dbAsync.run('UPDATE community_posts SET is_hidden = 1 WHERE id = ?', [postId]);
  } else if (action === 'restore') {
    await dbAsync.run('UPDATE community_posts SET is_hidden = 0, report_count = 0 WHERE id = ?', [postId]);
  } else if (action === 'delete') {
    await dbAsync.run('DELETE FROM community_posts WHERE id = ?', [postId]);
    return { postId: Number(postId), action: 'deleted' };
  }

  await dbAsync.run(
    'UPDATE community_reports SET status = ?, reviewed_by = ? WHERE post_id = ?',
    ['resolved', adminUserId, postId]
  );
  return { postId: Number(postId), action };
}

async function listStudyGroups(userId, { space = '' } = {}) {
  const cond = ['g.is_archived = 0'];
  const params = [userId];
  if (space && space !== 'All' && space !== 'All Spaces') {
    cond.push('g.topic_space = ?');
    params.push(space);
  }

  const rows = await dbAsync.all(
    `SELECT g.id, g.creator_user_id, g.name, g.topic_space, g.target_role, g.description, g.max_members, g.created_at,
            u.name AS creator_name,
            (SELECT COUNT(*) FROM study_group_members gm WHERE gm.group_id = g.id) AS member_count,
            EXISTS(SELECT 1 FROM study_group_members gm2 WHERE gm2.group_id = g.id AND gm2.user_id = ?) AS is_member
     FROM study_groups g
     JOIN users u ON u.id = g.creator_user_id
     WHERE ${cond.join(' AND ')}
     ORDER BY g.created_at DESC
     LIMIT 30`,
    params
  );

  return rows.map(g => ({
    id: g.id,
    name: g.name,
    topicSpace: g.topic_space,
    targetRole: g.target_role,
    description: g.description,
    maxMembers: g.max_members,
    memberCount: Number(g.member_count || 0),
    isMember: Boolean(g.is_member),
    isCreator: Number(g.creator_user_id) === Number(userId),
    creatorName: g.creator_name || 'Student',
    createdAt: g.created_at
  }));
}

async function createStudyGroup(userId, { name, topicSpace, targetRole = 'Full Stack Developer', description, maxMembers = 25 }) {
  const cleanName = sanitizePlainText(name, 90);
  const cleanDesc = sanitizePlainText(description, 600);
  const space = TOPIC_SPACES.includes(topicSpace) ? topicSpace : 'DSA & Coding';
  const cap = Math.min(100, Math.max(3, Math.round(Number(maxMembers) || 25)));

  if (cleanName.length < 3 || cleanDesc.length < 10) {
    return { error: 'Group name (3+ chars) and description (10+ chars) are required.' };
  }
  const spamErr = checkSpamAndModeration(`${cleanName} ${cleanDesc}`);
  if (spamErr) return { error: spamErr };

  const ins = await dbAsync.run(
    `INSERT INTO study_groups (creator_user_id, name, topic_space, target_role, description, max_members)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [userId, cleanName, space, sanitizePlainText(targetRole, 60) || 'Full Stack Developer', cleanDesc, cap]
  );

  await dbAsync.run(
    `INSERT OR IGNORE INTO study_group_members (group_id, user_id, role) VALUES (?, ?, 'creator')`,
    [ins.id, userId]
  );

  const list = await listStudyGroups(userId, {});
  return { group: list.find(g => g.id === ins.id) };
}

async function toggleStudyGroupMembership(userId, groupId) {
  const grp = await dbAsync.get('SELECT id, max_members, is_archived FROM study_groups WHERE id = ?', [groupId]);
  if (!grp || grp.is_archived === 1) return { notFound: true };

  const existing = await dbAsync.get('SELECT id, role FROM study_group_members WHERE group_id = ? AND user_id = ?', [groupId, userId]);
  if (existing) {
    await dbAsync.run('DELETE FROM study_group_members WHERE id = ?', [existing.id]);
    const cnt = await dbAsync.get('SELECT COUNT(*) AS c FROM study_group_members WHERE group_id = ?', [groupId]);
    return { groupId: Number(groupId), joined: false, memberCount: Number(cnt?.c || 0) };
  }

  const cntRow = await dbAsync.get('SELECT COUNT(*) AS c FROM study_group_members WHERE group_id = ?', [groupId]);
  if (Number(cntRow?.c || 0) >= grp.max_members) {
    return { full: true };
  }

  await dbAsync.run(`INSERT INTO study_group_members (group_id, user_id, role) VALUES (?, ?, 'member')`, [groupId, userId]);
  return { groupId: Number(groupId), joined: true, memberCount: Number(cntRow?.c || 0) + 1 };
}

async function deleteStudyGroup(userId, isAdmin, groupId) {
  const grp = await dbAsync.get('SELECT id, creator_user_id FROM study_groups WHERE id = ?', [groupId]);
  if (!grp) return { notFound: true };
  if (Number(grp.creator_user_id) !== Number(userId) && !isAdmin) {
    return { forbidden: true };
  }
  await dbAsync.run('DELETE FROM study_groups WHERE id = ?', [groupId]);
  return { deleted: true };
}

module.exports = {
  TOPIC_SPACES,
  POST_TYPES,
  listCommunityPosts,
  createCommunityPost,
  getPostComments,
  addPostComment,
  togglePostLike,
  togglePostBookmark,
  deleteCommunityPost,
  reportCommunityPost,
  listModerationQueue,
  resolveModerationAction,
  listStudyGroups,
  createStudyGroup,
  toggleStudyGroupMembership,
  deleteStudyGroup
};
