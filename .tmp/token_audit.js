require('dotenv/config');
const pool = require('./dist/db/pool').default;
(async () => {
  const errorGroups = await pool.query(`
    SELECT agent_id, COALESCE(detail, '(no detail)') AS detail, COUNT(*)::int AS count
    FROM agent_activity_log
    WHERE event = 'error' AND created_at >= NOW() - INTERVAL '48 hours'
    GROUP BY agent_id, COALESCE(detail, '(no detail)')
    ORDER BY count DESC, MAX(created_at) DESC
    LIMIT 12
  `);

  const recentErrors = await pool.query(`
    SELECT to_char(created_at AT TIME ZONE 'Australia/Sydney', 'YYYY-MM-DD HH24:MI:SS') AS ts,
           agent_id, LEFT(COALESCE(detail, '(no detail)'), 220) AS detail
    FROM agent_activity_log
    WHERE event = 'error' AND created_at >= NOW() - INTERVAL '48 hours'
    ORDER BY created_at DESC
    LIMIT 12
  `);

  const tokenStats = await pool.query(`
    WITH riley_invokes AS (
      SELECT created_at,
             detail,
             LEAD(created_at) OVER (ORDER BY created_at) AS next_created_at
      FROM agent_activity_log
      WHERE agent_id = 'executive-assistant'
        AND event = 'invoke'
        AND created_at >= NOW() - INTERVAL '72 hours'
    ),
    recent_invokes AS (
      SELECT * FROM riley_invokes ORDER BY created_at DESC LIMIT 25
    ),
    per_task AS (
      SELECT
        r.created_at,
        LEFT(COALESCE(r.detail, '(no detail)'), 160) AS prompt,
        COALESCE(SUM(COALESCE(a.tokens_in, 0) + COALESCE(a.tokens_out, 0)), 0)::int AS end_to_end_tokens,
        COALESCE(SUM(CASE WHEN a.agent_id = 'executive-assistant' THEN COALESCE(a.tokens_in, 0) + COALESCE(a.tokens_out, 0) ELSE 0 END), 0)::int AS riley_tokens,
        COUNT(*) FILTER (WHERE a.event = 'tool')::int AS tool_events,
        COUNT(DISTINCT a.agent_id) FILTER (WHERE a.event IN ('invoke','tool','response'))::int AS agents_involved
      FROM recent_invokes r
      LEFT JOIN agent_activity_log a
        ON a.created_at >= r.created_at
       AND (r.next_created_at IS NULL OR a.created_at < r.next_created_at)
      GROUP BY r.created_at, r.detail
    )
    SELECT
      COUNT(*)::int AS task_count,
      ROUND(AVG(end_to_end_tokens))::int AS avg_end_to_end_tokens,
      ROUND(AVG(riley_tokens))::int AS avg_riley_tokens,
      ROUND(AVG(tool_events), 1) AS avg_tool_events,
      ROUND(AVG(agents_involved), 1) AS avg_agents_involved,
      MAX(end_to_end_tokens)::int AS max_end_to_end_tokens,
      PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY end_to_end_tokens)::int AS median_end_to_end_tokens
    FROM per_task
  `);

  const heavyTasks = await pool.query(`
    WITH riley_invokes AS (
      SELECT created_at,
             detail,
             LEAD(created_at) OVER (ORDER BY created_at) AS next_created_at
      FROM agent_activity_log
      WHERE agent_id = 'executive-assistant'
        AND event = 'invoke'
        AND created_at >= NOW() - INTERVAL '72 hours'
    ),
    recent_invokes AS (
      SELECT * FROM riley_invokes ORDER BY created_at DESC LIMIT 25
    )
    SELECT
      to_char(r.created_at AT TIME ZONE 'Australia/Sydney', 'MM-DD HH24:MI') AS ts,
      LEFT(COALESCE(r.detail, '(no detail)'), 120) AS prompt,
      COALESCE(SUM(COALESCE(a.tokens_in, 0) + COALESCE(a.tokens_out, 0)), 0)::int AS end_to_end_tokens,
      COUNT(*) FILTER (WHERE a.event = 'tool')::int AS tool_events,
      COUNT(DISTINCT a.agent_id) FILTER (WHERE a.event IN ('invoke','tool','response'))::int AS agents_involved
    FROM recent_invokes r
    LEFT JOIN agent_activity_log a
      ON a.created_at >= r.created_at
     AND (r.next_created_at IS NULL OR a.created_at < r.next_created_at)
    GROUP BY r.created_at, r.detail
    ORDER BY end_to_end_tokens DESC
    LIMIT 8
  `);

  console.log('ERROR_GROUPS=' + JSON.stringify(errorGroups.rows));
  console.log('RECENT_ERRORS=' + JSON.stringify(recentErrors.rows));
  console.log('RILEY_TASK_TOKEN_STATS=' + JSON.stringify(tokenStats.rows[0] || {}));
  console.log('HEAVIEST_RILEY_TASKS=' + JSON.stringify(heavyTasks.rows));
  await pool.end();
})().catch(async (err) => {
  console.error('TOKEN_AUDIT_FATAL=' + (err && err.stack ? err.stack : err));
  try { await pool.end(); } catch {}
  process.exit(1);
});
