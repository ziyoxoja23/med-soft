// PNG rasmni Windows belgisiga (.ico) o'raydi: node belgi.mjs kirish.png chiqish.ico
import { readFileSync, writeFileSync } from 'node:fs'

const png = readFileSync(process.argv[2]), size = png.readUInt32BE(16), head = Buffer.alloc(22)
head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4)
head[6] = head[7] = size % 256
head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18)
writeFileSync(process.argv[3], Buffer.concat([head, png]))
