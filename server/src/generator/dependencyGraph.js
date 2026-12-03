import ApiError from '../utils/ApiError.js';

/**
 * @param {string[]} selected  slugs chosen by the user
 * @param {Object[]} allModules  Module docs from DB
 * @returns {string[]} ordered slugs (dependencies first)
 */
function resolveOrder(selected, allModules) {
  const map = new Map(allModules.map((m) => [m.slug, m]));
  const order = [];
  const state = new Map(); // 1 = visiting, 2 = done

  const visit = (slug, trail = []) => {
    const mod = map.get(slug);
    if (!mod) throw new ApiError(400, `Unknown module: ${slug}`);
    if (state.get(slug) === 2) return;
    if (state.get(slug) === 1) {
      throw new ApiError(400, `Circular dependency: ${[...trail, slug].join(' -> ')}`);
    }
    state.set(slug, 1);
    (mod.dependencies || []).forEach((d) => visit(d, [...trail, slug]));
    state.set(slug, 2);
    order.push(slug);
  };

  selected.forEach((s) => visit(s));

  // conflict check on the final resolved set
  const finalSet = new Set(order);
  for (const slug of order) {
    for (const bad of map.get(slug).conflictsWith || []) {
      if (finalSet.has(bad)) {
        throw new ApiError(400, `Modules "${slug}" and "${bad}" cannot be used together`);
      }
    }
  }
  return order;
}

export { resolveOrder };