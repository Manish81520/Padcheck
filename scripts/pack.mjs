import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import assert from "node:assert/strict";
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const ext = "EXT_meshopt_compression";
for (const name of ["dualsense", "xbox"]) {
  const file = "public/models/" + name + ".glb",
    f = readFileSync(file);
  const end = 20 + f.readUInt32LE(12);
  const g = JSON.parse(f.subarray(20, end));
  if (g.extensionsRequired?.includes(ext)) continue;
  const parts = [];
  let offset = 0;
  function append(data) {
    const start = offset,
      pad = (4 - (data.length % 4)) % 4;
    parts.push(data, Buffer.alloc(pad));
    offset += data.length + pad;
    return start;
  }
  const bin = f.subarray(end + 8);
  const fallback = { byteLength: 0, extensions: { [ext]: { fallback: true } } };
  assert.equal(g.buffers.length, 1);
  for (const [id, view] of g.bufferViews.entries()) {
    const { byteOffset = 0, byteLength } = view;
    const bytes = Buffer.from(
      bin.subarray(byteOffset, byteOffset + byteLength),
    );
    const accessors = g.accessors.filter((a) => a.bufferView === id);
    if (!accessors.length) {
      view.byteOffset = append(bytes);
      continue;
    }
    const { count, componentType } = accessors[0];
    const byteStride = byteLength / count;
    const mode = view.target === 34963 ? "TRIANGLES" : "ATTRIBUTES";
    assert.ok(Number.isInteger(byteStride));
    if (componentType === 5126) {
      // Snap only unused sub-pixel precision. Keep original bounds and topology.
      const floats = new Float32Array(
        bytes.buffer,
        bytes.byteOffset,
        bytes.length / 4,
      );
      for (let j = 0; j < floats.length; j++)
        floats[j] = Math.round(floats[j] * 32768) / 32768;
      for (const a of accessors)
        for (const key of ["min", "max"])
          if (a[key]) a[key] = a[key].map((v) => Math.round(v * 32768) / 32768);
    }
    const packed = MeshoptEncoder.encodeGltfBuffer(
      bytes,
      count,
      byteStride,
      mode,
    );
    const check = Buffer.alloc(byteLength);
    MeshoptDecoder.decodeGltfBuffer(check, count, byteStride, packed, mode);
    if (mode === "ATTRIBUTES") assert.ok(check.equals(bytes));
    else {
      const idx = byteStride === 2 ? Uint16Array : Uint32Array;
      const input = new idx(bytes.buffer, bytes.byteOffset, count),
        output = new idx(check.buffer, check.byteOffset, count);
      for (let j = 0; j < count; j += 3)
        assert.ok(
          [0, 1, 2].some((k) =>
            [0, 1, 2].every((n) => input[j + ((k + n) % 3)] === output[j + n]),
          ),
        );
    }
    view.buffer = 1;
    view.byteOffset = fallback.byteLength;
    fallback.byteLength += Math.ceil(byteLength / 4) * 4;
    view.extensions = {
      [ext]: {
        buffer: 0,
        byteOffset: append(packed),
        byteLength: packed.length,
        byteStride,
        count,
        mode,
      },
    };
  }
  g.buffers = [{ byteLength: offset }, fallback];
  (g.extensionsUsed ??= []).push(ext);
  (g.extensionsRequired ??= []).push(ext);
  const json = Buffer.from(JSON.stringify(g));
  const padded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 32);
  json.copy(padded);
  const header = Buffer.from(f.subarray(0, 20)),
    bh = Buffer.from(f.subarray(end, end + 8));
  header.writeUInt32LE(28 + padded.length + offset, 8);
  header.writeUInt32LE(padded.length, 12);
  bh.writeUInt32LE(offset, 0);
  const packed = Buffer.concat([header, padded, bh, ...parts]);
  console.log(name, f.length, packed.length);
  writeFileSync(file, packed);
}
