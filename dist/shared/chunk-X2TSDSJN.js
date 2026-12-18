import {createRequire as __labRequire} from 'node:module'; const require = __labRequire(import.meta.url);

// plugins/command-stats/package.json
var package_default = {
  name: "@svgframe/plugin-command-stats",
  version: "0.1.0",
  private: true,
  type: "module",
  main: "../../dist/plugins/command-stats/index.js",
  contributes: { commands: ["stats"] }
};

// plugins/command-stats/StatsCommand.ts
var StatsCommand = class {
  constructor(receiver) {
    this.receiver = receiver;
  }
  execute() {
    return this.receiver.count();
  }
};

// plugins/command-stats/StatsReceiver.ts
var StatsReceiver = class {
  constructor(source) {
    this.source = source;
  }
  count() {
    const counts = /* @__PURE__ */ new Map();
    let containers = 0;
    let total = 0;
    for (const shape of this.source.document.allShapes()) {
      if (shape.isContainer()) {
        containers++;
      } else {
        counts.set(shape.tag, (counts.get(shape.tag) ?? 0) + 1);
        total++;
      }
    }
    const leaves = [...counts].map(([type, count]) => `${type}: ${count}`);
    return [...leaves, `(total ${total}, containers ${containers})`].join("  ");
  }
};

// plugins/command-stats/StatsProvider.ts
var StatsProvider = class {
  name = "stats";
  syntax = "stats";
  create(args, session) {
    args.expect(0);
    return new StatsCommand(new StatsReceiver(session));
  }
};

// plugins/command-stats/StatsPlugin.ts
var StatsPlugin = class {
  activate(context) {
    context.registerCommand(new StatsProvider());
  }
};

// plugins/command-stats/index.ts
var command_stats_default = new StatsPlugin();

export {
  package_default,
  command_stats_default
};
