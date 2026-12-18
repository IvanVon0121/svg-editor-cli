import {createRequire as __labRequire} from 'node:module'; const require = __labRequire(import.meta.url);

// plugins/command-dir/package.json
var package_default = {
  name: "@svgframe/plugin-command-dir",
  version: "0.1.0",
  private: true,
  type: "module",
  main: "../../dist/plugins/command-dir/index.js",
  contributes: { commands: ["dir"] }
};

// plugins/command-dir/DirectoryReceiver.ts
var DirectoryReceiver = class {
  constructor(reader, workingDirectory = () => process.cwd()) {
    this.reader = reader;
    this.workingDirectory = workingDirectory;
  }
  async list() {
    const path = this.workingDirectory();
    let entries;
    try {
      entries = await this.reader.list(path);
    } catch {
      throw new Error(`cannot read directory: ${path}`);
    }
    const order = { directory: 0, file: 1, link: 2, other: 3 };
    const labels = {
      directory: "[DIR]",
      file: "[FILE]",
      link: "[LINK]",
      other: "[OTHER]"
    };
    const sorted = entries.filter((entry) => entry.name !== "." && entry.name !== "..").sort((left, right) => {
      const groupOrder = order[left.kind] - order[right.kind];
      if (groupOrder !== 0) return groupOrder;
      if (left.name < right.name) return -1;
      if (left.name > right.name) return 1;
      return 0;
    });
    if (sorted.length === 0) return "(empty directory)";
    return sorted.map((entry) => `${labels[entry.kind]}  ${entry.name}`).join("\n");
  }
};

// plugins/command-dir/DirCommand.ts
var DirCommand = class {
  constructor(receiver) {
    this.receiver = receiver;
  }
  execute() {
    return this.receiver.list();
  }
};

// plugins/command-dir/DirProvider.ts
var DirProvider = class {
  constructor(reader) {
    this.reader = reader;
  }
  name = "dir";
  syntax = "dir";
  create(args, _session) {
    args.expect(0);
    return new DirCommand(new DirectoryReceiver(this.reader));
  }
};

// plugins/command-dir/NodeDirectoryAdapter.ts
import { readdir } from "node:fs/promises";
var NodeDirectoryAdapter = class {
  fileSystem = { readdir };
  async list(path) {
    const entries = await this.fileSystem.readdir(path, { withFileTypes: true });
    return entries.map((entry) => ({ name: entry.name, kind: this.kind(entry) }));
  }
  kind(entry) {
    if (entry.isDirectory()) return "directory";
    if (entry.isFile()) return "file";
    if (entry.isSymbolicLink()) return "link";
    return "other";
  }
};

// plugins/command-dir/DirPlugin.ts
var DirPlugin = class {
  activate(context) {
    context.registerCommand(new DirProvider(new NodeDirectoryAdapter()));
  }
};

// plugins/command-dir/index.ts
var command_dir_default = new DirPlugin();

export {
  package_default,
  command_dir_default
};
