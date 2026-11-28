const magnetInput = document.getElementById("magnetInput");
const parseBtn = document.getElementById("parseBtn");
const sampleBtn = document.getElementById("sampleBtn");
const clearBtn = document.getElementById("clearBtn");
const errorMsg = document.getElementById("errorMsg");
const resultsSection = document.getElementById("resultsSection");

const metaName = document.getElementById("metaName");
const metaHash = document.getElementById("metaHash");
const metaSize = document.getElementById("metaSize");
const metaTrackersCount = document.getElementById("metaTrackersCount");
const webSeedsList = document.getElementById("webSeedsList");
const trackersList = document.getElementById("trackersList");
const downloadM3uBtn = document.getElementById("downloadM3uBtn");

const customBaseInput = document.getElementById("customBaseInput");
const buildCustomBtn = document.getElementById("buildCustomBtn");
const customResultBox = document.getElementById("customResultBox");
const customStreamUrl = document.getElementById("customStreamUrl");

const debridProvider = document.getElementById("debridProvider");
const debridApiKey = document.getElementById("debridApiKey");
const debridBtn = document.getElementById("debridBtn");
const debridStatus = document.getElementById("debridStatus");
const debridResultBox = document.getElementById("debridResultBox");
const debridStreamUrl = document.getElementById("debridStreamUrl");

let currentParsed = null;

