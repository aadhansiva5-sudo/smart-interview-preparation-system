const express = require('express');
const rateLimit = require('express-rate-limit');
const { dbAsync } = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const {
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
} = require('../services/communityService');

const router = express.Router();

// Every community endpoint strictly requires OTP-verified authentication
router.use(requireAuth);

// Per-user rate limiters for spam prevention
const postLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.COMMUNITY_POST_LIMIT || 15),
  standardHeaders: true,
  legacyHeaders: false,
  validate: { default: false },
  keyGenerator: (req) => `u-${req.session?.userId || req.ip}`,
  message: { success: false, error: 'Rate limit reached: Please wait before creating more community posts.' }
});

const commentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.COMMUNITY_COMMENT_LIMIT || 40),
  standardHeaders: true,
  legacyHeaders: false,
  validate: { default: false },
  keyGenerator: (req) => `u-${req.session?.userId || req.ip}`,
  message: { success: false, error: 'Rate limit reached: Please slow down commenting.' }
});

// GET /api/community/spaces - Topic spaces & post types catalog
router.get('/spaces', (req, res) => {
  res.json({ success: true, spaces: TOPIC_SPACES, postTypes: POST_TYPES });
});

// GET /api/community/posts - List community posts filtered by topic space, type, search, or bookmarks
router.get('/posts', async (req, res) => {
  try {
    const userId = req.session.userId;
    const { space = '', q = '', bookmarked = '', type = '' } = req.query;
    const posts = await listCommunityPosts(userId, {
      space: String(space),
      search: String(q),
      bookmarkedOnly: bookmarked === '1' || bookmarked === 'true',
      postType: String(type)
    });
    return res.json({ success: true, posts });
  } catch (err) {
    console.error('List Community Posts Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to load community discussions.' });
  }
});

// POST /api/community/posts - Create discussion post or shared coding solution
router.post('/posts', postLimiter, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { topicSpace, postType, title, content, codeSnippet, codeLanguage, codingQuestionId } = req.body || {};

    const result = await createCommunityPost(userId, {
      topicSpace,
      postType,
      title,
      content,
      codeSnippet,
      codeLanguage,
      codingQuestionId
    });
    if (result.error) {
      return res.status(400).json({ success: false, error: result.error });
    }
    return res.status(201).json({ success: true, post: result.post });
  } catch (err) {
    console.error('Create Post Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to create post.' });
  }
});

// GET /api/community/posts/:id/comments - List comments & nested replies
router.get('/posts/:id/comments', async (req, res) => {
  try {
    const comments = await getPostComments(req.session.userId, req.params.id);
    if (comments === null) {
      return res.status(404).json({ success: false, error: 'Discussion post not found.' });
    }
    return res.json({ success: true, comments });
  } catch (err) {
    console.error('List Comments Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to load comments.' });
  }
});

// POST /api/community/posts/:id/comments - Add comment or reply
router.post('/posts/:id/comments', commentLimiter, async (req, res) => {
  try {
    const { content, parentCommentId = null } = req.body || {};
    const out = await addPostComment(req.session.userId, req.params.id, { content, parentCommentId });
    if (out.notFound) return res.status(404).json({ success: false, error: 'Post not found.' });
    if (out.error) return res.status(400).json({ success: false, error: out.error });
    return res.status(201).json({ success: true, comment: out.comment, comments: out.comments });
  } catch (err) {
    console.error('Add Comment Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to submit comment.' });
  }
});

// POST /api/community/posts/:id/like - Toggle like
router.post('/posts/:id/like', async (req, res) => {
  try {
    const out = await togglePostLike(req.session.userId, req.params.id);
    if (!out) return res.status(404).json({ success: false, error: 'Post not found.' });
    return res.json({ success: true, data: out });
  } catch (err) {
    console.error('Toggle Like Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to update like.' });
  }
});

// POST /api/community/posts/:id/bookmark - Toggle bookmark
router.post('/posts/:id/bookmark', async (req, res) => {
  try {
    const out = await togglePostBookmark(req.session.userId, req.params.id);
    if (!out) return res.status(404).json({ success: false, error: 'Post not found.' });
    return res.json({ success: true, data: out });
  } catch (err) {
    console.error('Toggle Bookmark Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to update bookmark.' });
  }
});

