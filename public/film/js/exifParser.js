/**
 * 輕量純前端 JPEG EXIF 二進位解析器（零外部套件，支援離線解析 iPhone / Android / 相機 JPG）
 * 解析項目：機型 (Model)、等效焦段 (FocalLengthIn35mmFilm / FocalLength)、光圈 (FNumber)、
 *          快門速度 (ExposureTime)、ISO (ISOSpeedRatings)、拍攝日期時間 (DateTimeOriginal)
 */

export function parseJpegExif(arrayBuffer) {
  const empty = {
    model: '',
    focalLength: '',
    aperture: '',
    shutter: '',
    iso: '',
    dateText: ''
  };

  try {
    const view = new DataView(arrayBuffer);
    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xFFD8) {
      return empty;
    }

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;

      if (marker === 0xFFE1) {
        const segmentLength = view.getUint16(offset, false);
        const exifHeaderOffset = offset + 2;
        if (readAscii(view, exifHeaderOffset, 4) === 'Exif') {
          const tiffStart = exifHeaderOffset + 6;
          return parseTiff(view, tiffStart);
        }
        offset += segmentLength;
      } else if ((marker & 0xFF00) !== 0xFF00) {
        break;
      } else if (marker === 0xFFDA || marker === 0xFFD9) {
        break;
      } else {
        const size = view.getUint16(offset, false);
        offset += size;
      }
    }
  } catch {
    return empty;
  }
  return empty;
}

function parseTiff(view, tiffStart) {
  const result = {
    model: '',
    focalLength: '',
    aperture: '',
    shutter: '',
    iso: '',
    dateText: ''
  };

  if (tiffStart + 8 > view.byteLength) return result;
  const endianTag = view.getUint16(tiffStart, false);
  const little = endianTag === 0x4949;
  const firstIfdOffset = view.getUint32(tiffStart + 4, little);
  const ifd0 = readIfd(view, tiffStart, tiffStart + firstIfdOffset, little);

  if (typeof ifd0[0x0110] === 'string') {
    result.model = ifd0[0x0110].trim();
  }
  if (typeof ifd0[0x0132] === 'string') {
    result.dateText = formatExifDate(ifd0[0x0132]);
  }

  const exifPtr = ifd0[0x8769];
  if (typeof exifPtr === 'number' && exifPtr > 0) {
    const exifIfd = readIfd(view, tiffStart, tiffStart + exifPtr, little);

    if (typeof exifIfd[0x9003] === 'string') {
      result.dateText = formatExifDate(exifIfd[0x9003]);
    }
    if (typeof exifIfd[0x829A] === 'number' && exifIfd[0x829A] > 0) {
      result.shutter = formatShutterSeconds(exifIfd[0x829A]);
    }
    if (typeof exifIfd[0x829D] === 'number' && exifIfd[0x829D] > 0) {
      const f = Math.round(exifIfd[0x829D] * 10) / 10;
      result.aperture = `f/${Number.isInteger(f) ? `${f}.0` : f}`;
    }
    const isoVal = exifIfd[0x8827] ?? exifIfd[0x8833];
    if (typeof isoVal === 'number' && isoVal > 0) {
      result.iso = `ISO ${isoVal}`;
    }
    const focal35 = exifIfd[0xA405];
    const focalRaw = exifIfd[0x920A];
    if (typeof focal35 === 'number' && focal35 > 0) {
      result.focalLength = `${Math.round(focal35)}mm`;
    } else if (typeof focalRaw === 'number' && focalRaw > 0) {
      result.focalLength = `${Math.round(focalRaw)}mm`;
    }
  }

  return result;
}

function readIfd(view, tiffStart, dirStart, little) {
  const tags = {};
  if (dirStart + 2 > view.byteLength) return tags;
  const count = view.getUint16(dirStart, little);

  for (let i = 0; i < count; i++) {
    const entryOffset = dirStart + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;

    const tag = view.getUint16(entryOffset, little);
    const type = view.getUint16(entryOffset + 2, little);
    const numValues = view.getUint32(entryOffset + 4, little);
    const valueOffsetField = entryOffset + 8;

    const val = readTagValue(view, tiffStart, type, numValues, valueOffsetField, little);
    if (val !== null) tags[tag] = val;
  }
  return tags;
}

function readTagValue(view, tiffStart, type, numValues, valueOffsetField, little) {
  if (type === 2) {
    // ASCII 字串
    const strOffset = numValues > 4
      ? tiffStart + view.getUint32(valueOffsetField, little)
      : valueOffsetField;
    return readAscii(view, strOffset, numValues);
  }
  if (type === 3) {
    // SHORT (uint16)
    const offset = numValues > 2
      ? tiffStart + view.getUint32(valueOffsetField, little)
      : valueOffsetField;
    return offset + 2 <= view.byteLength ? view.getUint16(offset, little) : null;
  }
  if (type === 4) {
    // LONG (uint32)
    const offset = numValues > 1
      ? tiffStart + view.getUint32(valueOffsetField, little)
      : valueOffsetField;
    return offset + 4 <= view.byteLength ? view.getUint32(offset, little) : null;
  }
  if (type === 5 || type === 10) {
    // RATIONAL / SRATIONAL
    const offset = tiffStart + view.getUint32(valueOffsetField, little);
    if (offset + 8 > view.byteLength) return null;
    const num = type === 10 ? view.getInt32(offset, little) : view.getUint32(offset, little);
    const den = type === 10 ? view.getInt32(offset + 4, little) : view.getUint32(offset + 4, little);
    return den !== 0 ? num / den : null;
  }
  return null;
}

function readAscii(view, start, length) {
  let out = '';
  const end = Math.min(start + length, view.byteLength);
  for (let i = start; i < end; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out;
}

export function formatShutterSeconds(seconds) {
  if (!seconds || seconds <= 0) return '';
  if (seconds >= 0.4) {
    const rounded = Math.round(seconds * 10) / 10;
    return `${rounded}s`;
  }
  const denom = Math.max(1, Math.round(1 / seconds));
  return `1/${denom}s`;
}

export function formatExifDate(raw) {
  if (!raw || typeof raw !== 'string') return '';
  // 例："2026:12:24 15:20:05" -> "2026.12.24  15:20"
  const m = raw.trim().match(/^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2})/);
  if (!m) return raw.trim();
  return `${m[1]}.${m[2]}.${m[3]}  ${m[4]}:${m[5]}`;
}
