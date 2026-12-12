// Data URLs whose first bytes match their label, padded to an exact size, so the photo check can be
// tested at the 100 KB line without shipping real pictures in the repo.
export function jpegDataUrl(bytes) {
  const data = Buffer.alloc(bytes, 0x11);
  data.set([0xff, 0xd8, 0xff, 0xe0]);
  return `data:image/jpeg;base64,${data.toString('base64')}`;
}

export function webpDataUrl(bytes) {
  const data = Buffer.alloc(bytes, 0x22);
  data.write('RIFF', 0, 'latin1');
  data.writeUInt32LE(bytes - 8, 4);
  data.write('WEBPVP8 ', 8, 'latin1');
  return `data:image/webp;base64,${data.toString('base64')}`;
}

export function pngDataUrl(bytes) {
  const data = Buffer.alloc(bytes, 0x33);
  data.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return `data:image/png;base64,${data.toString('base64')}`;
}

export const kb = 1024;
