/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The field of a block that picks a control of the touch panel: a list of the controls by name; the block keeps the id.
 *
 * Why not a plain dropdown: Blockly drops a value that is not in the list. Here the id stays when the TAP is away or
 * the control is deleted (the field then shows the id), so a program never loses what it watches.
 * Used by: defs.ts (type "field_wbs_panel"), blocks.ts (it registers the field), index.ts (refresh after a rename).
 */
import * as Blockly from 'blockly/core';
import { inventory } from './inventory';

/** Gives the list, with `now` in it also when no control has that id. */
function options(now: string): [string, string][] {
  const options = inventory.panel.map((control): [string, string] => [control.label, control.id]);
  if (now && !options.some(([, id]) => id === now)) options.unshift([inventory.panel.find((control) => control.id === now)?.label ?? now, now]);
  return options.length ? options : [['no control yet', '']];
}

/** The field. Why: see the file comment. */
export class FieldPanel extends Blockly.FieldDropdown {
  constructor() {
    // Blockly calls the list with the field as `this`; in the constructor it has no value yet.
    super(function (this: Blockly.FieldDropdown) { return options(this?.getValue?.() ?? ''); });
  }
  /** Makes the field from the block definition. */
  static override fromJson(): FieldPanel { return new FieldPanel(); }
  /** Takes each id, also one that is not in the list. */
  protected override doClassValidation_(value?: string): string | null { return typeof value === 'string' ? value : null; }
  /** Keeps the value, then makes the list again with it, so that the field finds its name. */
  protected override doValueUpdate_(value: string): void {
    this.value_ = value;
    this.getOptions(false);
    super.doValueUpdate_(value);
  }
  /** Shows the name again. Why: the control got a new name, or the TAP came back. */
  refresh(): void {
    const was = this.getText();
    this.doValueUpdate_(this.getValue() ?? '');
    if (this.getText() !== was) this.forceRerender();
  }
}
