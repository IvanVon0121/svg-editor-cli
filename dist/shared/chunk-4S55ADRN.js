import {createRequire as __labRequire} from 'node:module'; const require = __labRequire(import.meta.url);
import {
  Group,
  Rect,
  Text,
  Validator
} from "./chunk-SCGMISZR.js";

// plugins/shape-box/package.json
var package_default = {
  name: "@svgframe/plugin-shape-box",
  version: "0.1.0",
  private: true,
  type: "module",
  main: "../../dist/plugins/shape-box/index.js",
  contributes: {
    shapes: ["box"],
    attributes: ["box-attributes"],
    decorators: ["box-type-label"]
  }
};

// plugins/shape-box/Box.ts
var Box = class _Box extends Group {
  rectangle;
  label;
  constructor(id, children) {
    super(id);
    const rectangle = children.find((child) => child.id === `${id}-rect`);
    const label = children.find((child) => child.id === `${id}-label`);
    if (rectangle?.tag !== "rect" || label?.tag !== "text" || label.text === void 0) {
      throw new Error(`invalid box structure: ${id} (requires rect#${id}-rect and text#${id}-label)`);
    }
    this.rectangle = rectangle;
    this.label = label;
    for (const child of children) this.insert(child);
  }
  get kind() {
    return "box";
  }
  get body() {
    return this.rectangle;
  }
  get title() {
    return this.label;
  }
  attributes() {
    return { ...super.attributes(), "data-kind": "box" };
  }
  creationMessage(parentId) {
    return `box#${this.id} created (g#${this.id} + rect#${this.body.id} + text#${this.title.id})${parentId ? ` in g#${parentId}` : ""}`;
  }
  movementSummary() {
    return `box#${this.id}`;
  }
  assertCanDetach(shape) {
    if (shape === this.body || shape === this.title) {
      throw new Error(`cannot detach required component: ${shape.id} (box: ${this.id})`);
    }
  }
  assertCanUngroup() {
    throw new Error(`cannot ungroup composite shape: ${this.id}`);
  }
  clone() {
    const copy = new _Box(this.id, this.children.map((child) => child.clone()));
    this.copyAttributesTo(copy);
    return copy;
  }
};

// plugins/shape-box/BoxProvider.ts
var BoxProvider = class {
  constructor(fill = "#4a90d9") {
    this.fill = fill;
  }
  name = "box";
  create(id, parameters) {
    if (parameters.length !== 5) {
      throw new Error(`invalid parameters for box: expected 5, got ${parameters.length}`);
    }
    const [x, y, width, height] = parameters.slice(0, 4).map((value) => Validator.number(value));
    return new Box(id, [
      new Rect(`${id}-rect`, x, y, width, height, this.fill),
      new Text(`${id}-label`, x + 20, y + 35, parameters[4])
    ]);
  }
  read(data) {
    if (data.tag !== "g") throw new Error(`invalid box structure: ${data.id} (expected <g>)`);
    const box = new Box(data.id, data.children);
    box.importAttributes(data.attributes);
    return box;
  }
};

// plugins/shape-box/BoxAttributes.ts
var BoxAttributes = class {
  name = "box-attributes";
  handles(shape, attribute) {
    return shape instanceof Box && (attribute === "fill" || attribute === "label");
  }
  apply(shape, attribute, value, edit) {
    if (!(shape instanceof Box)) throw new Error(`not a box: ${shape.id}`);
    if (attribute === "fill") {
      const old = shape.body.attributes().fill;
      edit.set(shape.body, "fill", value);
      return {
        message: `box#${shape.id} fill propagated to ${shape.body.id}`,
        undone: () => `box#${shape.id} fill restored: ${old === void 0 ? "(unset)" : JSON.stringify(old)}`
      };
    }
    if (attribute === "label") {
      const old = shape.title.text;
      edit.set(shape.title, "text", value);
      return {
        message: `box#${shape.id} label updated: ${JSON.stringify(value)}`,
        undone: () => `box#${shape.id} label restored: ${JSON.stringify(old)}`
      };
    }
    throw new Error(`unknown attribute: ${attribute}`);
  }
};

// plugins/shape-box/BoxTypeLabel.ts
var BoxTypeLabel = class {
  name = "box-type-label";
  decorate(row) {
    return row.shape instanceof Box ? "(box)" : "";
  }
};

// plugins/shape-box/BoxPlugin.ts
var BoxPlugin = class {
  activate(context, options) {
    let fill;
    if (options !== void 0) {
      if (!options || typeof options !== "object" || Array.isArray(options)) throw new Error("box options must be an object");
      const value = options.fill;
      if (value !== void 0 && typeof value !== "string") throw new Error("box fill option must be a string");
      fill = value;
    }
    context.registerShape(new BoxProvider(fill));
    context.registerAttribute(new BoxAttributes());
    context.registerDecorator(new BoxTypeLabel());
  }
};

// plugins/shape-box/index.ts
var shape_box_default = new BoxPlugin();

export {
  package_default,
  shape_box_default
};
