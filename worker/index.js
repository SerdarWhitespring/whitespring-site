/*
 * Whitespring Development site on Cloudflare.
 * Everything is served from the static files, except two addresses that
 * let the site editor (/admin) sign in with GitHub:
 *   /api/auth      sends the visitor to GitHub's sign-in page
 *   /api/callback  receives GitHub's answer and hands the editor its key
 * GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET are set as secrets in the
 * Cloudflare dashboard (Settings > Variables and Secrets), never in this file.
 */
const ALLOWED_ORIGINS = ['https://whitespringdev.com', 'https://www.whitespringdev.com'];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/auth') return startLogin(url, env);
    if (url.pathname === '/api/callback') return finishLogin(request, url, env);
    return env.ASSETS.fetch(request);
  },
};

function startLogin(url, env) {
  if (!env.GITHUB_CLIENT_ID) return text('The editor sign-in is not set up yet.', 500);
  const state = crypto.randomUUID();
  const gh = new URL('https://github.com/login/oauth/authorize');
  gh.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  gh.searchParams.set('redirect_uri', url.origin + '/api/callback');
  gh.searchParams.set('scope', 'public_repo');
  gh.searchParams.set('state', state);
  return new Response(null, {
    status: 302,
    headers: {
      Location: gh.toString(),
      'Set-Cookie': `ws_oauth_state=${state}; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
    },
  });
}

async function finishLogin(request, url, env) {
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const cookie = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)ws_oauth_state=([^;]+)/);
  if (!code || !state || !cookie || cookie[1] !== state) return page('error', { error: 'Sign-in could not be verified. Please try again.' });

  const res = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'whitespring-site' },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: url.origin + '/api/callback',
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!data.access_token) return page('error', { error: data.error_description || 'GitHub did not return a key.' });
  return page('success', { token: data.access_token, provider: 'github' });
}

/* The small page GitHub returns to. It passes the result to the editor window
   that opened it, and only to this site's own addresses. */
function page(status, content) {
  const msg = JSON.stringify('authorization:github:' + status + ':' + JSON.stringify(content)).replace(/</g, '\\u003c');
  const origins = JSON.stringify(ALLOWED_ORIGINS);
  const html = `<!doctype html><meta charset="utf-8"><title>Signing in</title><p>Signing in...</p><script>
(function(){
  var allowed=${origins};
  function receive(e){
    if(allowed.indexOf(e.origin)===-1) return;
    window.opener.postMessage(${msg}, e.origin);
    window.removeEventListener('message', receive);
    setTimeout(function(){ window.close(); }, 300);
  }
  window.addEventListener('message', receive);
  if (window.opener) window.opener.postMessage('authorizing:github', '*');
})();
</script>`;
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Set-Cookie': 'ws_oauth_state=; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=0',
    },
  });
}

function text(body, status) {
  return new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