function base32ToHex(base32) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const char of base32.toUpperCase().replace(/=+$/, "")) {
    const val = alphabet.indexOf(char);
    if (val === -1) return base32;
    bits += val.toString(2).padStart(5, "0");
  }
  let hex = "";
  for (let i = 0; i + 4 <= bits.length; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  return hex.toLowerCase();
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "Unknown";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(2)} ${units[idx]}`;
}

function parseMagnet(uri) {
  const trimmed = uri.trim();
  if (!trimmed.startsWith("magnet:?")) {
    throw new Error("Invalid magnet link. It must start with 'magnet:?'.");
  }

  const query = trimmed.slice("magnet:?".length);
  const params = new URLSearchParams(query);

  const xtList = params.getAll("xt");
  const btih = xtList.find((x) => x.startsWith("urn:btih:"));
  if (!btih) {
    throw new Error("Missing 'xt=urn:btih:...' InfoHash in magnet link.");
  }

  let hash = btih.slice("urn:btih:".length).trim();
  if (hash.length === 32) {
    hash = base32ToHex(hash);
  } else {
    hash = hash.toLowerCase();
  }

  const dn = params.get("dn") || "Untitled Stream";
  const xlRaw = params.get("xl");
  const xl = xlRaw ? parseInt(xlRaw, 10) : NaN;
  const trackers = params.getAll("tr");
  const webSeeds = [...params.getAll("ws"), ...params.getAll("as")].filter((u) =>
    /^https?:\/\//i.test(u)
  );

  return { raw: trimmed, dn, hash, xl, trackers, webSeeds };
}

function renderResults(data) {
  currentParsed = data;
  metaName.textContent = data.dn;
  metaHash.textContent = data.hash;
  metaSize.textContent = formatBytes(data.xl);
  metaTrackersCount.textContent = String(data.trackers.length);

  webSeedsList.innerHTML = "";
  if (data.webSeeds.length === 0) {
    webSeedsList.innerHTML =
      '<p class="hint">No HTTP Web Seeds (<code>ws=</code>) found in this magnet link.</p>';
  } else {
    data.webSeeds.forEach((url) => {
      const item = document.createElement("div");
      item.className = "seed-item";

      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = url;

      const copyBtn = document.createElement("button");
      copyBtn.className = "btn icon-btn";
      copyBtn.textContent = "Copy";
      copyBtn.addEventListener("click", () => copyText(url, copyBtn));

      item.appendChild(link);
      item.appendChild(copyBtn);
      webSeedsList.appendChild(item);
    });
  }

  trackersList.innerHTML = "";
  if (data.trackers.length === 0) {
    const li = document.createElement("li");
    li.textContent = "No trackers specified.";
    trackersList.appendChild(li);
  } else {
    data.trackers.forEach((tr) => {
      const li = document.createElement("li");
      li.textContent = tr;
      trackersList.appendChild(li);
    });
  }

  customResultBox.classList.add("hidden");
  customStreamUrl.textContent = "";
  updateM3uButtonState();
  resultsSection.classList.remove("hidden");
}

function getStreamableUrl() {
  if (!currentParsed) return null;
  const debridUrl = debridStreamUrl.textContent.trim();
  if (debridUrl && /^https?:\/\//i.test(debridUrl)) return debridUrl;
  if (currentParsed.webSeeds.length > 0) return currentParsed.webSeeds[0];
  const custom = customStreamUrl.textContent.trim();
  if (custom && /^https?:\/\//i.test(custom)) return custom;
  return null;
}

function updateM3uButtonState() {
  const url = getStreamableUrl();
  downloadM3uBtn.disabled = !url;
  downloadM3uBtn.title = url
    ? "Download .m3u playlist for VLC"
    : "Requires an HTTP Web Seed (ws=) or Custom Streamer URL — VLC cannot open raw magnet: links";
}

function copyText(text, btn) {
  navigator.clipboard.writeText(text).then(() => {
    const orig = btn.textContent;
    btn.textContent = "Copied!";
    setTimeout(() => {
      btn.textContent = orig;
    }, 1200);
  });
}

parseBtn.addEventListener("click", () => {
  errorMsg.classList.add("hidden");
  try {
    const parsed = parseMagnet(magnetInput.value);
    renderResults(parsed);
  } catch (err) {
    resultsSection.classList.add("hidden");
    errorMsg.textContent = err.message;
    errorMsg.classList.remove("hidden");
  }
});

sampleBtn.addEventListener("click", () => {
  magnetInput.value =
    "magnet:?xt=urn:btih:08ada5a7a6183aae1e09d831df6748d566095a10&dn=Sintel&tr=udp%3A%2F%2Fexplodie.org%3A6969&tr=udp%3A%2F%2Ftracker.coppersurfer.tk%3A6969&ws=https%3A%2F%2Fwebtorrent.io%2Ftorrents%2Fsintel-1024-surround.mp4";
  parseBtn.click();
});

clearBtn.addEventListener("click", () => {
  magnetInput.value = "";
  errorMsg.classList.add("hidden");
  resultsSection.classList.add("hidden");
  currentParsed = null;
});

debridBtn.addEventListener("click", async () => {
  if (!currentParsed) return;
  const apiKey = debridApiKey.value.trim();
  const provider = debridProvider.value;
  if (!apiKey) {
    debridStatus.textContent = "Please enter your Debrid API key.";
    debridStatus.classList.remove("hidden");
    return;
  }

  debridBtn.disabled = true;
  debridStatus.textContent = "Converting magnet link via Debrid...";
  debridStatus.classList.remove("hidden");
  debridResultBox.classList.add("hidden");

  try {
    const res = await fetch("/api/debrid", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, apiKey, magnet: currentParsed.raw }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to convert magnet link.");
    }
    if (data.pending) {
      debridStatus.textContent = data.message;
      return;
    }
    debridStreamUrl.textContent = data.url;
    debridResultBox.classList.remove("hidden");
    debridStatus.textContent = "Direct link ready! Click 'Download .m3u for VLC' or copy the URL.";
    updateM3uButtonState();
  } catch (err) {
    debridStatus.textContent = `Error: ${err.message}`;
  } finally {
    debridBtn.disabled = false;
  }
});

buildCustomBtn.addEventListener("click", () => {
  if (!currentParsed) return;
  const base = customBaseInput.value.trim();
  if (!base) return;
  const fullUrl = `${base}${encodeURIComponent(currentParsed.raw)}`;
  customStreamUrl.textContent = fullUrl;
  customResultBox.classList.remove("hidden");
  updateM3uButtonState();
});

downloadM3uBtn.addEventListener("click", () => {
  const targetUrl = getStreamableUrl();
  if (!targetUrl) {
    errorMsg.textContent =
      "VLC cannot open raw magnet: links. Add an HTTP Web Seed (ws=) or build a Custom Streamer URL first.";
    errorMsg.classList.remove("hidden");
    return;
  }
  const m3uContent = `#EXTM3U\n#EXTINF:-1,${currentParsed.dn}\n${targetUrl}\n`;
  const blob = new Blob([m3uContent], { type: "audio/x-mpegurl" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${currentParsed.dn.replace(/[^a-z0-9._-]+/gi, "_")}.m3u`;
  a.click();
  URL.revokeObjectURL(a.href);
});

document.querySelectorAll("[data-copy-target]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = document.getElementById(btn.dataset.copyTarget);
    if (target && target.textContent) {
      copyText(target.textContent, btn);
    }
  });
});
