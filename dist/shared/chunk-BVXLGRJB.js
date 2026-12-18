import {createRequire as __labRequire} from 'node:module'; const require = __labRequire(import.meta.url);
import {
  Circle,
  Ellipse,
  Group,
  Line,
  Rect,
  Text,
  Validator
} from "./chunk-SCGMISZR.js";

// plugins/builtin-shapes/BuiltinShapeProvider.ts
var BuiltinShapeProvider = class {
  constructor(name, parameters, construct, optionalStyle) {
    this.name = name;
    this.parameters = parameters;
    this.construct = construct;
    this.optionalStyle = optionalStyle;
  }
  create(id, parameters) {
    const minimum = this.parameters.length;
    const maximum = minimum + (this.optionalStyle === void 0 ? 0 : 1);
    if (parameters.length < minimum || parameters.length > maximum) {
      throw new Error(`invalid parameters for ${this.name}: expected ${minimum === maximum ? minimum : `${minimum}-${maximum}`}, got ${parameters.length}`);
    }
    return this.construct(id, parameters);
  }
  read(data) {
    if (data.tag !== this.name) throw new Error(`invalid SVG: <${data.tag}> cannot be read as <${this.name}>`);
    const parameters = this.parameters.map((key) => key === "text" ? data.text : data.attributes[key] ?? "0");
    if (this.optionalStyle && data.attributes[this.optionalStyle] !== void 0) {
      parameters.push(data.attributes[this.optionalStyle]);
    }
    const shape = this.create(data.id, parameters);
    shape.importAttributes(data.attributes);
    if (shape.isContainer()) {
      for (const child of data.children) shape.asContainer().insert(child);
    } else if (data.children.length) {
      throw new Error(`invalid SVG: unsupported child content in <${data.tag}>`);
    }
    return shape;
  }
};

// plugins/builtin-shapes/BuiltinShapesPlugin.ts
var BuiltinShapesPlugin = class {
  activate(context) {
    const number = (value) => Validator.number(value);
    context.registerShape(new BuiltinShapeProvider(
      "rect",
      ["x", "y", "width", "height"],
      (id, p) => new Rect(id, number(p[0]), number(p[1]), number(p[2]), number(p[3]), p[4]),
      "fill"
    ));
    context.registerShape(new BuiltinShapeProvider(
      "circle",
      ["cx", "cy", "r"],
      (id, p) => new Circle(id, number(p[0]), number(p[1]), number(p[2]), p[3]),
      "fill"
    ));
    context.registerShape(new BuiltinShapeProvider(
      "ellipse",
      ["cx", "cy", "rx", "ry"],
      (id, p) => new Ellipse(id, number(p[0]), number(p[1]), number(p[2]), number(p[3]), p[4]),
      "fill"
    ));
    context.registerShape(new BuiltinShapeProvider(
      "line",
      ["x1", "y1", "x2", "y2"],
      (id, p) => new Line(id, number(p[0]), number(p[1]), number(p[2]), number(p[3]), p[4]),
      "stroke"
    ));
    context.registerShape(new BuiltinShapeProvider(
      "text",
      ["x", "y", "text"],
      (id, p) => new Text(id, number(p[0]), number(p[1]), p[2])
    ));
    context.registerShape(new BuiltinShapeProvider("g", [], (id) => new Group(id)));
  }
};

// plugins/builtin-shapes/package.json
var package_default = {
  name: "@svgframe/builtin-shapes",
  contributes: {
    shapes: [
      "rect",
      "circle",
      "ellipse",
      "line",
      "text",
      "g"
    ]
  },
  private: true,
  type: "module",
  main: "../../dist/plugins/builtin-shapes/index.js"
};

// plugins/builtin-shapes/index.ts
var builtin_shapes_default = new BuiltinShapesPlugin();

export {
  package_default,
  builtin_shapes_default
};
