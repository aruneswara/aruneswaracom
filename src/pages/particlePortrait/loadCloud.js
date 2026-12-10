// Records contain three little-endian signed coordinates, a signed surface normal,
// and three photographic color channels. Each file covers the entire figure.
export async function loadCloud(name, signal) {
  const response = await fetch(`/particle-portrait/${name}.bin.gz`, { signal });
  if (!response.ok) throw new Error("Could not load portrait particles");
  let bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes[0] === 31 && bytes[1] === 139) {
    if (typeof DecompressionStream === "function") {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
      bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    } else {
      const { gunzipSync } = await import("three/addons/libs/fflate.module.js");
      bytes = gunzipSync(bytes);
    }
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint32(4, true);
  if (view.getUint32(0) !== 0x50503032 || bytes.length !== 8 + count*12) {
    throw new Error("Invalid portrait data");
  }
  const records = new Uint8Array(count*12);
  for (let channel = 0; channel < 12; channel++) {
    let value = 0;
    const start = 8 + channel*count;
    for (let i = 0; i < count; i++) {
      value = (value + bytes[start+i]) & 255;
      records[i*12+channel] = value;
    }
  }
  return { view: new DataView(records.buffer), count };
}
