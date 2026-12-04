/**
 * Diff de pixels entre dois PNGs de mesma dimensão (TAREFA 15).
 *
 * Sem dependência externa: decodifica PNG 8 bits (color type 6 = RGBA ou
 * 2 = RGB) com `zlib.inflateSync`, desfaz os filtros por linha e compara
 * pixel a pixel. Uso:
 *   node /tmp/pixdiff.mjs <antes.png> <depois.png>
 */
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

const [fileA, fileB] = process.argv.slice(2)

function decode(file) {
  const buf = readFileSync(file)
  let pos = 8
  let width = 0
  let height = 0
  let bitDepth = 0
  let colorType = 0
  const idat = []

  while (pos < buf.length) {
    const length = buf.readUInt32BE(pos)
    const type = buf.toString('ascii', pos + 4, pos + 8)
    const data = buf.subarray(pos + 8, pos + 8 + length)

    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      bitDepth = data[8]
      colorType = data[9]
    } else if (type === 'IDAT') {
      idat.push(data)
    } else if (type === 'IEND') {
      break
    }

    pos += 12 + length
  }

  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`PNG não suportado: bitDepth=${bitDepth} colorType=${colorType}`)
  }

  const channels = colorType === 6 ? 4 : 3
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * channels
  const pixels = Buffer.alloc(height * stride)
  let rawPos = 0

  for (let y = 0; y < height; y += 1) {
    const filter = raw[rawPos]
    rawPos += 1
    const line = raw.subarray(rawPos, rawPos + stride)
    rawPos += stride
    const out = pixels.subarray(y * stride, (y + 1) * stride)
    const prev = y > 0 ? pixels.subarray((y - 1) * stride, y * stride) : null

    for (let x = 0; x < stride; x += 1) {
      const left = x >= channels ? out[x - channels] : 0
      const up = prev ? prev[x] : 0
      const upLeft = prev && x >= channels ? prev[x - channels] : 0
      let value

      switch (filter) {
        case 0:
          value = line[x]
          break
        case 1:
          value = line[x] + left
          break
        case 2:
          value = line[x] + up
          break
        case 3:
          value = line[x] + Math.floor((left + up) / 2)
          break
        case 4: {
          const p = left + up - upLeft
          const pa = Math.abs(p - left)
          const pb = Math.abs(p - up)
          const pc = Math.abs(p - upLeft)
          const predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft
          value = line[x] + predictor
          break
        }
        default:
          throw new Error(`filtro PNG desconhecido: ${filter}`)
      }

      out[x] = value & 0xff
    }
  }

  return { width, height, channels, pixels }
}

const a = decode(fileA)
const b = decode(fileB)

if (a.width !== b.width || a.height !== b.height) {
  console.log(JSON.stringify({ sameSize: false, sizeA: [a.width, a.height], sizeB: [b.width, b.height] }, null, 2))
  process.exit(0)
}

let diffPixels = 0
let maxDelta = 0
let minX = a.width
let minY = a.height
let maxX = -1
let maxY = -1

for (let y = 0; y < a.height; y += 1) {
  for (let x = 0; x < a.width; x += 1) {
    const offset = (y * a.width + x) * a.channels
    let delta = 0

    for (let c = 0; c < a.channels; c += 1) {
      delta = Math.max(delta, Math.abs(a.pixels[offset + c] - b.pixels[offset + c]))
    }

    if (delta > 0) {
      diffPixels += 1
      maxDelta = Math.max(maxDelta, delta)
      minX = Math.min(minX, x)
      minY = Math.min(minY, y)
      maxX = Math.max(maxX, x)
      maxY = Math.max(maxY, y)
    }
  }
}

console.log(JSON.stringify({
  sameSize: true,
  size: [a.width, a.height],
  totalPixels: a.width * a.height,
  diffPixels,
  diffPercent: Number(((diffPixels / (a.width * a.height)) * 100).toFixed(6)),
  maxDelta,
  region: diffPixels > 0 ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } : null,
}, null, 2))
