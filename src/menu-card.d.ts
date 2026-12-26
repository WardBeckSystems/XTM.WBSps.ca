/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
// The three fields of a module card that the switcher reads (tools/menu-card-plugin.mjs).
declare module '*module.json?menu' {
  const card: { modules: { model: string; name: string; does: string }[] };
  export default card;
}
