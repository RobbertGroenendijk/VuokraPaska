// One place for saving and loading reports.
// With Supabase keys in src/config.js, reports are shared with everyone and posting needs a Google sign-in.
// Without them, the app falls back to demo mode: reports stay in this browser (see db.js).
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../config.js';
import * as local from './db.js';

const BUCKET = 'report-media';
const DEMO_KEY = 'vuokrapaska:demo';

// Demo mode is on unless this browser has switched it off in Settings (or Supabase isn't set up at all).
export const isConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase?.createClient);
function readDemo() {
  try {
    const v = localStorage.getItem(DEMO_KEY);
    return v === null ? true : v === '1';
  } catch {
    return true;
  }
}
export const isDemo = !isConfigured || readDemo();
export const isLive = !isDemo;

export function setDemoMode(on) {
  try {
    localStorage.setItem(DEMO_KEY, on ? '1' : '0');
  } catch {}
  location.reload();
}

let client = null;
function sb() {
  client ??= window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}

function friendly(error) {
  const msg = error?.message || String(error);
  if (/3 reports per year/.test(msg)) return LIMIT_MESSAGE;
  if (/anonymous sign-ins are disabled/i.test(msg)) return 'Posting is switched off on the server right now.';
  if (/JWT|not authenticated|row-level security/i.test(msg)) return 'Please sign in again and retry.';
  if (/Payload too large|exceeded the maximum/i.test(msg)) return 'One of the files is too large (max 50 MB).';
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'No connection to the server. Check your internet and try again.';
  return msg;
}

export const MAX_POSTS_PER_YEAR = 3;
const LIMIT_MESSAGE = `You've already posted ${MAX_POSTS_PER_YEAR} reports in the last 12 months. That's the limit, to keep the map fair.`;

// Everyone posts with an invisible anonymous account, created the first time it's needed.
// It lives in this browser, which is what lets people delete their own posts later.
async function ensureUser() {
  const { data } = await sb().auth.getSession();
  if (data.session?.user) return data.session.user;
  const { data: created, error } = await sb().auth.signInAnonymously();
  if (error) throw new Error(friendly(error));
  return created.user;
}

// How many reports this browser/connection may still post in the coming 12 months.
export async function postsRemaining() {
  if (!isLive) return Infinity;
  await ensureUser();
  const { data, error } = await sb().rpc('posts_remaining');
  if (error) throw new Error(friendly(error));
  return data;
}

const publicUrl = (path) => sb().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

function fromRow(r) {
  return {
    id: r.id,
    userId: r.user_id,
    createdAt: r.created_at,
    latlng: [r.lat, r.lng],
    address: r.address,
    unit: r.unit,
    viaAgency: r.via_agency,
    agency: r.agency,
    disputeFiled: r.dispute_filed,
    disputeUrl: r.dispute_url || '',
    category: r.category,
    categories: r.categories?.length ? r.categories : [r.category],
    title: r.title,
    when: r.happened_on,
    whenEnd: r.happened_until,
    ongoing: r.ongoing,
    story: r.story,
    media: (r.media || []).map((m) => ({ ...m, url: publicUrl(m.path) })),
  };
}

function extension(m) {
  const fromName = /\.([a-z0-9]{1,5})$/i.exec(m.name || '')?.[1];
  const fromType = { 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'image/jpeg': 'jpg', 'video/quicktime': 'mov' }[m.type] || m.type?.split('/')[1]?.split(';')[0];
  return (fromName || fromType || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5);
}

// ---------- Reports ----------

