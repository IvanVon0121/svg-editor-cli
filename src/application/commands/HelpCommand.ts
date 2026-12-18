import type { Command } from '../execution/Command.js';
import type { HelpReceiver } from '../receivers/HelpReceiver.js';

export class HelpCommand implements Command {
  constructor(private readonly receiver: HelpReceiver) {}

  execute(): string {
    return this.receiver.help();
  }
}
