# SVG 命令行编辑器 · 源码导航

编辑器从终端接收命令，操作一份 SVG 文档。内置命令和可选插件共用一套注册接口。启动和安装步骤见 [安装与使用.md](../安装与使用.md)。

## 按功能找代码

| 要看的功能 | 代码位置 | 职责 |
| --- | --- | --- |
| 程序启动 | [src/host](src/host/) | 组装会话，按启动参数加载插件 |
| 终端输入 | [src/cli](src/cli/) 和 [input](src/application/input/) | 前者读取和拆分命令行，后者向命令提供参数和类型检查 |
| 文档会话 | [EditorSession.ts](src/application/EditorSession.ts) | 持有当前文档，管理新建、打开、保存时的历史边界 |
| 具体命令 | [commands](src/application/commands/) | 每个文件对应一个命令类，保存参数并调用接收者 |
| 执行与撤销 | [execution](src/application/execution/) 和 [history](src/application/history/) | 执行器调度命令，历史栈记录执行顺序，每次编辑保存自己的撤销信息 |
| 编辑规则 | [receivers](src/application/receivers/) 和 [attributes](src/application/attributes/) | 接收者处理编辑、显示和帮助，属性模块处理属性修改与回滚 |
| 文档和图形 | [SvgDocument.ts](src/domain/SvgDocument.ts) 和 [shapes](src/domain/shapes/) | 文档组织图形树，各图形类实现自己的几何行为 |
| 文件读写 | [DocumentStore.ts](src/application/DocumentStore.ts) 和 [src/infrastructure](src/infrastructure/) | 会话依赖读写接口，SVG 编解码和磁盘操作由实现类负责 |
| 插件开发 | [src/api/index.ts](src/api/index.ts)、[extensions](src/application/extensions/) 和 [plugins](plugins/) | 依次是对外入口、插件协议与注册表、各插件的实现 |

## 沿着一条移动命令读代码

假设画布上已有一个名为 `bg` 的矩形。输入 `move bg 20 5` 会让它向右移动 20、向下移动 5。

1. 启动时，[BuiltinCommandsPlugin.ts](plugins/builtin-commands/BuiltinCommandsPlugin.ts) 注册 `move`。收到输入后，[CommandFactory.ts](src/cli/CommandFactory.ts) 按名称查表，调用注册时提供的创建方法，得到 [MoveCommand.ts](src/application/commands/MoveCommand.ts) 中的命令对象。
2. [CommandExecutor.ts](src/application/execution/CommandExecutor.ts) 执行命令。命令把参数交给 [EditReceiver.ts](src/application/receivers/EditReceiver.ts)，由它查找图形、记录原状态并调用图形的 `move` 方法。
3. 编辑成功后，执行器才把命令放入 [History.ts](src/application/history/History.ts) 管理的栈。输入 `undo` 时，执行器取出该命令，接收者用这次编辑的 [UndoState.ts](src/application/history/UndoState.ts) 恢复原位置。

## 新增一条可选命令

参考 [command-stats](plugins/command-stats/) 建立插件包。在 `package.json` 声明命令名和可运行的入口，默认导出实现 [Plugin](src/application/extensions/Plugin.ts) 的对象。在 `activate` 内调用 `context.registerCommand` 注册 [CommandProvider](src/application/extensions/CommandProvider.ts)。插件只从公开 API 引用编辑器的能力。

- **配置加载**　把已编译的插件包路径加到 [plugins.config.json](plugins.config.json)，在本目录运行 `node dist/src/main.js --config plugins.config.json`。路径相对配置文件解析，程序不会自动扫描目录。使用已有扩展点时，编辑器核心无需修改或重新编译。
- **默认加载**　要让无参数启动也加载它，需将插件加入 [CodePlugins.ts](src/host/CodePlugins.ts) 并重新构建。使用 `--builtin-only` 时只加载内置图形和内置命令。