export async function listReports() {
  if (!isLive) {
    const rows = await local.listComplaints();
    return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const { data, error } = await sb().from('reports').select('*').order('created_at', { ascending: false }).limit(5000);
  if (error) throw new Error(friendly(error));
  return data.map(fromRow);
}

// draft: the form's report, with media items holding Blobs. onProgress(done, total) reports upload progress.
export async function createReport(draft, onProgress = () => {}) {
  if (!isLive) {
    await local.saveComplaint(draft);
    return draft;
  }
  const user = await ensureUser();
  // Check the yearly limit before uploading anything.
  if ((await postsRemaining()) <= 0) throw new Error(LIMIT_MESSAGE);

  const id = crypto.randomUUID();
  const uploaded = [];
  const media = [];
  try {
    for (const [i, m] of draft.media.entries()) {
      onProgress(i, draft.media.length);
      const path = `${user.id}/${id}/${m.id}.${extension(m)}`;
      const { error } = await sb().storage.from(BUCKET).upload(path, m.blob, { contentType: m.type || undefined, upsert: false });
      if (error) throw error;
      uploaded.push(path);
      media.push({ id: m.id, kind: m.kind, name: m.name, type: m.type, size: m.size, path });
    }
    onProgress(draft.media.length, draft.media.length);
    const { data, error } = await sb()
      .from('reports')
      .insert({
        id,
        lat: draft.latlng[0],
        lng: draft.latlng[1],
        address: draft.address,
        unit: draft.unit,
        via_agency: draft.viaAgency,
        agency: draft.agency,
        dispute_filed: Boolean(draft.disputeFiled),
        dispute_url: draft.disputeUrl || null,
        category: draft.categories[0],
        categories: draft.categories,
        title: draft.title,
        happened_on: draft.when || null,
        happened_until: draft.whenEnd || null,
        ongoing: Boolean(draft.ongoing),
        story: draft.story,
        media,
      })
      .select()
      .single();
    if (error) throw error;
    return fromRow(data);
  } catch (e) {
    if (uploaded.length) await sb().storage.from(BUCKET).remove(uploaded);
    throw new Error(friendly(e));
  }
}

export async function deleteReport(report) {
  if (!isLive) return local.deleteComplaint(report.id);
  const { error } = await sb().from('reports').delete().eq('id', report.id);
  if (error) throw new Error(friendly(error));
  const paths = (report.media || []).map((m) => m.path).filter(Boolean);
  if (paths.length) await sb().storage.from(BUCKET).remove(paths);
}

// Posts this browser has reported, so the button can show "Reported" after a reload.
const FLAGGED_KEY = 'vuokrapaska:flagged';
export function flaggedIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(FLAGGED_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

// Reports a post that breaks the rules. Live: saved for the admin in Supabase (needs sign-in).
// Demo mode: kept in this browser only, so the flow can be tried out.
export async function flagReport(reportId, reason) {
  if (isLive) {
    await ensureUser();
    const { error } = await sb().from('report_flags').insert({ report_id: reportId, reason: reason.slice(0, 500) });
    if (error && error.code !== '23505') throw new Error(friendly(error)); // 23505: already reported by this user
  } else {
    try {
      const list = JSON.parse(localStorage.getItem('vuokrapaska:demo-flags') || '[]');
      list.push({ reportId, reason, at: new Date().toISOString() });
      localStorage.setItem('vuokrapaska:demo-flags', JSON.stringify(list));
    } catch {}
  }
  try {
    localStorage.setItem(FLAGGED_KEY, JSON.stringify([...flaggedIds(), reportId]));
  } catch {}
}

// ---------- Sign-in ----------

const toUser = (u) => u && { id: u.id, isAnonymous: Boolean(u.is_anonymous), email: u.email, name: u.user_metadata?.full_name || u.user_metadata?.name || '', avatar: u.user_metadata?.avatar_url || '' };

// Calls back with the signed-in user (or null) now and whenever it changes. Returns an unsubscribe function.
export function watchUser(callback) {
  if (!isLive) {
    callback(null);
    return () => {};
  }
  sb()
    .auth.getSession()
    .then(({ data }) => callback(toUser(data.session?.user)));
  const { data } = sb().auth.onAuthStateChange((_event, session) => {
    callback(toUser(session?.user));
    // Tidy the address bar after returning from Google.
    if (/[?&](code|error)=/.test(location.search)) history.replaceState(null, '', location.pathname);
  });
  return () => data.subscription.unsubscribe();
}

export async function signInWithGoogle() {
  const redirectTo = location.origin + location.pathname;
  const { error } = await sb().auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
  if (error) throw new Error(friendly(error));
}

export async function signOut() {
  await sb().auth.signOut();
}

export async function checkAdmin(user) {
  if (!isLive || !user) return false;
  const { data } = await sb().from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
  return Boolean(data);
}
