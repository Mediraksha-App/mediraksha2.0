import { pool } from '../../config/db.js';
import { PUBLIC_STATUSES, clampPage } from './healthhubService.js';

const HISTORY_LIMIT = 20;

const CARD_COLS = `c.id, c.name, c.slug, c.short_description, cat.name AS category_name, cat.slug AS category_slug`;

// Resolves a public condition id from either a numeric id or slug. Returns null when
// the condition does not exist or is not publicly visible.
export const resolvePublicConditionId = async ({ conditionId, slug }) => {
  if (conditionId !== undefined && conditionId !== null) {
    const id = Number(conditionId);
    if (!Number.isInteger(id) || id < 1) return null;
    const { rows } = await pool.query('SELECT id FROM health_conditions WHERE id = $1 AND status = ANY($2)', [id, PUBLIC_STATUSES]);
    return rows[0]?.id ?? null;
  }
  if (typeof slug === 'string' && slug) {
    const { rows } = await pool.query('SELECT id FROM health_conditions WHERE slug = $1 AND status = ANY($2)', [slug, PUBLIC_STATUSES]);
    return rows[0]?.id ?? null;
  }
  return null;
};

// ── Bookmarks (always scoped to the authenticated user's id) ──────────────────

export const addBookmark = async (userId, conditionId) => {
  const { rowCount } = await pool.query(
    `INSERT INTO health_bookmarks (user_id, condition_id) VALUES ($1,$2) ON CONFLICT (user_id, condition_id) DO NOTHING`,
    [userId, conditionId]
  );
  return rowCount === 1; // false => already bookmarked
};

export const removeBookmark = async (userId, conditionId) => {
  const { rowCount } = await pool.query('DELETE FROM health_bookmarks WHERE user_id = $1 AND condition_id = $2', [userId, conditionId]);
  return rowCount > 0;
};

export const listBookmarks = async (userId, { page, limit }) => {
  const pg = clampPage(page, limit);
  const [{ rows: items }, { rows: cnt }] = await Promise.all([
    pool.query(
      `SELECT ${CARD_COLS}, b.created_at AS bookmarked_at
         FROM health_bookmarks b
         JOIN health_conditions c ON c.id = b.condition_id AND c.status = ANY($2)
         JOIN health_categories cat ON cat.id = c.category_id
        WHERE b.user_id = $1 ORDER BY b.created_at DESC LIMIT $3 OFFSET $4`,
      [userId, PUBLIC_STATUSES, pg.limit, pg.offset]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS total FROM health_bookmarks b
         JOIN health_conditions c ON c.id = b.condition_id AND c.status = ANY($2) WHERE b.user_id = $1`,
      [userId, PUBLIC_STATUSES]
    ),
  ]);
  const total = cnt[0].total;
  return { items, pagination: { page: pg.page, limit: pg.limit, total, totalPages: Math.max(1, Math.ceil(total / pg.limit)) } };
};

export const isBookmarked = async (userId, conditionId) => {
  const { rowCount } = await pool.query('SELECT 1 FROM health_bookmarks WHERE user_id = $1 AND condition_id = $2', [userId, conditionId]);
  return rowCount > 0;
};

// IDs only: lets the UI mark saved items on listing pages without leaking anything else.
export const listBookmarkedIds = async (userId) => {
  const { rows } = await pool.query('SELECT condition_id FROM health_bookmarks WHERE user_id = $1', [userId]);
  return rows.map((r) => r.condition_id);
};

// ── Recently viewed ──────────────────────────────────────────────────────────

export const recordRecentlyViewed = async (userId, conditionId) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO health_recently_viewed (user_id, condition_id, viewed_at) VALUES ($1,$2,NOW())
       ON CONFLICT (user_id, condition_id) DO UPDATE SET viewed_at = NOW()`,
      [userId, conditionId]
    );
    await client.query(
      `DELETE FROM health_recently_viewed WHERE user_id = $1 AND id NOT IN (
         SELECT id FROM health_recently_viewed WHERE user_id = $1 ORDER BY viewed_at DESC, id DESC LIMIT $2)`,
      [userId, HISTORY_LIMIT]
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

export const listRecentlyViewed = async (userId, limit = 10) => {
  const { rows } = await pool.query(
    `SELECT ${CARD_COLS}, rv.viewed_at
       FROM health_recently_viewed rv
       JOIN health_conditions c ON c.id = rv.condition_id AND c.status = ANY($2)
       JOIN health_categories cat ON cat.id = c.category_id
      WHERE rv.user_id = $1 ORDER BY rv.viewed_at DESC LIMIT $3`,
    [userId, PUBLIC_STATUSES, Math.min(HISTORY_LIMIT, Math.max(1, limit))]
  );
  return rows;
};

export const removeRecentlyViewed = async (userId, conditionId) => {
  const { rowCount } = await pool.query('DELETE FROM health_recently_viewed WHERE user_id = $1 AND condition_id = $2', [userId, conditionId]);
  return rowCount > 0;
};

export const clearRecentlyViewed = async (userId) => {
  await pool.query('DELETE FROM health_recently_viewed WHERE user_id = $1', [userId]);
};
