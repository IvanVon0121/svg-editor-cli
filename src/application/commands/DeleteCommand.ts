import { EditCommand } from '../execution/EditCommand.js';
import type { EditReceiver } from '../receivers/EditReceiver.js';

export class DeleteCommand extends EditCommand {
  constructor(receiver: EditReceiver, private readonly id: string) {
    super(receiver);
  }

  override newExecution(): DeleteCommand {
    return new DeleteCommand(this.receiver, this.id);
  }

  override execute(): string {
    return this.receiver.delete(this.state, this.id);
  }
}
