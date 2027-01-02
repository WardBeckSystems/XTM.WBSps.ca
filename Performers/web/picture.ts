/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A performer's picture, made small: the browser keeps the list in approximately 5 MB, and a camera's picture alone is
 * that large. The picture stays in the page: it goes to no server.
 */

/** The width and height of a kept picture, in pixels. */
const SIDE = 200;
const QUALITY = 0.8;

/** The middle square of the picture in `file`, as a data address. It throws when the file is no picture. */
export async function readPicture(file: File): Promise<string> {
  const picture = await createImageBitmap(file);
  const square = Math.min(picture.width, picture.height), canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIDE;
  const drawing = canvas.getContext('2d')!;
  // a clear background turns black in this format: put white behind it
  drawing.fillStyle = '#fff';
  drawing.fillRect(0, 0, SIDE, SIDE);
  drawing.drawImage(picture, (picture.width - square) / 2, (picture.height - square) / 2, square, square, 0, 0, SIDE, SIDE);
  picture.close();
  return canvas.toDataURL('image/jpeg', QUALITY);
}
