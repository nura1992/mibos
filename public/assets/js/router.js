/* ==========================================================================
   MANAB-IBO Hash Router
   Works in static preview and inside Laravel Blade templates without
   server-side rewrite rules.
   ========================================================================== */
(function (global) {
  'use strict';

  const routes = [];
  let current = '';

  const Router = {
    register(pattern, handler, guard) { routes.push({ pattern, handler, guard }); },
    parse() {
      const hasHash = !!location.hash;
      const raw = hasHash ? location.hash.replace(/^#/, '') : location.pathname;
      const [path, queryString] = raw.split('?');
      const query = {};
      const params = new URLSearchParams(hasHash ? (queryString || '') : location.search);
      params.forEach((v, k) => { query[k] = v; });
      const normalizedPath = path.length > 1 ? path.replace(/\/+$/, '') : path;
      return { path: normalizedPath || '/', query };
    },
    go(path) {
      if (location.hash === '#' + path) this.resolve();
      else location.hash = '#' + path;
    },
    currentPath() { return current; },
    resolve() {
      const { path, query } = this.parse();
      current = path;
      for (const r of routes) {
        const m = path.match(r.pattern);
        if (!m) continue;
        if (r.guard && !r.guard(path)) return;
        const params = {};
        m.slice(1).forEach((v, i) => { params['p' + (i + 1)] = decodeURIComponent(v || ''); });
        window.scrollTo({ top: 0, behavior: 'instant' });
        r.handler(params, query);
        return;
      }
      routes[0].handler({}, query);
    }
  };

  global.addEventListener('hashchange', () => Router.resolve());
  global.Router = Router;
})(window);
