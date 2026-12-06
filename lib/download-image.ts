// A browser may read the URL after the click handler returns. Preview cleanup
// must not invalidate a download that is already in progress.
const downloadUrlLifetime = 60_000;

export function requestImageDownload(blob: Blob, filename: string) {
  const link = document.createElement("a");
  if (!("download" in link) || !blob.size)
    throw new Error("Download unavailable");

  const url = URL.createObjectURL(blob);
  try {
    link.href = url;
    link.download = filename;
    link.hidden = true;
    document.body.append(link);
    link.click();
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  } finally {
    link.remove();
  }
  window.setTimeout(() => URL.revokeObjectURL(url), downloadUrlLifetime);
}
