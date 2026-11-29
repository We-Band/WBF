import { sql } from '../_lib/db.js';
import { EMPTY_TEAM_TTL_DAYS, error, json } from '../_lib/http.js';

/**
 * GET /api/cron/cleanup
 * Vercel Cron이 하루 한 번 호출한다. members는 cascade로 함께 지워진다.
 * - 만료된 팀 삭제
 * - 생성 후 하루가 지나도록 멤버가 한 명도 없는(아무도 일정을 저장하지 않은) 팀 삭제
 * CRON_SECRET 환경변수가 있으면 Vercel이 `Authorization: Bearer <CRON_SECRET>`을 붙여 보낸다.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;

  if (secret && request.headers.get('authorization') !== `Bearer ${secret}`) {
    return error(401, 'unauthorized');
  }

  const expired = await sql`delete from teams where expires_at <= now()`;

  const empty = await sql`
    delete from teams t
    where t.created_at <= now() - make_interval(days => ${EMPTY_TEAM_TTL_DAYS})
      and not exists (select 1 from members m where m.team_id = t.id)
  `;

  return json({
    deletedExpiredTeams: expired.count,
    deletedEmptyTeams: empty.count,
  });
}
