import type { Command } from '../application/execution/Command.js';

export interface CommandSource {
  parse(line: string): Command | undefined;
}
