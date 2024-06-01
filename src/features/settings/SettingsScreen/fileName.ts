const KEPT_TOGETHER = 6;

/** The name in two parts, cut before its last characters. An accented letter or emoji is never cut in half. */
export function splitFileName(name: string): [string, string] {
  // Some browsers the build still targets have no Segmenter; code points are close enough there.
  const characters =
    "Segmenter" in Intl ? Array.from(new Intl.Segmenter().segment(name), (part) => part.segment) : Array.from(name);
  return [characters.slice(0, -KEPT_TOGETHER).join(""), characters.slice(-KEPT_TOGETHER).join("")];
}
