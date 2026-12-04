(() => {
  const { snapshots, routes, notice } = window.offerPilotShowcase;
  const respond = (payload, status = 200) => new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" }
  });

  window.fetch = async (input, options = {}) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    const method = (options.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    if (url.origin === location.origin && method === "GET") {
      if (url.pathname === "/api/state") {
        const state = url.searchParams.get("state");
        return respond(Object.hasOwn(snapshots, state) ? snapshots[state] : snapshots.all);
      }
      if (Object.hasOwn(routes, url.pathname)) return respond(routes[url.pathname]);
    }
    return respond({ ok: false, error: notice }, 403);
  };
})();
