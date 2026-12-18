import {createRequire as __labRequire} from 'node:module'; const require = __labRequire(import.meta.url);

// src/domain/Validator.ts
var Validator = class {
  static number(value) {
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) {
      throw new Error(`invalid number: ${value}`);
    }
    return this.finite(Number(value));
  }
  static finite(value) {
    if (!Number.isFinite(value)) throw new Error(`invalid number: ${value}`);
    return value;
  }
  static nonNegative(value, name) {
    this.finite(value);
    if (value < 0) throw new Error(`${name} must be non-negative`);
    return value;
  }
  static positive(value, name) {
    this.finite(value);
    if (value <= 0) throw new Error(`${name} must be positive`);
    return value;
  }
  static scale(value) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error("scale factor must be positive");
    }
    return value;
  }
  static id(value) {
    if (value.trim() === "" || /\s/.test(value)) {
      throw new Error(`invalid id: ${value}`);
    }
  }
};

// src/domain/Shape.ts
var Shape = class _Shape {
  // The whitelist also defines SVG serialization order, import and ungroup inheritance.
  static #styleParsers = Object.freeze({
    fill: (value) => value,
    stroke: (value) => value,
    "stroke-width": (value) => String(Validator.nonNegative(Validator.number(value), "stroke-width"))
  });
  static inheritedStyles = Object.freeze(Object.keys(_Shape.#styleParsers));
  #id;
  #parent = null;
  #styles = /* @__PURE__ */ new Map();
  #importedAttributes = /* @__PURE__ */ new Map();
  constructor(id) {
    Validator.id(id);
    this.#id = id;
  }
  get id() {
    return this.#id;
  }
  get kind() {
    return this.tag;
  }
  creationMessage(parentId) {
    return `${this.kind}#${this.id} created${parentId ? ` in g#${parentId}` : ""}`;
  }
  movementSummary() {
    return this.summary();
  }
  get parent() {
    return this.#parent;
  }
  get children() {
    return [];
  }
  get text() {
    return void 0;
  }
  isContainer() {
    return false;
  }
  asContainer() {
    throw new Error(`not a container: ${this.id}`);
  }
  setAttribute(attribute, value) {
    if (this.#importedAttributes.has("style")) {
      throw new Error(`cannot set attributes on a shape with inline style: ${this.id}`);
    }
    this.applyAttribute(attribute, value);
  }
  applyAttribute(attribute, value) {
    if (Object.hasOwn(_Shape.#styleParsers, attribute)) {
      this.#styles.set(attribute, _Shape.#styleParsers[attribute](value));
    } else if (!this.setGeometryAttribute(attribute, value)) {
      throw new Error(`unknown attribute: ${attribute}`);
    }
  }
  attributes() {
    const attributes = {
      ...Object.fromEntries(this.#importedAttributes),
      id: this.id,
      ...this.geometryAttributes()
    };
    for (const attribute of _Shape.inheritedStyles) {
      const value = this.#styles.get(attribute);
      if (value !== void 0) attributes[attribute] = value;
    }
    return attributes;
  }
  /** 只记本次目标及其后代的几何字段，直接恢复旧值以避免反向计算误差。 */
  rememberGeometry() {
    const geometry = this.geometryAttributes();
    const children = this.children.map((child) => child.rememberGeometry());
    return () => {
      for (const [attribute, value] of Object.entries(geometry)) {
        this.setGeometryAttribute(attribute, value);
      }
      for (const restore of children) restore();
    };
  }
  attributeValue(attribute) {
    if (attribute === "text") return this.text;
    if (Object.hasOwn(_Shape.#styleParsers, attribute)) return this.#styles.get(attribute);
    const values = this.attributes();
    return Object.hasOwn(values, attribute) ? values[attribute] : void 0;
  }
  /** 只记一个属性；可恢复“原本未设置”的样式，且不受导入 CSS 限制。 */
  rememberAttribute(attribute) {
    const value = this.attributeValue(attribute);
    return () => {
      if (Object.hasOwn(_Shape.#styleParsers, attribute)) {
        if (value === void 0) this.#styles.delete(attribute);
        else this.#styles.set(attribute, value);
      } else if (value !== void 0) this.setGeometryAttribute(attribute, value);
    };
  }
  /** 保留导入文件的视觉属性，但不扩大 CLI set 白名单。 */
  importAttributes(attributes) {
    const geometry = this.geometryAttributes();
    for (const [attribute, value] of Object.entries(attributes)) {
      if (attribute === "id") continue;
      if (Object.hasOwn(geometry, attribute) || _Shape.inheritedStyles.includes(attribute)) {
        this.applyAttribute(attribute, value);
      } else {
        this.#importedAttributes.set(attribute, value);
      }
    }
  }
  summary() {
    const attributes = this.attributes();
    const styles = _Shape.inheritedStyles.filter((attribute) => attributes[attribute] !== void 0).map((attribute) => `${attribute}=${attributes[attribute]}`);
    return [`${this.tag}#${this.id}`, this.geometrySummary(), ...styles].filter(Boolean).join(" ");
  }
  /** @internal 仅 Group 的插入/移除操作使用；验证双向关系已正确更新。 */
  setParent(parent) {
    if (parent !== null && !parent.children.includes(this)) {
      throw new Error("parent must contain its child");
    }
    if (this.#parent !== null && this.#parent !== parent && this.#parent.children.includes(this)) {
      throw new Error("remove child from its old parent first");
    }
    this.#parent = parent;
  }
  copyAttributesTo(shape) {
    shape.importAttributes(this.attributes());
  }
};

// src/domain/Circle.ts
var Circle = class _Circle extends Shape {
  #cx;
  #cy;
  #r;
  constructor(id, cx, cy, r, fill) {
    super(id);
    this.#cx = Validator.finite(cx);
    this.#cy = Validator.finite(cy);
    this.#r = Validator.nonNegative(r, "r");
    if (fill !== void 0) this.setAttribute("fill", fill);
  }
  get tag() {
    return "circle";
  }
  move(dx, dy) {
    const cx = Validator.finite(this.#cx + Validator.finite(dx));
    const cy = Validator.finite(this.#cy + Validator.finite(dy));
    this.#cx = cx;
    this.#cy = cy;
  }
  rememberPosition() {
    const cx = this.#cx;
    const cy = this.#cy;
    return () => {
      this.#cx = cx;
      this.#cy = cy;
    };
  }
  scale(factor) {
    Validator.scale(factor);
    const values = [this.#cx, this.#cy, this.#r].map((value) => Validator.finite(value * factor));
    [this.#cx, this.#cy, this.#r] = values;
  }
  geometryAttributes() {
    return { cx: String(this.#cx), cy: String(this.#cy), r: String(this.#r) };
  }
  setGeometryAttribute(attribute, value) {
    if (attribute === "cx") this.#cx = Validator.number(value);
    else if (attribute === "cy") this.#cy = Validator.number(value);
    else if (attribute === "r") this.#r = Validator.nonNegative(Validator.number(value), attribute);
    else return false;
    return true;
  }
  geometrySummary() {
    return `cx=${this.#cx} cy=${this.#cy} r=${this.#r}`;
  }
  clone() {
    const clone = new _Circle(this.id, this.#cx, this.#cy, this.#r);
    this.copyAttributesTo(clone);
    return clone;
  }
};

// src/domain/Ellipse.ts
var Ellipse = class _Ellipse extends Shape {
  #cx;
  #cy;
  #rx;
  #ry;
  constructor(id, cx, cy, rx, ry, fill) {
    super(id);
    this.#cx = Validator.finite(cx);
    this.#cy = Validator.finite(cy);
    this.#rx = Validator.nonNegative(rx, "rx");
    this.#ry = Validator.nonNegative(ry, "ry");
    if (fill !== void 0) this.setAttribute("fill", fill);
  }
  get tag() {
    return "ellipse";
  }
  move(dx, dy) {
    const cx = Validator.finite(this.#cx + Validator.finite(dx));
    const cy = Validator.finite(this.#cy + Validator.finite(dy));
    this.#cx = cx;
    this.#cy = cy;
  }
  rememberPosition() {
    const cx = this.#cx;
    const cy = this.#cy;
    return () => {
      this.#cx = cx;
      this.#cy = cy;
    };
  }
  scale(factor) {
    Validator.scale(factor);
    const values = [this.#cx, this.#cy, this.#rx, this.#ry].map((value) => Validator.finite(value * factor));
    [this.#cx, this.#cy, this.#rx, this.#ry] = values;
  }
  geometryAttributes() {
    return { cx: String(this.#cx), cy: String(this.#cy), rx: String(this.#rx), ry: String(this.#ry) };
  }
  setGeometryAttribute(attribute, value) {
    if (attribute === "cx") this.#cx = Validator.number(value);
    else if (attribute === "cy") this.#cy = Validator.number(value);
    else if (attribute === "rx") this.#rx = Validator.nonNegative(Validator.number(value), attribute);
    else if (attribute === "ry") this.#ry = Validator.nonNegative(Validator.number(value), attribute);
    else return false;
    return true;
  }
  geometrySummary() {
    return `cx=${this.#cx} cy=${this.#cy} rx=${this.#rx} ry=${this.#ry}`;
  }
  clone() {
    const clone = new _Ellipse(this.id, this.#cx, this.#cy, this.#rx, this.#ry);
    this.copyAttributesTo(clone);
    return clone;
  }
};

// src/domain/Group.ts
var Group = class _Group extends Shape {
  #children = [];
  constructor(id) {
    super(id);
  }
  get tag() {
    return "g";
  }
  get children() {
    return [...this.#children];
  }
  isContainer() {
    return true;
  }
  asContainer() {
    return this;
  }
  insert(shape, index = this.#children.length) {
    for (let ancestor = this; ancestor !== null; ancestor = ancestor.parent) {
      if (ancestor === shape) {
        throw new Error(`cannot group a container into its own descendant: ${shape.id}`);
      }
    }
    if (!Number.isInteger(index) || index < 0 || index > this.#children.length) {
      throw new Error(`invalid child index: ${index}`);
    }
    const oldIndex = shape.parent === this ? this.#children.indexOf(shape) : -1;
    if (shape.parent === this) this.detach(shape);
    else shape.parent?.remove(shape);
    const targetIndex = oldIndex >= 0 && oldIndex < index ? index - 1 : index;
    this.#children.splice(targetIndex, 0, shape);
    shape.setParent(this);
  }
  assertCanDetach(_shape) {
  }
  assertCanUngroup() {
  }
  remove(shape) {
    this.assertCanDetach(shape);
    return this.detach(shape);
  }
  detach(shape) {
    const index = this.#children.indexOf(shape);
    if (index < 0) throw new Error(`no such child: ${shape.id}`);
    this.#children.splice(index, 1);
    shape.setParent(null);
    return index;
  }
  move(dx, dy) {
    Validator.finite(dx);
    Validator.finite(dy);
    for (const shape of this.#children) shape.move(dx, dy);
  }
  rememberPosition() {
    const restorations = this.#children.map((child) => child.rememberPosition());
    return () => {
      for (const restore of restorations) restore();
    };
  }
  scale(factor) {
    Validator.scale(factor);
    for (const shape of this.#children) shape.scale(factor);
  }
  geometryAttributes() {
    return {};
  }
  setGeometryAttribute(_attribute, _value) {
    return false;
  }
  geometrySummary() {
    return "";
  }
  clone() {
    const clone = new _Group(this.id);
    this.copyAttributesTo(clone);
    for (const child of this.#children) clone.insert(child.clone());
    return clone;
  }
};

// src/domain/Line.ts
var Line = class _Line extends Shape {
  #x1;
  #y1;
  #x2;
  #y2;
  constructor(id, x1, y1, x2, y2, stroke) {
    super(id);
    this.#x1 = Validator.finite(x1);
    this.#y1 = Validator.finite(y1);
    this.#x2 = Validator.finite(x2);
    this.#y2 = Validator.finite(y2);
    if (stroke !== void 0) this.setAttribute("stroke", stroke);
  }
  get tag() {
    return "line";
  }
  move(dx, dy) {
    Validator.finite(dx);
    Validator.finite(dy);
    const x1 = Validator.finite(this.#x1 + dx);
    const y1 = Validator.finite(this.#y1 + dy);
    const x2 = Validator.finite(this.#x2 + dx);
    const y2 = Validator.finite(this.#y2 + dy);
    this.#x1 = x1;
    this.#y1 = y1;
    this.#x2 = x2;
    this.#y2 = y2;
  }
  rememberPosition() {
    const x1 = this.#x1;
    const y1 = this.#y1;
    const x2 = this.#x2;
    const y2 = this.#y2;
    return () => {
      this.#x1 = x1;
      this.#y1 = y1;
      this.#x2 = x2;
      this.#y2 = y2;
    };
  }
  scale(factor) {
    Validator.scale(factor);
    const values = [this.#x1, this.#y1, this.#x2, this.#y2].map((value) => Validator.finite(value * factor));
    [this.#x1, this.#y1, this.#x2, this.#y2] = values;
  }
  geometryAttributes() {
    return { x1: String(this.#x1), y1: String(this.#y1), x2: String(this.#x2), y2: String(this.#y2) };
  }
  setGeometryAttribute(attribute, value) {
    if (attribute === "x1") this.#x1 = Validator.number(value);
    else if (attribute === "y1") this.#y1 = Validator.number(value);
    else if (attribute === "x2") this.#x2 = Validator.number(value);
    else if (attribute === "y2") this.#y2 = Validator.number(value);
    else return false;
    return true;
  }
  geometrySummary() {
    return `(${this.#x1},${this.#y1}) -> (${this.#x2},${this.#y2})`;
  }
  clone() {
    const clone = new _Line(this.id, this.#x1, this.#y1, this.#x2, this.#y2);
    this.copyAttributesTo(clone);
    return clone;
  }
};

// src/domain/Rect.ts
var Rect = class _Rect extends Shape {
  #x;
  #y;
  #width;
  #height;
  constructor(id, x, y, width, height, fill) {
    super(id);
    this.#x = Validator.finite(x);
    this.#y = Validator.finite(y);
    this.#width = Validator.nonNegative(width, "width");
    this.#height = Validator.nonNegative(height, "height");
    if (fill !== void 0) this.setAttribute("fill", fill);
  }
  get tag() {
    return "rect";
  }
  move(dx, dy) {
    const x = Validator.finite(this.#x + Validator.finite(dx));
    const y = Validator.finite(this.#y + Validator.finite(dy));
    this.#x = x;
    this.#y = y;
  }
  rememberPosition() {
    const x = this.#x;
    const y = this.#y;
    return () => {
      this.#x = x;
      this.#y = y;
    };
  }
  scale(factor) {
    Validator.scale(factor);
    const values = [this.#x, this.#y, this.#width, this.#height].map((value) => Validator.finite(value * factor));
    [this.#x, this.#y, this.#width, this.#height] = values;
  }
  geometryAttributes() {
    return { x: String(this.#x), y: String(this.#y), width: String(this.#width), height: String(this.#height) };
  }
  setGeometryAttribute(attribute, value) {
    if (attribute === "x") this.#x = Validator.number(value);
    else if (attribute === "y") this.#y = Validator.number(value);
    else if (attribute === "width") this.#width = Validator.nonNegative(Validator.number(value), attribute);
    else if (attribute === "height") this.#height = Validator.nonNegative(Validator.number(value), attribute);
    else return false;
    return true;
  }
  geometrySummary() {
    return `x=${this.#x} y=${this.#y} w=${this.#width} h=${this.#height}`;
  }
  clone() {
    const clone = new _Rect(this.id, this.#x, this.#y, this.#width, this.#height);
    this.copyAttributesTo(clone);
    return clone;
  }
};

// src/domain/Text.ts
var Text = class _Text extends Shape {
  #x;
  #y;
  #content;
  constructor(id, x, y, content) {
    super(id);
    this.#x = Validator.finite(x);
    this.#y = Validator.finite(y);
    this.#content = content;
  }
  get tag() {
    return "text";
  }
  get text() {
    return this.#content;
  }
  move(dx, dy) {
    const x = Validator.finite(this.#x + Validator.finite(dx));
    const y = Validator.finite(this.#y + Validator.finite(dy));
    this.#x = x;
    this.#y = y;
  }
  rememberPosition() {
    const x = this.#x;
    const y = this.#y;
    return () => {
      this.#x = x;
      this.#y = y;
    };
  }
  scale(factor) {
    Validator.scale(factor);
    const x = Validator.finite(this.#x * factor);
    const y = Validator.finite(this.#y * factor);
    this.#x = x;
    this.#y = y;
  }
  geometryAttributes() {
    return { x: String(this.#x), y: String(this.#y) };
  }
  setGeometryAttribute(attribute, value) {
    if (attribute === "x") this.#x = Validator.number(value);
    else if (attribute === "y") this.#y = Validator.number(value);
    else if (attribute === "text") this.#content = value;
    else return false;
    return true;
  }
  geometrySummary() {
    return `(${this.#x},${this.#y}) ${JSON.stringify(this.#content)}`;
  }
  clone() {
    const clone = new _Text(this.id, this.#x, this.#y, this.#content);
    this.copyAttributesTo(clone);
    return clone;
  }
};

// src/application/UndoState.ts
var UndoState = class {
  restorations = [];
  message;
  record(restore) {
    this.restorations.push(restore);
  }
  /** A plugin can delegate a successful edit, then throw or return a non-text value.
   * Roll back that edit before an invoker can commit its history entry. */
  invoke(action) {
    if (this.message) throw new Error("command already executed");
    try {
      const result = action();
      if (typeof result !== "string") {
        void Promise.resolve(result).catch(() => void 0);
        throw new Error("edit command must return a synchronous string");
      }
      return result;
    } catch (error) {
      if (this.message) {
        this.restore();
        this.message = void 0;
      }
      throw error;
    }
  }
  run(action, message) {
    if (this.message) throw new Error("command already executed");
    try {
      const result = action();
      this.message = message;
      return result;
    } catch (error) {
      this.restore();
      throw error;
    }
  }
  undo() {
    if (!this.message) throw new Error("command has not been executed");
    const message = this.message;
    this.restore();
    this.message = void 0;
    return message();
  }
  restore() {
    for (let index = this.restorations.length - 1; index >= 0; index--) {
      this.restorations[index]();
    }
    this.restorations.length = 0;
  }
};

// src/application/EditCommand.ts
var EditCommand = class {
  constructor(receiver) {
    this.receiver = receiver;
  }
  state = new UndoState();
  targets(receiver) {
    return this.receiver === receiver;
  }
  /** The same commit boundary for a top-level request, redo and a composite step. */
  executeChecked() {
    return this.state.invoke(() => this.execute());
  }
  undo() {
    return this.receiver.undo(this.state);
  }
};

// src/application/AddToCommand.ts
var AddToCommand = class _AddToCommand extends EditCommand {
  constructor(receiver, groupId, id) {
    super(receiver);
    this.groupId = groupId;
    this.id = id;
  }
  newExecution() {
    return new _AddToCommand(this.receiver, this.groupId, this.id);
  }
  execute() {
    return this.receiver.addTo(this.state, this.groupId, this.id);
  }
};

// src/application/BackCommand.ts
var BackCommand = class _BackCommand extends EditCommand {
  constructor(receiver, id) {
    super(receiver);
    this.id = id;
  }
  newExecution() {
    return new _BackCommand(this.receiver, this.id);
  }
  execute() {
    return this.receiver.back(this.state, this.id);
  }
};

// src/application/CanvasCommand.ts
var CanvasCommand = class {
  constructor(receiver, width, height) {
    this.receiver = receiver;
    this.width = width;
    this.height = height;
  }
  execute() {
    return this.receiver.canvas(this.width, this.height);
  }
};

// src/application/CreateCommand.ts
var CreateCommand = class _CreateCommand extends EditCommand {
  constructor(receiver, type, id, params, parentId) {
    super(receiver);
    this.type = type;
    this.id = id;
    this.params = params;
    this.parentId = parentId;
    this.params = [...params];
  }
  newExecution() {
    return new _CreateCommand(this.receiver, this.type, this.id, this.params, this.parentId);
  }
  execute() {
    return this.receiver.create(this.state, this.type, this.id, this.params, this.parentId);
  }
};

// src/application/DeleteCommand.ts
var DeleteCommand = class _DeleteCommand extends EditCommand {
  constructor(receiver, id) {
    super(receiver);
    this.id = id;
  }
  newExecution() {
    return new _DeleteCommand(this.receiver, this.id);
  }
  execute() {
    return this.receiver.delete(this.state, this.id);
  }
};

// src/application/FrontCommand.ts
var FrontCommand = class _FrontCommand extends EditCommand {
  constructor(receiver, id) {
    super(receiver);
    this.id = id;
  }
  newExecution() {
    return new _FrontCommand(this.receiver, this.id);
  }
  execute() {
    return this.receiver.front(this.state, this.id);
  }
};

// src/application/GroupCommand.ts
var GroupCommand = class _GroupCommand extends EditCommand {
  constructor(receiver, newId, ids) {
    super(receiver);
    this.newId = newId;
    this.ids = ids;
    this.ids = [...ids];
  }
  newExecution() {
    return new _GroupCommand(this.receiver, this.newId, this.ids);
  }
  execute() {
    return this.receiver.group(this.state, this.newId, this.ids);
  }
};

// src/application/HelpCommand.ts
var HelpCommand = class {
  constructor(receiver) {
    this.receiver = receiver;
  }
  execute() {
    return this.receiver.help();
  }
};

// src/application/HelpReceiver.ts
var HelpReceiver = class {
  syntaxes;
  constructor(syntaxes) {
    this.syntaxes = [...syntaxes];
  }
  help() {
    return this.syntaxes.join("\n");
  }
};

// src/application/InitCommand.ts
var InitCommand = class {
  constructor(receiver, width = 800, height = 600) {
    this.receiver = receiver;
    this.width = width;
    this.height = height;
  }
  execute() {
    return this.receiver.init(this.width, this.height);
  }
};

// src/application/MoveCommand.ts
var MoveCommand = class _MoveCommand extends EditCommand {
  constructor(receiver, id, dx, dy) {
    super(receiver);
    this.id = id;
    this.dx = dx;
    this.dy = dy;
  }
  newExecution() {
    return new _MoveCommand(this.receiver, this.id, this.dx, this.dy);
  }
  execute() {
    return this.receiver.move(this.state, this.id, this.dx, this.dy);
  }
};

// src/application/ReadCommand.ts
var ReadCommand = class {
  constructor(receiver, path) {
    this.receiver = receiver;
    this.path = path;
  }
  execute() {
    return this.receiver.read(this.path);
  }
};

// src/application/RedoCommand.ts
var RedoCommand = class {
  constructor(receiver) {
    this.receiver = receiver;
  }
  execute() {
    return this.receiver.redo();
  }
};

// src/application/SaveCommand.ts
var SaveCommand = class {
  constructor(receiver, path) {
    this.receiver = receiver;
    this.path = path;
  }
  execute() {
    return this.receiver.save(this.path);
  }
};

// src/application/ScaleCommand.ts
var ScaleCommand = class _ScaleCommand extends EditCommand {
  constructor(receiver, id, factor) {
    super(receiver);
    this.id = id;
    this.factor = factor;
  }
  newExecution() {
    return new _ScaleCommand(this.receiver, this.id, this.factor);
  }
  execute() {
    return this.receiver.scale(this.state, this.id, this.factor);
  }
};

// src/application/SetCommand.ts
var SetCommand = class _SetCommand extends EditCommand {
  constructor(receiver, id, attribute, value) {
    super(receiver);
    this.id = id;
    this.attribute = attribute;
    this.value = value;
  }
  newExecution() {
    return new _SetCommand(this.receiver, this.id, this.attribute, this.value);
  }
  execute() {
    return this.receiver.set(this.state, this.id, this.attribute, this.value);
  }
};

// src/application/ShowCommand.ts
var ShowCommand = class {
  constructor(receiver, id) {
    this.receiver = receiver;
    this.id = id;
  }
  execute() {
    return this.receiver.show(this.id);
  }
};

// src/application/TreeCommand.ts
var TreeCommand = class {
  constructor(receiver, id) {
    this.receiver = receiver;
    this.id = id;
  }
  execute() {
    return this.receiver.tree(this.id);
  }
};

// src/application/UndoCommand.ts
var UndoCommand = class {
  constructor(receiver) {
    this.receiver = receiver;
  }
  execute() {
    return this.receiver.undo();
  }
};

// src/application/UngroupCommand.ts
var UngroupCommand = class _UngroupCommand extends EditCommand {
  constructor(receiver, id) {
    super(receiver);
    this.id = id;
  }
  newExecution() {
    return new _UngroupCommand(this.receiver, this.id);
  }
  execute() {
    return this.receiver.ungroup(this.state, this.id);
  }
};

// src/application/ViewReceiver.ts
var ViewReceiver = class {
  constructor(session) {
    this.session = session;
  }
  tree(id) {
    const document = this.session.document;
    const root = id === void 0 ? document.root : document.find(id);
    const title = root === document.root ? `svg (${document.width}x${document.height})` : root.summary();
    const renderId = {};
    const lines = [this.decorate(root, title, renderId)];
    this.children(root, "", lines, renderId);
    return lines.join("\n");
  }
  show(id) {
    const document = this.session.document;
    const shape = document.find(id);
    const parent = shape.parent === document.root ? "svg" : `g#${shape.parent?.id}`;
    const lines = [`${shape.tag}#${shape.id}  parent=${parent}`];
    const attributes = Object.entries(shape.attributes()).filter(([name]) => name !== "id");
    if (attributes.length) lines.push(`  ${attributes.map(([name, value]) => `${name}=${value}`).join(" ")}`);
    if (shape.text !== void 0) lines.push(`  text=${JSON.stringify(shape.text)}`);
    return lines.join("\n");
  }
  decorate(shape, base, renderId) {
    const document = this.session.document;
    const labels = [...this.session.extensions.decorators.values()].map((decorator) => {
      const label = decorator.decorate({ renderId, shape, isRoot: shape === document.root, document, saved: this.session.saved });
      if (typeof label !== "string") throw new Error(`invalid tree decorator result: ${decorator.name}`);
      return label;
    }).filter(Boolean);
    return [base, ...labels].join(" ");
  }
  children(parent, prefix, lines, renderId) {
    parent.children.forEach((child, index, siblings) => {
      const last = index === siblings.length - 1;
      lines.push(`${prefix}${last ? "└── " : "├── "}${this.decorate(child, child.summary(), renderId)}`);
      this.children(child, `${prefix}${last ? "    " : "│   "}`, lines, renderId);
    });
  }
};

// src/domain/ShapeFactory.ts
var ShapeFactory = class {
  constructor(providers) {
    this.providers = providers;
  }
  create(type, id, parameters) {
    const shape = this.provider(type).create(id, parameters);
    if (!(shape instanceof Shape) || shape.id !== id) throw new Error(`invalid shape provider result: ${type}`);
    return shape;
  }
  fromSvg(type, id, attributes, text, children = []) {
    const kind = attributes["data-kind"];
    const provider = this.provider(kind && this.providers.has(kind) ? kind : type);
    const data = { id, tag: type, attributes, text, children };
    const shape = provider.read(data);
    if (!(shape instanceof Shape) || shape.id !== id) throw new Error(`invalid shape provider result: ${provider.name}`);
    return shape;
  }
  provider(name) {
    const provider = this.providers.get(name);
    if (!provider) throw new Error(`unknown shape type: ${name} (is the plugin loaded?)`);
    return provider;
  }
};

// src/domain/SvgDocument.ts
var SvgDocument = class _SvgDocument {
  #root = new Group("__svg_root__");
  #width;
  #height;
  #rootAttributes;
  constructor(width = 800, height = 600, attributes = {}) {
    this.#width = Validator.positive(width, "canvas width");
    this.#height = Validator.positive(height, "canvas height");
    this.#rootAttributes = {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: `0 0 ${width} ${height}`,
      ...attributes
    };
    if (this.#rootAttributes.id !== void 0) Validator.id(this.#rootAttributes.id);
  }
  get root() {
    return this.#root;
  }
  get width() {
    return this.#width;
  }
  get height() {
    return this.#height;
  }
  rootAttributes() {
    return { ...this.#rootAttributes, width: String(this.#width), height: String(this.#height) };
  }
  resize(width, height) {
    Validator.positive(width, "canvas width");
    Validator.positive(height, "canvas height");
    this.#width = width;
    this.#height = height;
    this.#rootAttributes.viewBox = `0 0 ${width} ${height}`;
  }
  find(id) {
    const shape = this.allShapes().find((candidate) => candidate.id === id);
    if (shape === void 0) throw new Error(`no such shape: ${id}`);
    return shape;
  }
  findContainer(id) {
    const shape = this.allShapes().find((candidate) => candidate.id === id);
    if (shape === void 0) throw new Error(`no such container: ${id}`);
    return shape.asContainer();
  }
  ensureAvailableId(id) {
    Validator.id(id);
    if (this.#rootAttributes.id === id || this.allShapes().some((shape) => shape.id === id)) {
      throw new Error(`id already exists: ${id}`);
    }
  }
  add(shape, parentId) {
    const parent = parentId === void 0 ? this.#root : this.findContainer(parentId);
    const existingIds = new Set(this.allShapes().map((existing) => existing.id));
    if (this.#rootAttributes.id !== void 0) existingIds.add(this.#rootAttributes.id);
    const pending = [shape];
    while (pending.length > 0) {
      const candidate = pending.pop();
      if (existingIds.has(candidate.id)) throw new Error(`id already exists: ${candidate.id}`);
      existingIds.add(candidate.id);
      pending.push(...candidate.children);
    }
    parent.insert(shape);
  }
  delete(id) {
    const shape = this.find(id);
    shape.parent.remove(shape);
  }
  group(newId, ids) {
    this.ensureAvailableId(newId);
    if (ids.length === 0) throw new Error("group requires at least one shape");
    if (new Set(ids).size !== ids.length) throw new Error("group ids must be distinct");
    const selected = new Set(ids.map((id) => this.find(id)));
    for (const shape of selected) shape.parent.assertCanDetach(shape);
    for (const shape of selected) {
      for (let ancestor = shape.parent; ancestor !== null && ancestor !== this.#root; ancestor = ancestor.parent) {
        if (selected.has(ancestor)) {
          throw new Error(`cannot group a container into its own descendant: ${ancestor.id}`);
        }
      }
    }
    const ordered = this.allShapes().filter((shape) => selected.has(shape));
    const firstParent = ordered[0].parent;
    const sameParent = ordered.every((shape) => shape.parent === firstParent);
    const parent = sameParent ? firstParent : this.#root;
    const index = sameParent ? parent.children.indexOf(ordered[0]) : parent.children.length;
    const group = new Group(newId);
    parent.insert(group, index);
    for (const shape of ordered) group.insert(shape);
  }
  ungroup(id) {
    const group = this.find(id).asContainer();
    group.assertCanUngroup();
    const parent = group.parent;
    if (parent === this.#root) throw new Error(`cannot ungroup top-level container: ${id}`);
    const attributes = group.attributes();
    const inheritedStyles = Shape.inheritedStyles;
    const unsupported = Object.keys(attributes).find((attribute) => attribute !== "id" && !inheritedStyles.includes(attribute) && !attribute.startsWith("data-"));
    if (unsupported !== void 0) {
      throw new Error(`cannot ungroup container with unsupported attribute: ${id} (${unsupported})`);
    }
    const updates = group.children.map((child) => {
      const ownAttributes = child.attributes();
      const inherited = inheritedStyles.filter((attribute) => attributes[attribute] !== void 0 && (ownAttributes[attribute] === void 0 || ["inherit", "unset"].includes(ownAttributes[attribute].trim())));
      if (ownAttributes.style !== void 0 && inheritedStyles.some((attribute) => attributes[attribute] !== void 0)) {
        throw new Error(`cannot ungroup container with an inline-styled child: ${id} (${child.id})`);
      }
      return { child, inherited };
    });
    for (const { child, inherited } of updates) {
      for (const attribute of inherited) child.setAttribute(attribute, attributes[attribute]);
    }
    const index = parent.remove(group);
    for (const [offset, child] of group.children.entries()) parent.insert(child, index + offset);
  }
  addTo(groupId, id) {
    const group = this.findContainer(groupId);
    const shape = this.find(id);
    group.insert(shape);
  }
  front(id) {
    const shape = this.find(id);
    shape.parent.insert(shape);
  }
  back(id) {
    const shape = this.find(id);
    shape.parent.insert(shape, 0);
  }
  count() {
    return this.allShapes().length;
  }
  allShapes() {
    const shapes = [];
    const pending = [...this.#root.children].reverse();
    while (pending.length > 0) {
      const shape = pending.pop();
      shapes.push(shape);
      pending.push(...[...shape.children].reverse());
    }
    return shapes;
  }
  clone() {
    const clone = new _SvgDocument(this.#width, this.#height, this.#rootAttributes);
    for (const shape of this.#root.children) clone.add(shape.clone());
    return clone;
  }
};

// src/application/History.ts
var History = class {
  undoStack = [];
  redoStack = [];
  blocked = false;
  get undoCount() {
    return this.undoStack.length;
  }
  get redoCount() {
    return this.redoStack.length;
  }
  recordExecuted(command) {
    this.undoStack.push(command);
    this.redoStack.length = 0;
    this.blocked = false;
  }
  peekUndo() {
    this.assertAllowed();
    const command = this.undoStack.at(-1);
    if (!command) throw new Error("nothing to undo");
    return command;
  }
  peekRedo() {
    this.assertAllowed();
    const command = this.redoStack.at(-1);
    if (!command) throw new Error("nothing to redo");
    return command;
  }
  recordUndone(command) {
    if (this.peekUndo() !== command) throw new Error("undo history changed during execution");
    this.undoStack.pop();
    this.redoStack.push(command);
  }
  recordRedone(command) {
    if (this.peekRedo() !== command) throw new Error("redo history changed during execution");
    this.redoStack.pop();
    this.undoStack.push(command);
  }
  barrier() {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.blocked = true;
  }
  assertAllowed() {
    if (this.blocked) throw new Error("undo not allowed after io command");
  }
};

// src/application/CommandExecutor.ts
var CommandExecutor = class {
  constructor(history = new History(), receiver) {
    this.history = history;
    this.receiver = receiver;
  }
  pending = false;
  executed = /* @__PURE__ */ new WeakSet();
  executeCommand(command) {
    if (command instanceof EditCommand) return this.duringEdit(() => {
      const execution = this.executed.has(command) ? command.newExecution() : command;
      if (this.receiver && !execution.targets(this.receiver)) throw new Error("edit command cannot span sessions");
      const result2 = execution.executeChecked();
      this.history.recordExecuted(execution);
      this.executed.add(execution);
      return result2;
    });
    this.assertIdle();
    const result = command.execute();
    if (typeof result !== "string") {
      this.pending = true;
      return Promise.resolve(result).then((message) => {
        if (typeof message !== "string") throw new Error("invalid command result: expected text");
        return message;
      }).finally(() => {
        this.pending = false;
      });
    }
    return result;
  }
  undo() {
    return this.duringEdit(() => {
      const command = this.history.peekUndo();
      const result = command.undo();
      this.history.recordUndone(command);
      return result;
    });
  }
  redo() {
    return this.duringEdit(() => {
      const command = this.history.peekRedo();
      const result = command.executeChecked();
      this.history.recordRedone(command);
      return result;
    });
  }
  /** A batch composes edits through the receiver and commits just once here. */
  duringEdit(action) {
    this.assertIdle();
    this.pending = true;
    try {
      return action();
    } finally {
      this.pending = false;
    }
  }
  assertIdle() {
    if (this.pending) throw new Error("command in progress. wait for it to finish and retry");
  }
};

// src/application/AttributeTransaction.ts
var AttributeTransaction = class {
  constructor(target, state) {
    this.target = target;
    this.state = state;
  }
  open = true;
  close() {
    this.open = false;
  }
  set(shape, attribute, value) {
    if (!this.open) throw new Error("attribute transaction is closed");
    let ancestor = shape;
    while (ancestor !== null && ancestor !== this.target) ancestor = ancestor.parent;
    if (ancestor === null) throw new Error(`attribute edit outside target: ${shape.id}`);
    this.state.record(shape.rememberAttribute(attribute));
    shape.setAttribute(attribute, value);
  }
};

// src/application/AttributeEditor.ts
var AttributeEditor = class {
  constructor(handlers) {
    this.handlers = handlers;
  }
  set(state, shape, attribute, value) {
    const matches = [...this.handlers.values()].filter((handler2) => {
      const match = handler2.handles(shape, attribute);
      if (typeof match !== "boolean") {
        this.rejectAsync(match, handler2.name);
        throw new Error(`invalid attribute match: ${handler2.name}`);
      }
      return match;
    });
    if (matches.length > 1) {
      throw new Error(`ambiguous attribute handlers: ${attribute} (${matches.map((handler2) => handler2.name).join(", ")})`);
    }
    const handler = matches[0];
    let undone;
    return state.run(() => {
      const edit = new AttributeTransaction(shape, state);
      let result;
      try {
        result = handler ? handler.apply(shape, attribute, value, edit) : this.defaultSet(shape, attribute, value, edit);
      } finally {
        edit.close();
      }
      const name = handler?.name ?? "default";
      this.rejectAsync(result, name);
      if (!result || typeof result.message !== "string" || typeof result.undone !== "function") {
        throw new Error(`invalid attribute result: ${name}`);
      }
      undone = result.undone();
      this.rejectAsync(undone, name);
      if (typeof undone !== "string") throw new Error(`invalid attribute result: ${name}`);
      return result.message;
    }, () => undone);
  }
  defaultSet(shape, attribute, value, edit) {
    const old = shape.attributeValue(attribute);
    const prefix = `${shape.tag}#${shape.id} updated: ${attribute}=`;
    edit.set(shape, attribute, value);
    return { message: prefix + JSON.stringify(value), undone: () => prefix + (old === void 0 ? "(unset)" : JSON.stringify(old)) };
  }
  rejectAsync(value, name) {
    if (value instanceof Promise) {
      void value.catch(() => void 0);
      throw new Error(`attribute handler must be synchronous: ${name}`);
    }
  }
};

// src/domain/ShapePlacements.ts
var ShapePlacements = class {
  entries;
  constructor(shapes) {
    this.entries = shapes.map((shape) => ({
      shape,
      parent: shape.parent,
      index: shape.parent.children.indexOf(shape)
    }));
  }
  restore() {
    for (const { shape } of this.entries) shape.parent?.remove(shape);
    for (const { shape, parent, index } of [...this.entries].sort((a, b) => a.index - b.index)) {
      parent.insert(shape, index);
    }
  }
};

// src/application/EditReceiver.ts
var EditReceiver = class {
  constructor(session) {
    this.session = session;
    this.attributes = new AttributeEditor(session.extensions.attributes);
  }
  attributes;
  get document() {
    return this.session.document;
  }
  undo(state) {
    return state.undo();
  }
  create(state, type, id, params, parentId) {
    return state.run(() => {
      const shape = this.session.shapes.create(type, id, [...params]);
      this.document.add(shape, parentId);
      state.record(() => shape.parent.remove(shape));
      return shape.creationMessage(parentId);
    }, () => `${type}#${id} creation undone`);
  }
  delete(state, id) {
    const shape = this.document.find(id);
    shape.parent.assertCanDetach(shape);
    return state.run(() => {
      this.rememberPositions(state, [shape]);
      this.document.delete(id);
      return `${shape.tag}#${id} deleted`;
    }, () => {
      const parent = shape.parent === this.document.root ? "svg" : `g#${shape.parent.id}`;
      return `${shape.tag}#${id} restored into ${parent}`;
    });
  }
  move(state, id, dx, dy) {
    const shape = this.document.find(id);
    return state.run(() => {
      state.record(shape.rememberPosition());
      shape.move(dx, dy);
      return `${shape.movementSummary()} moved by (${dx},${dy})`;
    }, () => `${shape.movementSummary()} moved back by (${-dx},${-dy})`);
  }
  scale(state, id, factor) {
    const shape = this.document.find(id);
    return state.run(() => {
      state.record(shape.rememberGeometry());
      shape.scale(factor);
      return `${shape.summary()} scaled by ${factor}`;
    }, () => `${shape.summary()} scale undone`);
  }
  set(state, id, attribute, value) {
    return this.attributes.set(state, this.document.find(id), attribute, value);
  }
  /** A batch has one history entry. Successful children compensate in reverse order. */
  batch(state, label, steps) {
    if (!steps.length) throw new Error("empty edit batch");
    return state.run(() => {
      for (const step of steps) {
        const execution = step.newExecution();
        if (!execution.targets(this)) throw new Error("edit batch cannot span sessions");
        execution.executeChecked();
        state.record(() => execution.undo());
      }
      return label;
    }, () => `${label} undone`);
  }
  group(state, newId, ids) {
    return state.run(() => {
      const shapes = [...new Set(ids)].map((id) => this.document.find(id));
      for (const shape of shapes) shape.parent.assertCanDetach(shape);
      this.rememberPositions(state, shapes);
      this.document.group(newId, ids);
      const group = this.document.find(newId);
      state.record(() => group.parent.remove(group));
      return `g#${newId} created with ${ids.length} children`;
    }, () => `g#${newId} grouping undone`);
  }
  ungroup(state, id) {
    const group = this.document.find(id).asContainer();
    group.assertCanUngroup();
    return state.run(() => {
      this.rememberPositions(state, [group, ...group.children]);
      for (const child of group.children) {
        for (const attribute of Shape.inheritedStyles) {
          state.record(child.rememberAttribute(attribute));
        }
      }
      this.document.ungroup(id);
      return `g#${id} ungrouped`;
    }, () => `g#${id} restored`);
  }
  addTo(state, groupId, id) {
    const shape = this.document.find(id);
    shape.parent.assertCanDetach(shape);
    return state.run(() => {
      this.rememberPositions(state, [shape]);
      this.document.addTo(groupId, id);
      return `${shape.tag}#${id} moved into g#${groupId}`;
    }, () => `${shape.tag}#${id} parent restored`);
  }
  front(state, id) {
    return this.reorder(state, id, () => this.document.front(id), "front");
  }
  back(state, id) {
    return this.reorder(state, id, () => this.document.back(id), "back");
  }
  reorder(state, id, action, direction) {
    const shape = this.document.find(id);
    shape.parent.assertCanDetach(shape);
    return state.run(() => {
      this.rememberPositions(state, [shape]);
      action();
      return `${shape.tag}#${id} moved to ${direction}`;
    }, () => `${shape.tag}#${id} order restored`);
  }
  rememberPositions(state, shapes) {
    const positions = new ShapePlacements(shapes);
    state.record(() => positions.restore());
  }
};

// src/application/EditorSession.ts
var EditorSession = class {
  constructor(store, extensions) {
    this.store = store;
    this.extensions = extensions;
    this.shapes = new ShapeFactory(extensions.shapes);
    this.editReceiver = new EditReceiver(this);
    this.commandExecutor = new CommandExecutor(this.commandHistory, this.editReceiver);
  }
  current;
  path;
  savedSnapshot;
  shapes;
  commandHistory = new History();
  commandExecutor;
  editReceiver;
  /** 保存基准只在成功 read/save 后更新；编辑撤销仍使用局部记录。 */
  get saved() {
    return this.savedSnapshot;
  }
  get document() {
    if (!this.current) throw new Error("no document. use 'init' or 'read' first");
    return this.current;
  }
  get history() {
    return this.commandHistory;
  }
  get executor() {
    return this.commandExecutor;
  }
  get edits() {
    return this.editReceiver;
  }
  async init(width = 800, height = 600) {
    const document = new SvgDocument(width, height);
    this.commitDocument(document);
    return `canvas ${document.width}x${document.height} created`;
  }
  async read(path) {
    const result = await this.store.read(path);
    const saved = result.document.clone();
    this.commitDocument(result.document, path);
    this.savedSnapshot = saved;
    return [...result.warnings, `read ${path} (${result.document.count()} elements)`].join("\n");
  }
  async save(path) {
    const document = this.document;
    const target = path ?? this.path;
    if (!target) throw new Error("no file path. use 'save <file.svg>' first");
    const saved = document.clone();
    await this.store.write(target, saved.clone());
    this.savedSnapshot = saved;
    this.path = target;
    this.commandHistory.barrier();
    return `saved to ${target} (${document.count()} elements)`;
  }
  canvas(width, height) {
    const document = this.document;
    if (width === void 0 && height === void 0) {
      return `canvas ${document.width}x${document.height}`;
    }
    if (width === void 0 || height === void 0) {
      throw new Error("canvas requires width and height");
    }
    document.resize(width, height);
    this.commandHistory.barrier();
    return `canvas resized to ${document.width}x${document.height}`;
  }
  execute(command) {
    this.document;
    return this.executor.executeCommand(command);
  }
  undo() {
    this.document;
    return this.executor.undo();
  }
  redo() {
    this.document;
    return this.executor.redo();
  }
  commitDocument(document, path) {
    this.current = document;
    this.savedSnapshot = void 0;
    this.path = path;
    this.commandHistory.barrier();
  }
};

// src/application/CommandArguments.ts
var CommandArguments = class _CommandArguments {
  constructor(tokens, syntax) {
    this.tokens = tokens;
    this.syntax = syntax;
  }
  get length() {
    return this.tokens.length;
  }
  expect(minimum, maximum = minimum) {
    if (this.length < minimum || this.length > maximum) this.invalidUsage();
  }
  invalidUsage() {
    throw new Error(`usage: ${this.syntax}`);
  }
  string(index) {
    if (!this.tokens[index]) this.invalidUsage();
    return this.tokens[index].value;
  }
  number(index) {
    const value = this.string(index);
    const number = Number(value);
    if (!value.trim() || !Number.isFinite(number) || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) {
      throw new Error(`invalid number: ${value}`);
    }
    return number;
  }
  strings(start = 0) {
    return this.tokens.slice(start).map((token) => token.value);
  }
  creation() {
    const suffix = this.tokens[this.length - 2];
    if (suffix?.value === "in" && !suffix.quoted) {
      return {
        arguments: new _CommandArguments(this.tokens.slice(0, -2), this.syntax),
        parentId: this.string(this.length - 1)
      };
    }
    return { arguments: this };
  }
};

export {
  Validator,
  Circle,
  Ellipse,
  Group,
  Line,
  Rect,
  ShapeFactory,
  SvgDocument,
  Text,
  AddToCommand,
  BackCommand,
  CanvasCommand,
  CreateCommand,
  DeleteCommand,
  EditorSession,
  FrontCommand,
  GroupCommand,
  HelpCommand,
  HelpReceiver,
  InitCommand,
  MoveCommand,
  ReadCommand,
  RedoCommand,
  SaveCommand,
  ScaleCommand,
  SetCommand,
  ShowCommand,
  TreeCommand,
  UndoCommand,
  UngroupCommand,
  ViewReceiver,
  CommandArguments
};
