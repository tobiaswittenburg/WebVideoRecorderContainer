export function parseM3u(text) {
  const channels = [];
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  let current = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("#EXTINF")) {
      const match = line.match(/#EXTINF[^,]*,(.*)$/);
      const name = match?.[1]?.trim() || "Unnamed channel";
      current = { name, url: "", headers: {} };
      const attributeMatch = [...line.matchAll(/([a-zA-Z0-9_-]+)="([^"]*)"/g)];
      for (const [, key, value] of attributeMatch) {
        if (/^(tvg-name|name)$/i.test(key) && value) current.name = value;
      }
      continue;
    }
    if (line.startsWith("#EXTVLCOPT:")) {
      if (current) {
        const match = line.match(/^#EXTVLCOPT:([^=]+)=(.*)$/);
        if (match) {
          const key = match[1].trim();
          const value = match[2].trim();
          if (/http-user-agent/i.test(key)) current.headers["User-Agent"] = value;
          else if (/http-referrer/i.test(key)) current.headers["Referer"] = value;
          else current.headers[key] = value;
        }
      }
      continue;
    }
    if (line.startsWith("#")) continue;
    if (current) {
      current.url = line;
      channels.push(current);
      current = null;
    }
  }
  return channels.filter((channel) => channel.url);
}
