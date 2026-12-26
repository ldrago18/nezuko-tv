window.NMR = window.NMR || {};
NMR.pass = (function () {
  async function generateBlob(info) {
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch {}
    const c = document.createElement("canvas");
    c.width = 1200; c.height = 680;
    const x = c.getContext("2d");

    const g = x.createLinearGradient(0, 0, 1200, 680);
    g.addColorStop(0, "#1A1314"); g.addColorStop(0.55, "#11121D"); g.addColorStop(1, "#0B0D14");
    x.fillStyle = g; x.fillRect(0, 0, 1200, 680);

    const rg = x.createRadialGradient(1020, 140, 10, 1020, 140, 340);
    rg.addColorStop(0, "rgba(233, 190, 120, 0.20)");
    rg.addColorStop(0.55, "rgba(244, 166, 193, 0.08)");
    rg.addColorStop(1, "rgba(244, 166, 193, 0)");
    x.fillStyle = rg; x.fillRect(0, 0, 1200, 680);

    x.strokeStyle = "rgba(233, 190, 120, 0.28)"; x.lineWidth = 2;
    x.strokeRect(44, 44, 1112, 592);

    x.fillStyle = "#E9BE78";
    x.font = '600 17px Inter, system-ui, sans-serif';
    x.fillText((info.dedicationTo || "FOR MAITHALI (चिमणी)").toUpperCase() + "  ·  " + info.freq.toFixed(1) + " MHz", 86, 108);

    x.fillStyle = "#FFF7EE";
    x.font = '400 72px "Rozha One", "Noto Serif Devanagari", Georgia, serif';
    x.fillText("चिमणी", 86, 188);

    x.fillStyle = "rgba(248, 238, 224, 0.72)";
    x.font = '500 20px Inter, system-ui, sans-serif';
    x.fillText("नेझुको · रात्रीचा रेडिओ", 300, 178);

    x.strokeStyle = "rgba(233, 190, 120, 0.24)"; x.setLineDash([8, 8]);
    x.beginPath(); x.moveTo(86, 236); x.lineTo(1114, 236); x.stroke(); x.setLineDash([]);

    x.fillStyle = "rgba(255,255,255,0.52)";
    x.font = '500 15px Inter, system-ui, sans-serif';
    x.fillText("NOW PLAYING", 86, 296);

    x.fillStyle = "#FFFFFF";
    x.font = '600 38px Outfit, Inter, system-ui, sans-serif';
    x.fillText((info.title || "Midnight Session").slice(0, 38), 86, 348);

    x.fillStyle = "rgba(255,255,255,0.70)";
    x.font = '400 22px Inter, system-ui, sans-serif';
    x.fillText((info.artist || "Nezuko · Black Wolf · चिमणी").slice(0, 56), 86, 388);

    const cols = [["STATION", info.station], ["MODE", info.modeLabel], ["TIME", info.clock]];
    cols.forEach(([lbl, val], idx) => {
      const cx = 86 + idx * 340;
      x.fillStyle = "rgba(255,255,255,0.44)"; x.font = '500 14px Inter, system-ui, sans-serif'; x.fillText(lbl, cx, 496);
      x.fillStyle = idx === 0 ? "#E9BE78" : "#FFFFFF"; x.font = '600 26px Outfit, Inter, system-ui, sans-serif'; x.fillText(val, cx, 536);
    });

    x.fillStyle = "rgba(244, 166, 193, 0.85)";
    x.font = '400 18px Inter, system-ui, sans-serif';
    x.fillText("Somewhere between 2:37 AM and your favorite song.", 86, 594);

    return new Promise((r) => c.toBlob(r, "image/png"));
  }
  return { generateBlob };
})();
