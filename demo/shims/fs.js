'use strict';
// Pliki w pamięci (załączniki i kopie zapasowe w demo).
const files = new Map();

module.exports = {
  mkdirSync() {},
  existsSync: (p) => files.has(p) || [...files.keys()].some((k) => k.startsWith(p + '/')),
  readFileSync: (p, encoding) => (encoding ? files.get(p).data.toString(encoding) : files.get(p).data),
  writeFileSync: (p, data) => { files.set(p, { data: Buffer.from(data), mtime: new Date() }); },
  rmSync: (p) => { files.delete(p); },
  readdirSync: (p) => [...files.keys()].filter((k) => k.startsWith(p + '/')).map((k) => k.slice(p.length + 1)),
  statSync: (p) => ({ size: files.get(p).data.length, mtime: files.get(p).mtime }),
  createReadStream: (p) => ({ pipe: (res) => res.send(files.get(p).data) }),
};
