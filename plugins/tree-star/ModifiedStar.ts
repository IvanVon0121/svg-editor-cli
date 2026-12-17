import type { Shape, SvgDocument, TreeDecorator, TreeRow } from '../../src/api/index.js';

/** Compares content with the last successful save/read, including descendants. */
export class ModifiedStar implements TreeDecorator {
  readonly name = 'modified-star';
  // Only a render may reuse live comparisons. Document identity survives edits and undo.
  private readonly comparisons = new WeakMap<object, Map<Shape, boolean>>();
  private baseline?: SvgDocument;
  private readonly savedContent = new Map<string | null, string>();

  decorate(row: TreeRow): string {
    if (!row.saved) return '*';
    if (this.baseline !== row.saved) {
      this.savedContent.clear();
      this.index(row.saved.root, row.saved);
      this.baseline = row.saved;
    }
    return this.unchanged(row.shape, row.document, this.comparisonsFor(row.renderId)) ? '' : '*';
  }

  private comparisonsFor(renderId?: object): Map<Shape, boolean> {
    if (!renderId) return new Map();
    const cached = this.comparisons.get(renderId);
    if (cached) return cached;
    const memo = new Map<Shape, boolean>();
    this.comparisons.set(renderId, memo);
    return memo;
  }

  private index(shape: Shape, document: SvgDocument): void {
    this.savedContent.set(shape === document.root ? null : shape.id, this.content(shape, document));
    for (const child of shape.children) this.index(child, document);
  }

  private unchanged(shape: Shape, document: SvgDocument, memo: Map<Shape, boolean>): boolean {
    const cached = memo.get(shape);
    if (cached !== undefined) return cached;
    const same = this.savedContent.get(shape === document.root ? null : shape.id) === this.content(shape, document)
      && shape.children.every(child => this.unchanged(child, document, memo));
    memo.set(shape, same);
    return same;
  }

  private content(shape: Shape, document: SvgDocument): string {
    const attributes = shape === document.root ? document.rootAttributes() : shape.attributes();
    return JSON.stringify({
      kind: shape.kind,
      attributes: Object.keys(attributes).sort().map(name => [name, attributes[name]]),
      text: shape.text,
      parent: shape.parent === document.root ? null : shape.parent?.id,
      children: shape.children.map(child => child.id),
    });
  }
}
