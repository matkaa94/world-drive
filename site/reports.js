// Reads the players' reports from Firestore (REST) with the reader key. Used by reports.html and tools/reports.mjs.
// The key is a refresh token of the reader account named in cloud/firebase/firestore.rules; it is never in the repository.
export function reportsApi(fb, key, emu) {
  const store = (emu ? emu.store : 'https://firestore.googleapis.com') + '/v1/', base = 'projects/' + fb.projectId + '/databases/(default)/documents';
  let tok = null;
  async function token() {
    if (tok && tok.until > Date.now()) return tok.t;
    const r = await fetch((emu ? emu.auth + '/securetoken.googleapis.com' : 'https://securetoken.googleapis.com') + '/v1/token?key=' + fb.apiKey, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: key }) });
    if (!r.ok) throw new Error('key');
    const j = await r.json(); tok = { t: j.id_token, until: Date.now() + (j.expires_in - 120) * 1000 }; return tok.t;
  }
  async function call(method, url, body) {
    const r = await fetch(store + url, { method, headers: { authorization: 'Bearer ' + await token(), 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error(r.status === 403 ? 'rules' : 'server ' + r.status);
    return r.json();
  }
  const val = (v) => (v ? v.stringValue ?? v.timestampValue ?? v.bytesValue ?? (v.integerValue != null ? +v.integerValue : v.doubleValue) : undefined);
  const path = (id) => { if (!/^[bp]_[A-Za-z0-9]+_\d+_\d$/.test(id)) throw new Error('id'); return base + '/reports/' + id; };
  const api = {
    // the newest 200
    async list() {
      const rows = await call('POST', base + ':runQuery', { structuredQuery: { from: [{ collectionId: 'reports' }], orderBy: [{ field: { fieldPath: 'at' }, direction: 'DESCENDING' }], limit: 200 } });
      return rows.filter((r) => r.document).map(({ document: d }) => {
        const o = { id: d.name.split('/').pop(), who: '', whoName: '', why: '' };
        for (const [k, v] of Object.entries(d.fields)) o[k] = val(v);
        return o;
      });
    },
    // base64 JPEG texts
    async pics(id) { const j = await call('GET', path(id) + '/pics'); return (j.documents || []).map((d) => val(d.fields.b)); },
    state: (id, s) => call('PATCH', path(id) + '?updateMask.fieldPaths=state', { fields: { state: { stringValue: s } } }),
    async remove(id) { for (const n of [0, 1, 2]) await call('DELETE', path(id) + '/pics/' + n); await call('DELETE', path(id)); }
  };
  return api;
}
