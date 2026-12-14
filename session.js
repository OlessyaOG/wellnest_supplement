export const projectUrl = 'https://bsmkzeptgjgqgxirenax.supabase.co';
export const publishableKey = 'sb_publishable_RCCqipe1Z0eRfeS--M7d4g_YQhfcbWs';

export const accountSession = (async () => {
  const {createClient} = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.3/+esm');
  const client = createClient(projectUrl, publishableKey, {auth: {flowType: 'pkce'}});
  const {data: {session}} = await client.auth.getSession();
  const user = session ? (await client.auth.getUser()).data.user : null;
  return {client, user};
})();

export async function checkAdmin(client) {
  const {data, error} = await client.rpc('is_wellnest_admin');
  return {isAdmin: data === true && !error, error};
}

export function accountFirstName(user) {
  const metadata = user.user_metadata ?? {};
  const name = metadata.wellnest_first_name ?? metadata.given_name
    ?? (metadata.full_name ?? metadata.name ?? '').trim().split(/\s+/)[0];
  return name.trim();
}

export function accountGreeting(firstName) {
  return `Hi ${firstName || 'there'}!`;
}

function activityKey(user) {
  return `wellnest-activity:${user.id}`;
}

export function readActivity(user) {
  try {
    const saved = JSON.parse(localStorage.getItem(activityKey(user)));
    if (Array.isArray(saved?.supplements)) return saved;
  } catch {
    // The profile can still open without browser storage.
  }
  return {supplements: [], quiz: null};
}

export function writeActivity(user, changes) {
  const next = {...readActivity(user), ...changes};
  localStorage.setItem(activityKey(user), JSON.stringify(next));
  return next;
}
