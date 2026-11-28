export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { provider, apiKey, magnet } = req.body || {};
  if (!provider || !apiKey || !magnet) {
    return res.status(400).json({ error: "Missing provider, apiKey, or magnet" });
  }

  try {
    if (provider === "realdebrid") {
      const addRes = await fetch("https://api.real-debrid.com/rest/1.0/torrents/addMagnet", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ magnet }),
      });
      const addData = await addRes.json();
      if (!addRes.ok) {
        return res.status(addRes.status).json({ error: addData.error || "Real-Debrid addMagnet failed" });
      }

      const torrentId = addData.id;
      await fetch(`https://api.real-debrid.com/rest/1.0/torrents/selectFiles/${torrentId}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ files: "all" }),
      });

      const infoRes = await fetch(`https://api.real-debrid.com/rest/1.0/torrents/info/${torrentId}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      const infoData = await infoRes.json();
      if (!infoRes.ok || !infoData.links || infoData.links.length === 0) {
        return res.status(202).json({
          pending: true,
          message: `Torrent added to Real-Debrid (status: ${infoData.status || "downloading"}). Try again once cached/ready.`,
        });
      }

      const unrestrictRes = await fetch("https://api.real-debrid.com/rest/1.0/unrestrict/link", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ link: infoData.links[0] }),
      });
      const unrestrictData = await unrestrictRes.json();
      if (!unrestrictRes.ok || !unrestrictData.download) {
        return res.status(unrestrictRes.status).json({ error: unrestrictData.error || "Failed to unrestrict link" });
      }

      return res.status(200).json({ url: unrestrictData.download, filename: unrestrictData.filename });
    }

    if (provider === "alldebrid") {
      const uploadRes = await fetch(
        `https://api.alldebrid.com/v4/magnet/upload?agent=MagnetToVLC&apikey=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ "magnets[]": magnet }),
        }
      );
      const uploadData = await uploadRes.json();
      if (uploadData.status !== "success") {
        return res.status(400).json({ error: uploadData.error?.message || "AllDebrid upload failed" });
      }

      const mag = uploadData.data?.magnets?.[0];
      if (!mag?.ready || !mag?.links?.length) {
        return res.status(202).json({
          pending: true,
          message: "Magnet added to AllDebrid and is downloading/caching. Try again shortly.",
        });
      }

      const unlockRes = await fetch(
        `https://api.alldebrid.com/v4/link/unlock?agent=MagnetToVLC&apikey=${encodeURIComponent(apiKey)}&link=${encodeURIComponent(mag.links[0].link)}`
      );
      const unlockData = await unlockRes.json();
      if (unlockData.status !== "success" || !unlockData.data?.link) {
        return res.status(400).json({ error: unlockData.error?.message || "AllDebrid unlock failed" });
      }

      return res.status(200).json({ url: unlockData.data.link, filename: unlockData.data.filename });
    }

    if (provider === "torbox") {
      const createRes = await fetch("https://api.torbox.app/v1/api/torrents/createtorrent", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ magnet }),
      });
      const createData = await createRes.json();
      if (!createRes.ok || !createData.success) {
        return res.status(createRes.status).json({ error: createData.detail || "TorBox createtorrent failed" });
      }

      const torrentId = createData.data?.torrent_id;
      const dlRes = await fetch(
        `https://api.torbox.app/v1/api/torrents/requestdl?token=${encodeURIComponent(apiKey)}&torrent_id=${torrentId}`
      );
      const dlData = await dlRes.json();
      if (!dlRes.ok || !dlData.success || !dlData.data) {
        return res.status(202).json({
          pending: true,
          message: "Torrent added to TorBox and is caching. Try again shortly.",
        });
      }

      return res.status(200).json({ url: dlData.data });
    }

    return res.status(400).json({ error: "Unsupported provider" });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Internal server error" });
  }
}