// DELETE /api/community/posts/:id - Delete post (Author or Admin only)
router.delete('/posts/:id', async (req, res) => {
  try {
    const userRow = await dbAsync.get('SELECT is_admin FROM users WHERE id = ?', [req.session.userId]);
    const isAdmin = Boolean(userRow && userRow.is_admin === 1);
    const out = await deleteCommunityPost(req.session.userId, isAdmin, req.params.id);
    if (out.notFound) return res.status(404).json({ success: false, error: 'Post not found.' });
    if (out.forbidden) return res.status(403).json({ success: false, error: 'Forbidden: Only the post author or an administrator can delete this post.' });
    return res.json({ success: true });
  } catch (err) {
    console.error('Delete Post Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to delete post.' });
  }
});

// POST /api/community/posts/:id/report - Report post for moderation
router.post('/posts/:id/report', postLimiter, async (req, res) => {
  try {
    const { reason, details = '' } = req.body || {};
    const out = await reportCommunityPost(req.session.userId, req.params.id, { reason, details });
    if (out.notFound) return res.status(404).json({ success: false, error: 'Post not found.' });
    if (out.error) return res.status(400).json({ success: false, error: out.error });
    return res.json({ success: true, data: out });
  } catch (err) {
    console.error('Report Post Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to submit report.' });
  }
});

// GET /api/community/moderation/reports - Role-gated Admin Moderation Queue
router.get('/moderation/reports', requireAdmin, async (req, res) => {
  try {
    const reports = await listModerationQueue();
    return res.json({ success: true, reports });
  } catch (err) {
    console.error('Moderation Queue Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to load moderation queue.' });
  }
});

// POST /api/community/moderation/posts/:id/resolve - Role-gated Admin Moderation Action
router.post('/moderation/posts/:id/resolve', requireAdmin, async (req, res) => {
  try {
    const { action } = req.body || {};
    if (!['hide', 'restore', 'delete'].includes(action)) {
      return res.status(400).json({ success: false, error: 'Valid action (hide | restore | delete) is required.' });
    }
    const out = await resolveModerationAction(req.session.userId, req.params.id, action);
    if (!out) return res.status(404).json({ success: false, error: 'Post not found.' });
    return res.json({ success: true, data: out });
  } catch (err) {
    console.error('Moderation Resolve Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to resolve moderation action.' });
  }
});

// GET /api/community/groups - Browse study groups
router.get('/groups', async (req, res) => {
  try {
    const space = req.query.space ? String(req.query.space) : '';
    const groups = await listStudyGroups(req.session.userId, { space });
    return res.json({ success: true, groups });
  } catch (err) {
    console.error('List Study Groups Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to load study groups.' });
  }
});

// POST /api/community/groups - Create a study group
router.post('/groups', postLimiter, async (req, res) => {
  try {
    const { name, topicSpace, targetRole, description, maxMembers } = req.body || {};
    const out = await createStudyGroup(req.session.userId, { name, topicSpace, targetRole, description, maxMembers });
    if (out.error) return res.status(400).json({ success: false, error: out.error });
    return res.status(201).json({ success: true, group: out.group });
  } catch (err) {
    console.error('Create Study Group Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to create study group.' });
  }
});

// POST /api/community/groups/:id/join - Join / leave a study group
router.post('/groups/:id/join', async (req, res) => {
  try {
    const out = await toggleStudyGroupMembership(req.session.userId, req.params.id);
    if (out.notFound) return res.status(404).json({ success: false, error: 'Study group not found.' });
    if (out.full) return res.status(400).json({ success: false, error: 'This study group has reached capacity.' });
    return res.json({ success: true, data: out });
  } catch (err) {
    console.error('Join Study Group Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to update study group membership.' });
  }
});

// DELETE /api/community/groups/:id - Delete study group (Creator or Admin only)
router.delete('/groups/:id', async (req, res) => {
  try {
    const userRow = await dbAsync.get('SELECT is_admin FROM users WHERE id = ?', [req.session.userId]);
    const isAdmin = Boolean(userRow && userRow.is_admin === 1);
    const out = await deleteStudyGroup(req.session.userId, isAdmin, req.params.id);
    if (out.notFound) return res.status(404).json({ success: false, error: 'Study group not found.' });
    if (out.forbidden) return res.status(403).json({ success: false, error: 'Forbidden: Only the group creator or an admin can delete this group.' });
    return res.json({ success: true });
  } catch (err) {
    console.error('Delete Study Group Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to delete study group.' });
  }
});

module.exports = router;
