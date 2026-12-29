// Local Next server only. Intercept relative Supabase reads for the public profile.
const original = global.fetch;
global.fetch = (input, options) => {
  const url = String(input.url ?? input).replace("http://127.0.0.1:3146", "");
  if (url === '/rest/v1/rpc/org07_public') {
    return Promise.resolve(
      Response.json({
        id: "00000000-0000-4000-8000-000000000009",
        name: 'Collectif test',
        verified: false,
        sectors: [],
        links: [],
      }),
    );
  }
  if (url.startsWith('/rest/v1/events?'))
    return Promise.resolve(Response.json([]));
  if (/^https?:/.test(url) && new URL(url).hostname !== '127.0.0.1')
    return Promise.reject(Error('External fetch blocked'));
  return original(input, options);
};
