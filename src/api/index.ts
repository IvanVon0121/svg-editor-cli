/** Public domain and extension contracts for independently compiled plugins. */

// 插件入口与四类扩展点
export * from '../application/extensions/Plugin.js';
export * from '../application/extensions/CommandProvider.js';
export * from '../domain/ShapeProvider.js';
export * from '../application/extensions/AttributeHandler.js';
export * from '../application/extensions/TreeDecorator.js';

// 文档与图形
export * from '../domain/SvgDocument.js';
export * from '../domain/ShapeFactory.js';
export * from '../domain/Validator.js';
export * from '../domain/shapes/Shape.js';
export * from '../domain/shapes/Group.js';
export * from '../domain/shapes/Rect.js';
export * from '../domain/shapes/Circle.js';
export * from '../domain/shapes/Ellipse.js';
export * from '../domain/shapes/Line.js';
export * from '../domain/shapes/Text.js';

// 会话、参数与命令执行
export * from '../application/EditorSession.js';
export * from '../application/DocumentStore.js';
export { CommandArguments } from '../application/input/CommandArguments.js';
export * from '../application/execution/Command.js';
export * from '../application/execution/EditCommand.js';
export * from '../application/execution/CommandExecutor.js';
export * from '../application/execution/CommandTrigger.js';

// 命令接收者
export * from '../application/receivers/HelpReceiver.js';
export * from '../application/receivers/ViewReceiver.js';

// 可复用的具体命令
export * from '../application/commands/AddToCommand.js';
export * from '../application/commands/BackCommand.js';
export * from '../application/commands/BatchEditCommand.js';
export * from '../application/commands/CanvasCommand.js';
export * from '../application/commands/CreateCommand.js';
export * from '../application/commands/DeleteCommand.js';
export * from '../application/commands/FrontCommand.js';
export * from '../application/commands/GroupCommand.js';
export * from '../application/commands/HelpCommand.js';
export * from '../application/commands/InitCommand.js';
export * from '../application/commands/MoveCommand.js';
export * from '../application/commands/ReadCommand.js';
export * from '../application/commands/RedoCommand.js';
export * from '../application/commands/SaveCommand.js';
export * from '../application/commands/ScaleCommand.js';
export * from '../application/commands/SetCommand.js';
export * from '../application/commands/ShowCommand.js';
export * from '../application/commands/TreeCommand.js';
export * from '../application/commands/UndoCommand.js';
export * from '../application/commands/UngroupCommand.js';
