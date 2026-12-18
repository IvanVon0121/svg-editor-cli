import {createRequire as __labRequire} from 'node:module'; const require = __labRequire(import.meta.url);

// plugins/tree-star/package.json
var package_default = {
  name: "@svgframe/plugin-tree-star",
  version: "0.1.0",
  private: true,
  type: "module",
  main: "../../dist/plugins/tree-star/index.js",
  contributes: { decorators: ["modified-star"] }
};

// plugins/tree-star/ModifiedStar.ts
var ModifiedStar = class {
  name = "modified-star";
  // Only a render may reuse live comparisons. Document identity survives edits and undo.
  comparisons = /* @__PURE__ */ new WeakMap();
  baseline;
  savedContent = /* @__PURE__ */ new Map();
  decorate(row) {
    if (!row.saved) return "*";
    if (this.baseline !== row.saved) {
      this.savedContent.clear();
      this.index(row.saved.root, row.saved);
      this.baseline = row.saved;
    }
    return this.unchanged(row.shape, row.document, this.comparisonsFor(row.renderId)) ? "" : "*";
  }
  comparisonsFor(renderId) {
    if (!renderId) return /* @__PURE__ */ new Map();
    const cached = this.comparisons.get(renderId);
    if (cached) return cached;
    const memo = /* @__PURE__ */ new Map();
    this.comparisons.set(renderId, memo);
    return memo;
  }
  index(shape, document) {
    this.savedContent.set(shape === document.root ? null : shape.id, this.content(shape, document));
    for (const child of shape.children) this.index(child, document);
  }
  unchanged(shape, document, memo) {
    const cached = memo.get(shape);
    if (cached !== void 0) return cached;
    const same = this.savedContent.get(shape === document.root ? null : shape.id) === this.content(shape, document) && shape.children.every((child) => this.unchanged(child, document, memo));
    memo.set(shape, same);
    return same;
  }
  content(shape, document) {
    const attributes = shape === document.root ? document.rootAttributes() : shape.attributes();
    return JSON.stringify({
      kind: shape.kind,
      attributes: Object.keys(attributes).sort().map((name) => [name, attributes[name]]),
      text: shape.text,
      parent: shape.parent === document.root ? null : shape.parent?.id,
      children: shape.children.map((child) => child.id)
    });
  }
};

// plugins/tree-star/TreeStarPlugin.ts
var TreeStarPlugin = class {
  activate(context) {
    context.registerDecorator(new ModifiedStar());
  }
};

// plugins/tree-star/index.ts
var tree_star_default = new TreeStarPlugin();

export {
  package_default,
  tree_star_default
};
