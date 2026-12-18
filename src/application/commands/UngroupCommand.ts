import { EditCommand } from '../execution/EditCommand.js';
import type { EditReceiver } from '../receivers/EditReceiver.js';

export class UngroupCommand extends EditCommand {
  constructor(receiver: EditReceiver, private readonly id: string) {
    super(receiver);
  }

  override newExecution(): UngroupCommand {
    return new UngroupCommand(this.receiver, this.id);
  }

  override execute(): string {
    return this.receiver.ungroup(this.state, this.id);
  }
}
