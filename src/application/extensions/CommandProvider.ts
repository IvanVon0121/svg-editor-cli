import type { Command } from '../execution/Command.js';
import type { EditorSession } from '../EditorSession.js';
import type { CommandArguments } from '../input/CommandArguments.js';

export interface CommandProvider {
  readonly name: string;
  readonly syntax: string;
  create(args: CommandArguments, session: EditorSession): Command;
}
