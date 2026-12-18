import type { Command } from '../execution/Command.js';
import type { ViewReceiver } from '../receivers/ViewReceiver.js';

export class TreeCommand implements Command {
  constructor(private readonly receiver: ViewReceiver, private readonly id?: string) {}

  execute(): string {
    return this.receiver.tree(this.id);
  }
}
